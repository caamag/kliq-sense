import csv
import io

from flask import Blueprint, Response as FlaskResponse, g, jsonify, request
from sqlalchemy import func

from ..errors import ApiError
from ..extensions import db
from ..metrics import classify, summarize
from ..models import Answer, Question, Response, Template, iso
from ..security import login_required
from ..validation import template_payload

bp = Blueprint("templates", __name__, url_prefix="/api/templates")


def get_owned_template(template_id: str) -> Template:
    template = db.session.get(Template, template_id)
    if template is None or template.company_id != g.user.company_id:
        raise ApiError(404, "template_not_found", "Modelo não encontrado.")
    return template


def _response_count(template_id: str) -> int:
    return db.session.scalar(db.select(func.count(Response.id)).filter_by(template_id=template_id)) or 0


@bp.get("")
@login_required
def list_templates():
    templates = db.session.scalars(
        db.select(Template).filter_by(company_id=g.user.company_id).order_by(Template.created_at.desc())
    ).all()
    # Notas de todos os modelos numa consulta só
    rows = db.session.execute(
        db.select(Response.template_id, Response.score, Response.created_at).where(
            Response.template_id.in_([t.id for t in templates] or [""])
        )
    ).all()
    scores: dict[str, list[int]] = {}
    last: dict[str, object] = {}
    for tid, score, created in rows:
        if score is not None:
            scores.setdefault(tid, []).append(score)
        if tid not in last or created > last[tid]:
            last[tid] = created
    out = []
    for t in templates:
        s = summarize(t.kind, scores.get(t.id, []))
        item = t.to_dict(with_questions=False)
        item["questionCount"] = len(t.questions)
        item["stats"] = {
            "responses": s["responses"],
            "score": s["score"],
            "positivePct": s["positivePct"],
            "negativePct": s["negativePct"],
            "lastResponseAt": iso(last.get(t.id)),
        }
        out.append(item)
    return jsonify(out)


@bp.post("")
@login_required
def create_template():
    data = template_payload(request.get_json(silent=True), creating=True)
    template = Template(
        company_id=g.user.company_id,
        kind=data["kind"],
        title=data["title"],
        description=data["description"],
        thank_you=data["thank_you"],
        scale_icon=data["scale_icon"],
        is_active=data.get("is_active", True),
    )
    for q in data["questions"]:
        template.questions.append(
            Question(position=q["position"], type=q["type"], text=q["text"], required=q["required"], is_primary=q["is_primary"])
        )
    db.session.add(template)
    db.session.commit()
    return jsonify(template.to_dict()), 201


@bp.get("/<template_id>")
@login_required
def get_template(template_id):
    template = get_owned_template(template_id)
    data = template.to_dict()
    data["responseCount"] = _response_count(template.id)
    return jsonify(data)


@bp.put("/<template_id>")
@login_required
def update_template(template_id):
    template = get_owned_template(template_id)
    data = template_payload(request.get_json(silent=True), creating=False)
    has_responses = _response_count(template.id) > 0
    existing = {q.id: q for q in template.questions}
    incoming_ids = [q["id"] for q in data["questions"] if q["id"]]

    if has_responses:
        # Já tem respostas: dá para mudar textos e ordem, mas não a estrutura,
        # senão as respostas antigas perdem o sentido.
        same_set = set(incoming_ids) == set(existing) and len(incoming_ids) == len(data["questions"])
        same_shape = same_set and all(
            existing[q["id"]].type == q["type"] and existing[q["id"]].is_primary == q["is_primary"]
            for q in data["questions"]
        )
        if not same_shape:
            raise ApiError(
                409,
                "template_locked",
                "Este modelo já tem respostas: você pode editar os textos, mas não adicionar, remover ou trocar o tipo das perguntas. Duplique o modelo para mudar a estrutura.",
            )

    template.title = data["title"]
    template.description = data["description"]
    template.thank_you = data["thank_you"]
    template.scale_icon = data["scale_icon"]
    if "is_active" in data:
        template.is_active = data["is_active"]

    keep = []
    for q in data["questions"]:
        question = existing.get(q["id"]) if q["id"] else None
        if question is None:
            question = Question(template=template)
        question.position = q["position"]
        question.type = q["type"]
        question.text = q["text"]
        question.required = q["required"]
        question.is_primary = q["is_primary"]
        keep.append(question)
    template.questions = keep
    db.session.commit()
    result = template.to_dict()
    result["responseCount"] = _response_count(template.id)
    return jsonify(result)


@bp.patch("/<template_id>/status")
@login_required
def set_status(template_id):
    template = get_owned_template(template_id)
    body = request.get_json(silent=True) or {}
    template.is_active = bool(body.get("isActive"))
    db.session.commit()
    return jsonify(template.to_dict(with_questions=False))


@bp.post("/<template_id>/duplicate")
@login_required
def duplicate_template(template_id):
    source = get_owned_template(template_id)
    copy = Template(
        company_id=source.company_id,
        kind=source.kind,
        title=f"{source.title} (cópia)"[:140],
        description=source.description,
        thank_you=source.thank_you,
        scale_icon=source.scale_icon,
        is_active=False,
    )
    for q in source.questions:
        copy.questions.append(
            Question(position=q.position, type=q.type, text=q.text, required=q.required, is_primary=q.is_primary)
        )
    db.session.add(copy)
    db.session.commit()
    return jsonify(copy.to_dict()), 201


@bp.delete("/<template_id>")
@login_required
def delete_template(template_id):
    template = get_owned_template(template_id)
    db.session.delete(template)
    db.session.commit()
    return "", 204


@bp.get("/<template_id>/responses.csv")
@login_required
def export_csv(template_id):
    template = get_owned_template(template_id)
    responses = db.session.scalars(
        db.select(Response).filter_by(template_id=template.id).order_by(Response.created_at.desc())
    ).all()
    answers = db.session.scalars(
        db.select(Answer).where(Answer.response_id.in_([r.id for r in responses] or [""]))
    ).all()
    by_response: dict[str, dict[str, Answer]] = {}
    for a in answers:
        by_response.setdefault(a.response_id, {})[a.question_id] = a

    buf = io.StringIO()
    writer = csv.writer(buf, delimiter=";")
    writer.writerow(["data", "nome", "email", "origem", "nota", "categoria", *[q.text for q in template.questions]])
    for r in responses:
        row = [iso(r.created_at), r.respondent_name, r.respondent_email, r.source, r.score, classify(template.kind, r.score)]
        for q in template.questions:
            a = by_response.get(r.id, {}).get(q.id)
            if a is None:
                row.append("")
            elif q.type == "scale":
                row.append(a.value_int)
            elif q.type == "boolean":
                row.append("sim" if a.value_bool else "não")
            else:
                row.append(a.value_text or "")
        writer.writerow(row)
    # BOM para o Excel abrir os acentos corretamente
    return FlaskResponse(
        "\ufeff" + buf.getvalue(),
        mimetype="text/csv; charset=utf-8",
        headers={"Content-Disposition": f'attachment; filename="respostas-{template.share_token}.csv"'},
    )
