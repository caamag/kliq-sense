import copy

from app.metrics import classify, summarize
from conftest import NPS_BODY, register


def create(client, auth, body=None):
    res = client.post("/api/templates", json=body or NPS_BODY, headers=auth)
    assert res.status_code == 201, res.json
    return res.json


def answer(client, template, score, *, back=True, text="", name="Bia", email="bia@x.com"):
    q = template["questions"]
    payload = {"name": name, "email": email, "answers": {q[0]["id"]: score, q[1]["id"]: back, q[2]["id"]: text}}
    return client.post(f"/api/public/surveys/{template['shareToken']}/responses", json=payload)


# ---------- métricas ----------

def test_nps_classification_and_score():
    assert [classify("nps", s) for s in (10, 9, 8, 7, 6, 0)] == ["positive", "positive", "neutral", "neutral", "negative", "negative"]
    s = summarize("nps", [10, 9, 8, 6, 3])  # 2 promotores, 1 neutro, 2 detratores
    assert s["score"] == 0 and s["positive"] == 2 and s["negative"] == 2


def test_csat_score_is_share_of_satisfied():
    assert [classify("csat", s) for s in (5, 4, 3, 2, 1)] == ["positive", "positive", "neutral", "negative", "negative"]
    assert summarize("csat", [5, 4, 3, 1])["score"] == 50
    assert summarize("csat", [])["score"] is None


# ---------- autenticação ----------

def test_register_login_and_me(client):
    register(client)
    bad = client.post("/api/auth/login", json={"email": "ana@empresa.com", "password": "errada"})
    assert bad.status_code == 401
    ok = client.post("/api/auth/login", json={"email": "ANA@empresa.com", "password": "senha-forte"})
    assert ok.status_code == 200
    me = client.get("/api/auth/me", headers={"Authorization": f"Bearer {ok.json['token']}"})
    assert me.json["company"]["name"] == "Empresa A"


def test_duplicate_email_is_rejected(client):
    register(client)
    res = client.post("/api/auth/register", json={"companyName": "B", "name": "B", "email": "ana@empresa.com", "password": "12345678"})
    assert res.status_code == 409


def test_routes_require_login(client):
    assert client.get("/api/templates").status_code == 401


# ---------- modelos ----------

def test_template_limits(client, auth):
    body = copy.deepcopy(NPS_BODY)
    body["questions"] += [{"type": "text", "text": f"Extra {i}"} for i in range(8)]  # 11 perguntas
    assert client.post("/api/templates", json=body, headers=auth).json["error"]["code"] == "too_many_questions"

    body = copy.deepcopy(NPS_BODY)
    body["questions"][0]["isPrimary"] = False
    assert client.post("/api/templates", json=body, headers=auth).json["error"]["code"] == "primary_required"


def test_nps_primary_scale_is_0_to_10(client, auth):
    t = create(client, auth)
    assert (t["questions"][0]["scaleMin"], t["questions"][0]["scaleMax"]) == (0, 10)


def test_companies_do_not_see_each_other(client, auth):
    t = create(client, auth)
    other = register(client, email="bob@outra.com", company="Outra")
    assert client.get("/api/templates", headers=other).json == []
    assert client.get(f"/api/templates/{t['id']}", headers=other).status_code == 404


def test_structure_locked_after_responses(client, auth):
    t = create(client, auth)
    assert answer(client, t, 9).status_code == 201
    body = copy.deepcopy(NPS_BODY)
    body["questions"] = [dict(q, id=t["questions"][i]["id"]) for i, q in enumerate(body["questions"])]
    body["questions"][1]["text"] = "Você voltaria a comprar?"
    res = client.put(f"/api/templates/{t['id']}", json=body, headers=auth)
    assert res.status_code == 200 and res.json["questions"][1]["text"] == "Você voltaria a comprar?"

    body["questions"].pop()
    assert client.put(f"/api/templates/{t['id']}", json=body, headers=auth).status_code == 409


# ---------- pesquisa pública ----------

def test_public_submit_validation(client, auth):
    t = create(client, auth)
    assert answer(client, t, 11).status_code == 422
    assert answer(client, t, 8, email="invalido").status_code == 422
    assert answer(client, t, 8).status_code == 201

    client.patch(f"/api/templates/{t['id']}/status", json={"isActive": False}, headers=auth)
    assert answer(client, t, 8).status_code == 410


def test_report(client, auth):
    t = create(client, auth)
    for score, text in ((10, "Ótimo"), (9, ""), (7, ""), (2, "Demorou")):
        assert answer(client, t, score, text=text).status_code == 201
    rep = client.get(f"/api/templates/{t['id']}/report", headers=auth).json
    assert rep["summary"]["responses"] == 4
    assert rep["summary"]["score"] == 25  # 50% promotores − 25% detratores
    assert sum(b["responses"] for b in rep["evolution"]) == 4
    assert len(rep["histogram"]) == 11
    text_q = next(q for q in rep["questions"] if q["type"] == "text")
    assert {x["text"] for x in text_q["latest"]} == {"Ótimo", "Demorou"}

    csv = client.get(f"/api/templates/{t['id']}/responses.csv", headers=auth)
    assert csv.status_code == 200 and "Demorou" in csv.get_data(as_text=True)
