"""Testes das rotas: autenticação, modelos, pesquisa pública, relatórios e CLI."""

import copy
from datetime import datetime, timedelta, timezone

import jwt

from app.cli import DEMO_EMAIL
from app.extensions import db
from app.models import Response, Template, User
from conftest import NPS_BODY, register

CSAT_BODY = {
    "kind": "csat",
    "title": "Pesquisa CSAT",
    "scaleIcon": "emojis",
    "questions": [
        {"type": "scale", "text": "Quão satisfeito você ficou?", "isPrimary": True},
        {"type": "scale", "text": "E a entrega?", "required": False},
        {"type": "boolean", "text": "Chegou completo?"},
        {"type": "text", "text": "Comentário", "required": False},
    ],
}


def create(client, auth, body=None):
    res = client.post("/api/templates", json=body or NPS_BODY, headers=auth)
    assert res.status_code == 201, res.json
    return res.json


def submit(client, template, answers, **extra):
    payload = {"name": "Bia", "email": "bia@x.com", "answers": answers, **extra}
    return client.post(f"/api/public/surveys/{template['shareToken']}/responses", json=payload)


def nps_answers(t, score=9, back=True, text=""):
    q = t["questions"]
    return {q[0]["id"]: score, q[1]["id"]: back, q[2]["id"]: text}


# ---------- app ----------

def test_health_and_json_errors(client):
    assert client.get("/api/health").json == {"ok": True}
    assert client.get("/api/nada").json["error"]["code"] == "not_found"
    res = client.delete("/api/health")
    assert res.status_code == 405 and res.json["error"]["code"] == "method_not_allowed"


# ---------- autenticação ----------

def test_register_validation(client):
    base = {"companyName": "Empresa", "name": "Ana", "email": "ana@x.com", "password": "12345678"}
    assert client.post("/api/auth/register", json={**base, "password": "123"}).json["error"]["code"] == "weak_password"
    assert client.post("/api/auth/register", json={**base, "password": 12345678}).json["error"]["code"] == "weak_password"
    res = client.post("/api/auth/register", json={**base, "companyName": ""})
    assert res.status_code == 422 and res.json["error"]["field"] == "companyName"
    assert client.post("/api/auth/register", json={**base, "email": "x"}).json["error"]["code"] == "invalid_email"
    assert client.post("/api/auth/register", data="não é json").status_code == 422


def test_register_returns_session(client):
    res = client.post("/api/auth/register", json={"companyName": "Loja", "name": "Ana", "email": "Ana@X.com", "password": "12345678"})
    assert res.status_code == 201
    assert res.json["user"]["email"] == "ana@x.com" and res.json["company"]["name"] == "Loja"
    assert res.json["token"]


def test_login_without_email(client):
    assert client.post("/api/auth/login", json={}).status_code == 401
    assert client.post("/api/auth/login", json={"email": "ninguem@x.com", "password": "x"}).status_code == 401


def test_token_errors(client, app):
    assert client.get("/api/auth/me", headers={"Authorization": "Token abc"}).status_code == 401
    bad = client.get("/api/auth/me", headers={"Authorization": "Bearer abc"})
    assert bad.status_code == 401 and "expirada" in bad.json["error"]["message"]

    expired = jwt.encode({"sub": "x", "exp": datetime.now(timezone.utc) - timedelta(hours=1)}, "test-secret", algorithm="HS256")
    assert client.get("/api/auth/me", headers={"Authorization": f"Bearer {expired}"}).status_code == 401

    headers = register(client)
    db.session.delete(db.session.scalar(db.select(User)))
    db.session.commit()
    assert client.get("/api/auth/me", headers=headers).status_code == 401


# ---------- modelos ----------

