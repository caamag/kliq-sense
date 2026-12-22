"""Testes de unidade: métricas, validação e segurança, sem passar pelas rotas."""

from datetime import date, datetime, timezone

import pytest

from app.errors import ApiError
from app.metrics import bucket_range, bucket_start, classify, evolution, local_date, pick_granularity, summarize
from app.validation import email_field, template_payload, text_field
from conftest import NPS_BODY


# ---------- métricas ----------

def test_classify_none_is_none():
    assert classify("nps", None) is None
    assert classify("csat", None) is None


def test_summarize_empty_has_zero_rates():
    s = summarize("nps", [])
    assert s == {
        "responses": 0, "score": None, "average": None, "positive": 0, "neutral": 0, "negative": 0,
        "positivePct": 0, "neutralPct": 0, "negativePct": 0,
    }


def test_summarize_rates_and_average():
    s = summarize("nps", [10, 10, 8, 0])
    assert s["score"] == 25 and s["average"] == 7.0
    assert (s["positivePct"], s["neutralPct"], s["negativePct"]) == (50.0, 25.0, 25.0)


@pytest.mark.parametrize(
    ("start", "end", "expected"),
    [
        (date(2026, 1, 1), date(2026, 1, 31), "day"),
        (date(2026, 1, 1), date(2026, 2, 1), "week"),
        (date(2026, 1, 1), date(2026, 6, 29), "week"),
        (date(2026, 1, 1), date(2026, 6, 30), "month"),
    ],
)
def test_pick_granularity(start, end, expected):
    assert pick_granularity(start, end) == expected


def test_bucket_start():
    wednesday = date(2026, 12, 23)
    assert bucket_start(wednesday, "day") == wednesday
    assert bucket_start(wednesday, "week") == date(2026, 12, 21)  # segunda-feira
    assert bucket_start(wednesday, "month") == date(2026, 12, 1)


def test_bucket_range_month_crosses_year():
    out = bucket_range(date(2026, 11, 15), date(2027, 2, 3), "month")
    assert out == [date(2026, 11, 1), date(2026, 12, 1), date(2027, 1, 1), date(2027, 2, 1)]


def test_bucket_range_week_and_day():
    assert len(bucket_range(date(2026, 12, 1), date(2026, 12, 7), "day")) == 7
    weeks = bucket_range(date(2026, 12, 2), date(2026, 12, 20), "week")
    assert weeks == [date(2026, 11, 30), date(2026, 12, 7), date(2026, 12, 14)]


def test_evolution_groups_and_ignores_out_of_range():
    points = [(date(2026, 12, 1), 10), (date(2026, 12, 1), 0), (date(2026, 12, 3), 9), (date(2025, 1, 1), 5)]
    out = evolution("nps", points, date(2026, 12, 1), date(2026, 12, 3), "day")
    assert [b["responses"] for b in out] == [2, 0, 1]
    assert [b["score"] for b in out] == [0, None, 100]
    # Acumulada: 1 promotor e 1 detrator (0), segue em 0 no dia vazio, depois 2 promotores de 3 (33)
    assert [b["cumulative"] for b in out] == [0, 0, 33]
    assert out[0]["date"] == "2026-12-01"


def test_evolution_cumulative_starts_empty():
    out = evolution("csat", [(date(2026, 12, 2), 5)], date(2026, 12, 1), date(2026, 12, 2), "day")
    assert [b["cumulative"] for b in out] == [None, 100]


def test_local_date_applies_offset():
    dt = datetime(2026, 12, 22, 1, 30, tzinfo=timezone.utc)
    assert local_date(dt, -180) == date(2026, 12, 21)
    assert local_date(dt, 0) == date(2026, 12, 22)


# ---------- validação ----------

def _code(fn, *args, **kwargs):
    with pytest.raises(ApiError) as info:
        fn(*args, **kwargs)
    return info.value.code


def test_text_field_rules():
    assert text_field({"a": "  oi  "}, "a", max_len=10) == "oi"
    assert text_field({"a": None}, "a", max_len=10, required=False) == ""
    assert text_field({}, "a", max_len=10, required=False) == ""
    assert _code(text_field, {"a": 5}, "a", max_len=10) == "invalid_field"
    assert _code(text_field, {"a": "  "}, "a", max_len=10) == "required_field"
    assert _code(text_field, {"a": "x" * 11}, "a", max_len=10) == "too_long"


def test_email_field_lowercases_and_validates():
    assert email_field({"email": " Ana@Empresa.COM "}) == "ana@empresa.com"
    assert _code(email_field, {"email": "ana@empresa"}) == "invalid_email"
    assert _code(email_field, {"email": "ana empresa@x.com"}) == "invalid_email"


def _body(**changes):
    body = {**NPS_BODY, "questions": [dict(q) for q in NPS_BODY["questions"]]}
    body.update(changes)
    return body


def test_template_payload_cleans_data():
    out = template_payload(_body(title="  Meu modelo ", isActive=0), creating=True)
    assert out["title"] == "Meu modelo" and out["kind"] == "nps" and out["is_active"] is False
    assert [q["position"] for q in out["questions"]] == [0, 1, 2]
    assert out["questions"][0]["required"] is True
    assert out["questions"][2]["required"] is False


def test_template_payload_primary_is_always_required():
    body = _body()
    body["questions"][0]["required"] = False
    assert template_payload(body, creating=True)["questions"][0]["required"] is True


def test_template_payload_kind_only_checked_on_create():
    assert "kind" not in template_payload(_body(kind="xyz"), creating=False)
    assert _code(template_payload, _body(kind="xyz"), creating=True) == "invalid_kind"


def test_template_payload_default_icon_is_stars():
    body = _body()
    del body["scaleIcon"]
    assert template_payload(body, creating=True)["scale_icon"] == "stars"


@pytest.mark.parametrize(
    ("mutate", "code"),
    [
        (lambda b: b.update(scaleIcon="thumbs"), "invalid_icon"),
        (lambda b: b.update(questions=[]), "no_questions"),
        (lambda b: b.update(questions="x"), "no_questions"),
        (lambda b: b["questions"].append("x"), "invalid_question"),
        (lambda b: b["questions"][1].update(type="video"), "invalid_question_type"),
        (lambda b: b["questions"][1].update(text="  "), "question_text_required"),
        (lambda b: b["questions"][1].update(text="x" * 301), "question_too_long"),
        (lambda b: b["questions"][1].update(isPrimary=True), "primary_required"),
        (lambda b: (b["questions"][0].update(isPrimary=False), b["questions"][1].update(isPrimary=True)), "primary_required"),
    ],
)
def test_template_payload_errors(mutate, code):
    body = _body()
    mutate(body)
    assert _code(template_payload, body, creating=True) == code


def test_template_payload_rejects_non_dict():
    assert _code(template_payload, ["x"], creating=True) == "invalid_body"
    assert _code(template_payload, None, creating=False) == "invalid_body"


def test_template_payload_keeps_only_string_ids():
    body = _body()
    body["questions"][0]["id"] = "abc"
    body["questions"][1]["id"] = 123
    out = template_payload(body, creating=False)
    assert [q["id"] for q in out["questions"]] == ["abc", None, None]
