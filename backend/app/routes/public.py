from flask import Blueprint, current_app, jsonify, request

from ..errors import ApiError
from ..extensions import db, limiter
from ..models import SOURCES, Answer, Response, Template
from ..validation import email_field, text_field

bp = Blueprint("public", __name__, url_prefix="/api/public")


def _get_by_token(token: str) -> Template:
    template = db.session.scalar(db.select(Template).filter_by(share_token=token))
    if template is None:
        raise ApiError(404, "survey_not_found", "Pesquisa não encontrada.")
    return template


def _limit(name: str):
    return lambda: current_app.config[name]


def _survey_key() -> str:
    return f"survey:{(request.view_args or {}).get('token', '')}"


@bp.get("/surveys/<token>")
@limiter.limit(_limit("RATELIMIT_SURVEY_READ"))
def get_survey(token):
    template = _get_by_token(token)
    return jsonify(
        {
            "kind": template.kind,
            "title": template.title,
            "description": template.description,
            "thankYou": template.thank_you,
            "scaleIcon": template.scale_icon,
            "isActive": template.is_active,
            "company": {
                "name": template.company.name,
                "description": template.company.description or "",
                "logoUrl": template.company.logo_src(),
            },
            "questions": [q.to_dict() for q in template.questions],
        }
    )


@bp.post("/surveys/<token>/responses")
@limiter.limit(_limit("RATELIMIT_SUBMIT"))
@limiter.limit(_limit("RATELIMIT_SUBMIT_PER_SURVEY"), key_func=_survey_key)
def submit(token):
    template = _get_by_token(token)
    if not template.is_active:
        raise ApiError(410, "survey_closed", "Esta pesquisa não está mais recebendo respostas.")

    data = request.get_json(silent=True) or {}
    name = text_field(data, "name", max_len=120, label="nome")
    email = email_field(data)
    source = data.get("source") if data.get("source") in SOURCES else "link"
    raw = data.get("answers") or {}
    if not isinstance(raw, dict):
        raise ApiError(422, "invalid_answers", "Respostas inválidas.")

    response = Response(template_id=template.id, respondent_name=name, respondent_email=email, source=source)
    for q in template.questions:
        value = raw.get(q.id)
        empty = value is None or (isinstance(value, str) and not value.strip())
        if empty:
            if q.required:
                raise ApiError(422, "answer_required", "Responda todas as perguntas obrigatórias.", q.id)
            continue
        answer = Answer(question=q)
        if q.type == "scale":
            if isinstance(value, bool) or not isinstance(value, int) or not (q.scale_min <= value <= q.scale_max):
                raise ApiError(422, "invalid_answer", "Nota fora da escala.", q.id)
            answer.value_int = value
            if q.is_primary:
                response.score = value
        elif q.type == "boolean":
            if not isinstance(value, bool):
                raise ApiError(422, "invalid_answer", "Resposta inválida.", q.id)
            answer.value_bool = value
        else:
            if not isinstance(value, str) or len(value) > 2000:
                raise ApiError(422, "invalid_answer", "Resposta muito longa (máximo 2000 caracteres).", q.id)
            answer.value_text = value.strip()
        response.answers.append(answer)

    db.session.add(response)
    db.session.commit()
    return jsonify({"ok": True, "thankYou": template.thank_you}), 201
