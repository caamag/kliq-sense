"""Cálculo das métricas de NPS e CSAT.

NPS (Net Promoter Score) — pergunta de 0 a 10 ("Quanto você recomendaria…?")
    Promotores 9–10 · Neutros 7–8 · Detratores 0–6
    NPS = % promotores − % detratores  (vai de −100 a +100)

CSAT (Customer Satisfaction Score) — pergunta de 1 a 5 ("Quão satisfeito você ficou…?")
    Satisfeitos 4–5 · Neutros 3 · Insatisfeitos 1–2
    CSAT = % de satisfeitos  (vai de 0 a 100%)
"""

from collections import Counter
from datetime import date, datetime, timedelta


def classify(kind: str, score: int | None) -> str | None:
    if score is None:
        return None
    if kind == "nps":
        return "positive" if score >= 9 else "neutral" if score >= 7 else "negative"
    return "positive" if score >= 4 else "neutral" if score == 3 else "negative"


def summarize(kind: str, scores: list[int]) -> dict:
    """Totais e nota de uma lista de notas da pergunta principal."""
    total = len(scores)
    counts = Counter(classify(kind, s) for s in scores)
    pos, neu, neg = counts["positive"], counts["neutral"], counts["negative"]
    if total == 0:
        value = None
    elif kind == "nps":
        value = round((pos - neg) * 100 / total)
    else:
        value = round(pos * 100 / total)
    return {
        "responses": total,
        "score": value,
        "average": round(sum(scores) / total, 2) if total else None,
        "positive": pos,
        "neutral": neu,
        "negative": neg,
        "positivePct": round(pos * 100 / total, 1) if total else 0,
        "neutralPct": round(neu * 100 / total, 1) if total else 0,
        "negativePct": round(neg * 100 / total, 1) if total else 0,
    }


def pick_granularity(start: date, end: date) -> str:
    days = (end - start).days + 1
    if days <= 31:
        return "day"
    if days <= 180:
        return "week"
    return "month"


def bucket_start(d: date, granularity: str) -> date:
    if granularity == "week":
        return d - timedelta(days=d.weekday())
    if granularity == "month":
        return d.replace(day=1)
    return d


def bucket_range(start: date, end: date, granularity: str) -> list[date]:
    out: list[date] = []
    cur = bucket_start(start, granularity)
    while cur <= end:
        out.append(cur)
        if granularity == "day":
            cur += timedelta(days=1)
        elif granularity == "week":
            cur += timedelta(days=7)
        else:
            cur = (cur.replace(day=28) + timedelta(days=4)).replace(day=1)
    return out


def evolution(kind: str, points: list[tuple[date, int]], start: date, end: date, granularity: str) -> list[dict]:
    """Nota e volume de respostas por período (dia, semana ou mês).

    `cumulative` é a nota de todas as respostas do início do período até aquele ponto:
    uma linha contínua, que termina igual à nota do período e não salta a cada resposta isolada.
    """
    grouped: dict[date, list[int]] = {b: [] for b in bucket_range(start, end, granularity)}
    for d, score in points:
        b = bucket_start(d, granularity)
        if b in grouped:
            grouped[b].append(score)
    result = []
    running: list[int] = []
    for b, scores in grouped.items():
        s = summarize(kind, scores)
        running.extend(scores)
        result.append({
            "date": b.isoformat(),
            "responses": s["responses"],
            "score": s["score"],
            "average": s["average"],
            "cumulative": summarize(kind, running)["score"],
        })
    return result


def local_date(dt: datetime, offset_minutes: int) -> date:
    return (dt + timedelta(minutes=offset_minutes)).date()