def test_list_includes_stats(client, auth):
    t = create(client, auth)
    c = create(client, auth, CSAT_BODY)
    for s in (10, 9, 3):
        assert submit(client, t, nps_answers(t, s)).status_code == 201
    items = {i["id"]: i for i in client.get("/api/templates", headers=auth).json}
    assert items[t["id"]]["stats"]["responses"] == 3
    assert items[t["id"]]["stats"]["score"] == 33
    assert items[t["id"]]["stats"]["lastResponseAt"]
    assert items[t["id"]]["questionCount"] == 3
    assert items[c["id"]]["stats"] == {"responses": 0, "score": None, "positivePct": 0, "negativePct": 0, "lastResponseAt": None}


def test_get_template_has_response_count(client, auth):
    t = create(client, auth)
    submit(client, t, nps_answers(t))
    got = client.get(f"/api/templates/{t['id']}", headers=auth).json
    assert got["responseCount"] == 1 and len(got["questions"]) == 3


def test_csat_scales_are_1_to_5(client, auth):
    c = create(client, auth, CSAT_BODY)
    assert {(q["scaleMin"], q["scaleMax"]) for q in c["questions"] if q["type"] == "scale"} == {(1, 5)}


def test_update_without_responses_can_change_structure(client, auth):
    t = create(client, auth)
    body = copy.deepcopy(NPS_BODY)
    body["questions"] = [dict(body["questions"][0], id=t["questions"][0]["id"]), {"type": "text", "text": "Nova"}]
    body.update(title="Novo título", scaleIcon="hearts", isActive=False)
    res = client.put(f"/api/templates/{t['id']}", json=body, headers=auth)
    assert res.status_code == 200
    assert res.json["title"] == "Novo título" and res.json["isActive"] is False and res.json["scaleIcon"] == "hearts"
    assert [q["text"] for q in res.json["questions"]] == ["Quanto você recomendaria?", "Nova"]
    assert res.json["questions"][0]["id"] == t["questions"][0]["id"]


def test_update_locked_when_type_changes(client, auth):
    t = create(client, auth)
    submit(client, t, nps_answers(t))
    body = copy.deepcopy(NPS_BODY)
    body["questions"] = [dict(q, id=t["questions"][i]["id"]) for i, q in enumerate(body["questions"])]
    body["questions"][1]["type"] = "text"
    res = client.put(f"/api/templates/{t['id']}", json=body, headers=auth)
    assert res.status_code == 409 and res.json["error"]["code"] == "template_locked"


def test_update_with_responses_can_reorder(client, auth):
    t = create(client, auth)
    submit(client, t, nps_answers(t))
    body = copy.deepcopy(NPS_BODY)
    body["questions"] = [dict(q, id=t["questions"][i]["id"]) for i, q in enumerate(body["questions"])]
    body["questions"] = [body["questions"][2], body["questions"][0], body["questions"][1]]
    res = client.put(f"/api/templates/{t['id']}", json=body, headers=auth)
    assert res.status_code == 200
    assert [q["text"] for q in res.json["questions"]] == ["Comentário", "Quanto você recomendaria?", "Voltaria?"]


def test_status_toggle(client, auth):
    t = create(client, auth)
    off = client.patch(f"/api/templates/{t['id']}/status", json={"isActive": False}, headers=auth)
    assert off.json["isActive"] is False
    on = client.patch(f"/api/templates/{t['id']}/status", json={"isActive": True}, headers=auth)
    assert on.json["isActive"] is True


def test_duplicate_starts_paused_without_responses(client, auth):
    t = create(client, auth)
    submit(client, t, nps_answers(t))
    res = client.post(f"/api/templates/{t['id']}/duplicate", headers=auth)
    assert res.status_code == 201
    dup = res.json
    assert dup["title"] == "Pesquisa NPS (cópia)" and dup["isActive"] is False
    assert dup["shareToken"] != t["shareToken"]
    assert [q["type"] for q in dup["questions"]] == ["scale", "boolean", "text"]
    assert client.get(f"/api/templates/{dup['id']}", headers=auth).json["responseCount"] == 0


