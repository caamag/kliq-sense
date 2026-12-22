from collections import Counter
from datetime import date, datetime, time, timedelta, timezone

from flask import Blueprint, jsonify, request

from ..errors import ApiError
from ..extensions import db
from ..metrics import classify, evolution, local_date, pick_granularity, summarize
from ..models import Answer, Response, iso
from ..security import login_required
from .templates import get_owned_template

bp = Blueprint("reports", __name__, url_prefix="/api/templates")


def _parse_date(value: str | None, fallback: date) -> date:
    if not value:
        return fallback
    try:
        return date.fromisoformat(value)
    except ValueError:
        raise ApiError(422, "invalid_date", "Data inválida (use AAAA-MM-DD).")


def _utc_bounds(start: date, end: date, offset: int) -> tuple[datetime, datetime]:
    """Converte o período no fuso do admin para UTC (fim exclusivo)."""
    lo = datetime.combine(start, time.min, tzinfo=timezone.utc) - timedelta(minutes=offset)
    hi = datetime.combine(end + timedelta(days=1), time.min, tzinfo=timezone.utc) - timedelta(minutes=offset)
    return lo, hi


def _responses_between(template_id: str, lo: datetime, hi: datetime) -> list[Response]:
    return db.session.scalars(
        db.select(Response)
        .filter_by(template_id=template_id)
        .where(Response.created_at >= lo, Response.created_at < hi)
        .order_by(Response.created_at.desc())
    ).all()


def _aware(dt: datetime) -> datetime:
    return dt if dt.tzinfo else dt.replace(tzinfo=timezone.utc)


@bp.get("/<template_id>/report")
@login_required
def report(template_id):
    template = get_owned_template(template_id)
    try:
        offset = int(request.args.get("tzOffset", "0"))  # minutos a somar ao UTC (ex.: −180 em Brasília)
    except ValueError:
        offset = 0
    offset = max(-840, min(840, offset))

    today = local_date(datetime.now(timezone.utc), offset)
    end = _parse_date(request.args.get("to"), today)
    start = _parse_date(request.args.get("from"), end - timedelta(days=29))
    if start > end:
        start, end = end, start
    if (end - start).days > 366 * 3:
        raise ApiError(422, "range_too_long", "Escolha um período de até 3 anos.")
    granularity = request.args.get("granularity")
    if granularity not in ("day", "week", "month"):
        granularity = pick_granularity(start, end)

    lo, hi = _utc_bounds(start, end, offset)
    responses = _responses_between(template.id, lo, hi)

    # Período anterior com o mesmo tamanho, para comparar
    span = (end - start).days + 1
    prev_lo, prev_hi = _utc_bounds(start - timedelta(days=span), start - timedelta(days=1), offset)
    previous = _responses_between(template.id, prev_lo, prev_hi)

    kind = template.kind
    scores = [r.score for r in responses if r.score is not None]
    summary = summarize(kind, scores)
    prev_summary = summarize(kind, [r.score for r in previous if r.score is not None])
    summary["previousScore"] = prev_summary["score"]
    summary["previousResponses"] = prev_summary["responses"]
    summary["previousAverage"] = prev_summary["average"]

    points = [(local_date(_aware(r.created_at), offset), r.score) for r in responses if r.score is not None]
    primary = template.primary_question
    lo_val, hi_val = (primary.scale_min, primary.scale_max) if primary else (0, 10)
    hist = Counter(scores)

    answers = db.session.scalars(
        db.select(Answer).where(Answer.response_id.in_([r.id for r in responses] or [""]))
    ).all()
    by_question: dict[str, list[Answer]] = {}
    for a in answers:
        by_question.setdefault(a.question_id, []).append(a)
    resp_by_id = {r.id: r for r in responses}

    questions = []
    for q in template.questions:
        qa = by_question.get(q.id, [])
        item = {"id": q.id, "text": q.text, "type": q.type, "isPrimary": q.is_primary, "answered": len(qa)}
        if q.type == "scale":
            values = [a.value_int for a in qa if a.value_int is not None]
            c = Counter(values)
            item["average"] = round(sum(values) / len(values), 2) if values else None
            item["scaleMin"], item["scaleMax"] = q.scale_min, q.scale_max
            item["distribution"] = [{"value": v, "count": c.get(v, 0)} for v in range(q.scale_min, q.scale_max + 1)]
        elif q.type == "boolean":
            item["yes"] = sum(1 for a in qa if a.value_bool is True)
            item["no"] = sum(1 for a in qa if a.value_bool is False)
        else:
            texts = [a for a in qa if a.value_text]
            texts.sort(key=lambda a: resp_by_id[a.response_id].created_at, reverse=True)
            item["latest"] = [
                {
                    "text": a.value_text,
                    "name": resp_by_id[a.response_id].respondent_name,
                    "score": resp_by_id[a.response_id].score,
                    "category": classify(kind, resp_by_id[a.response_id].score),
                    "createdAt": iso(resp_by_id[a.response_id].created_at),
                }
                for a in texts[:30]
            ]
        questions.append(item)

    sources = Counter(r.source for r in responses)
    weekday = Counter(local_date(_aware(r.created_at), offset).weekday() for r in responses)

    return jsonify(
        {
            "template": template.to_dict(with_questions=False),
            "period": {"from": start.isoformat(), "to": end.isoformat(), "granularity": granularity},
            "summary": summary,
            "evolution": evolution(kind, points, start, end, granularity),
            "histogram": [{"value": v, "count": hist.get(v, 0)} for v in range(lo_val, hi_val + 1)],
            "sources": [{"source": s, "count": sources.get(s, 0)} for s in ("link", "qr", "whatsapp", "email")],
            "weekdays": [{"weekday": d, "count": weekday.get(d, 0)} for d in range(7)],
            "questions": questions,
            "recent": [
                {
                    "id": r.id,
                    "name": r.respondent_name,
                    "email": r.respondent_email,
                    "score": r.score,
                    "category": classify(kind, r.score),
                    "source": r.source,
                    "createdAt": iso(r.created_at),
                }
                for r in responses[:50]
            ],
        }
    )