def test_delete_removes_template_and_responses(client, auth):
    t = create(client, auth)
    submit(client, t, nps_answers(t))
    assert client.delete(f"/api/templates/{t['id']}", headers=auth).status_code == 204
    assert client.get(f"/api/templates/{t['id']}", headers=auth).status_code == 404
    assert db.session.scalar(db.select(db.func.count()).select_from(Response)) == 0


def test_other_company_cannot_change_template(client, auth):
    t = create(client, auth)
    other = register(client, email="bob@outra.com", company="Outra")
    assert client.delete(f"/api/templates/{t['id']}", headers=other).status_code == 404
    assert client.patch(f"/api/templates/{t['id']}/status", json={"isActive": False}, headers=other).status_code == 404
    assert client.get(f"/api/templates/{t['id']}/report", headers=other).status_code == 404


def test_csv_export_formats_answers(client, auth):
    t = create(client, auth)
    submit(client, t, nps_answers(t, 10, True, "Ótimo café"))
    submit(client, t, nps_answers(t, 3, False))
    res = client.get(f"/api/templates/{t['id']}/responses.csv", headers=auth)
    body = res.get_data(as_text=True)
    assert body.startswith("\ufeffdata;nome;email;origem;nota;categoria;")
    assert "attachment" in res.headers["Content-Disposition"]
    assert ";10;positive;10;sim;Ótimo café" in body
    assert ";3;negative;3;não;" in body


# ---------- pesquisa pública ----------

def test_public_survey_payload(client, auth):
    t = create(client, auth)
    res = client.get(f"/api/public/surveys/{t['shareToken']}")
    assert res.json["company"] == {"name": "Empresa A", "description": "", "logoUrl": None} and res.json["kind"] == "nps" and len(res.json["questions"]) == 3
    assert client.get("/api/public/surveys/nao-existe").status_code == 404


def test_public_submit_answer_types(client, auth):
    t = create(client, auth)
    q = t["questions"]
    assert submit(client, t, "x").json["error"]["code"] == "invalid_answers"
    assert submit(client, t, {q[0]["id"]: True, q[1]["id"]: True}).json["error"]["code"] == "invalid_answer"
    assert submit(client, t, {q[0]["id"]: "9", q[1]["id"]: True}).json["error"]["code"] == "invalid_answer"
    assert submit(client, t, {q[0]["id"]: 9, q[1]["id"]: "sim"}).json["error"]["code"] == "invalid_answer"
    assert submit(client, t, {q[0]["id"]: 9, q[1]["id"]: True, q[2]["id"]: "x" * 2001}).json["error"]["code"] == "invalid_answer"
    assert submit(client, t, {q[0]["id"]: 9, q[1]["id"]: True, q[2]["id"]: 5}).json["error"]["code"] == "invalid_answer"
    missing = submit(client, t, {q[0]["id"]: 9})
    assert missing.json["error"] == {"code": "answer_required", "message": "Responda todas as perguntas obrigatórias.", "field": q[1]["id"]}


def test_public_submit_source_and_optional(client, auth):
    t = create(client, auth)
    q = t["questions"]
    assert submit(client, t, {q[0]["id"]: 10, q[1]["id"]: False, q[2]["id"]: "  "}, source="qr").status_code == 201
    assert submit(client, t, {q[0]["id"]: 0, q[1]["id"]: True}, source="pombo").status_code == 201
    sources = sorted(r.source for r in db.session.scalars(db.select(Response)))
    assert sources == ["link", "qr"]


def test_public_submit_missing_name(client, auth):
    t = create(client, auth)
    res = client.post(f"/api/public/surveys/{t['shareToken']}/responses", json={"email": "a@b.com", "answers": {}})
    assert res.status_code == 422 and res.json["error"]["field"] == "name"


# ---------- relatórios ----------

def report(client, auth, t, **params):
    return client.get(f"/api/templates/{t['id']}/report", query_string=params, headers=auth)


def test_report_params(client, auth):
    t = create(client, auth)
    assert report(client, auth, t, **{"from": "2026-13-01"}).json["error"]["code"] == "invalid_date"
    assert report(client, auth, t, **{"from": "2020-01-01", "to": "2026-01-01"}).json["error"]["code"] == "range_too_long"

    swapped = report(client, auth, t, **{"from": "2026-03-01", "to": "2026-01-01"}).json["period"]
    assert swapped == {"from": "2026-01-01", "to": "2026-03-01", "granularity": "week"}

    forced = report(client, auth, t, **{"from": "2026-01-01", "to": "2026-01-10", "granularity": "month"}).json
    assert forced["period"]["granularity"] == "month" and len(forced["evolution"]) == 1

    assert report(client, auth, t, tzOffset="abc").status_code == 200
    assert report(client, auth, t, tzOffset="99999").status_code == 200


def test_report_full_breakdown(client, auth):
    c = create(client, auth, CSAT_BODY)
    q = c["questions"]
    submit(client, c, {q[0]["id"]: 5, q[1]["id"]: 4, q[2]["id"]: True, q[3]["id"]: "Rápido"}, source="whatsapp")
    submit(client, c, {q[0]["id"]: 3, q[2]["id"]: False})
    submit(client, c, {q[0]["id"]: 1, q[1]["id"]: 2, q[2]["id"]: False, q[3]["id"]: "Frio"}, source="qr")
    rep = report(client, auth, c).json

    assert rep["summary"]["score"] == 33 and rep["summary"]["average"] == 3.0
    assert rep["summary"]["previousResponses"] == 0 and rep["summary"]["previousScore"] is None
    assert [h["count"] for h in rep["histogram"]] == [1, 0, 1, 0, 1]
    assert {s["source"]: s["count"] for s in rep["sources"]} == {"link": 1, "qr": 1, "whatsapp": 1, "email": 0}
    assert sum(d["count"] for d in rep["weekdays"]) == 3

    primary, second, yes_no, text = rep["questions"]
    assert primary["isPrimary"] and primary["average"] == 3.0
    assert second["answered"] == 2 and second["average"] == 3.0
    assert [d["count"] for d in second["distribution"]] == [0, 1, 0, 1, 0]
    assert (yes_no["yes"], yes_no["no"]) == (1, 2)
    assert {(x["text"], x["category"]) for x in text["latest"]} == {("Rápido", "positive"), ("Frio", "negative")}
    assert len(rep["recent"]) == 3 and rep["recent"][0]["email"] == "bia@x.com"


def test_report_previous_period(client, auth, app):
    t = create(client, auth)
    submit(client, t, nps_answers(t, 10))
    old = db.session.scalar(db.select(Response))
    old.created_at = datetime.now(timezone.utc) - timedelta(days=40)
    db.session.commit()
    submit(client, t, nps_answers(t, 0))
    s = report(client, auth, t).json["summary"]
    assert (s["responses"], s["score"]) == (1, -100)
    assert (s["previousResponses"], s["previousScore"]) == (1, 100)


def test_report_empty_template(client, auth):
    t = create(client, auth)
    rep = report(client, auth, t).json
    assert rep["summary"]["responses"] == 0
    assert all(b["score"] is None for b in rep["evolution"])
    assert rep["questions"][2]["latest"] == []


# ---------- CLI ----------

def test_seed_demo_creates_data_once(app):
    runner = app.test_cli_runner()
    first = runner.invoke(args=["seed-demo"])
    assert "criada" in first.output
    assert db.session.scalar(db.select(User).filter_by(email=DEMO_EMAIL)) is not None
    templates = db.session.scalars(db.select(Template)).all()
    assert sorted(t.kind for t in templates) == ["csat", "nps"]
    assert db.session.scalar(db.select(db.func.count()).select_from(Response)) == 440

    second = runner.invoke(args=["seed-demo"])
    assert "já existe" in second.output
    assert db.session.scalar(db.select(db.func.count()).select_from(Response)) == 440
