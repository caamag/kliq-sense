import pytest

from app import create_app
from app.config import TestConfig
from app.extensions import db

from conftest import NPS_BODY, register


def make_app(**overrides):
    config = type("LimitedConfig", (TestConfig,), overrides)
    app = create_app(config)
    with app.app_context():
        db.create_all()
    return app


@pytest.fixture()
def limited():
    app = make_app(RATELIMIT_SUBMIT="3 per minute", RATELIMIT_SURVEY_READ="4 per minute", RATELIMIT_SUBMIT_PER_SURVEY="5 per minute")
    yield app
    with app.app_context():
        db.session.remove()
        db.drop_all()


def survey_token(client) -> str:
    auth = register(client)
    created = client.post("/api/templates", json=NPS_BODY, headers=auth).json
    return created["shareToken"]


def answer(client, token, ip="10.0.0.1"):
    if token not in ANSWERS:
        q = client.get(f"/api/public/surveys/{token}", environ_base={"REMOTE_ADDR": "10.9.9.9"}).json["questions"]
        ANSWERS[token] = {q[0]["id"]: 9, q[1]["id"]: True}
    body = {"name": "Bia", "email": "bia@cliente.com", "answers": ANSWERS[token]}
    return client.post(f"/api/public/surveys/{token}/responses", json=body, environ_base={"REMOTE_ADDR": ip})


ANSWERS: dict[str, dict] = {}


def test_submit_is_limited_per_ip(limited):
    client = limited.test_client()
    token = survey_token(client)
    first = answer(client, token)
    assert first.status_code == 201
    assert "X-RateLimit-Remaining" in first.headers
    assert [answer(client, token).status_code for _ in range(2)] == [201, 201]

    blocked = answer(client, token)
    assert blocked.status_code == 429
    assert blocked.json["error"]["code"] == "rate_limited"
    assert int(blocked.headers["Retry-After"]) > 0

    assert answer(client, token, ip="10.0.0.2").status_code == 201


def test_submit_has_a_ceiling_per_survey(limited):
    client = limited.test_client()
    token = survey_token(client)
    codes = [answer(client, token, ip=f"10.0.1.{i}").status_code for i in range(6)]
    assert codes == [201] * 5 + [429]


def test_survey_page_is_limited_per_ip(limited):
    client = limited.test_client()
    token = survey_token(client)
    codes = [client.get(f"/api/public/surveys/{token}").status_code for _ in range(5)]
    assert codes == [200] * 4 + [429]


def test_limit_counts_even_for_unknown_surveys(limited):
    client = limited.test_client()
    codes = [client.post("/api/public/surveys/nao-existe/responses", json={}).status_code for _ in range(4)]
    assert codes == [404] * 3 + [429]


def test_trusted_proxy_uses_the_client_ip():
    app = make_app(RATELIMIT_SUBMIT="1 per minute", TRUSTED_PROXIES=1)
    client = app.test_client()
    token = survey_token(client)

    def via_proxy(client_ip):
        return client.post(
            f"/api/public/surveys/{token}/responses",
            json={},
            headers={"X-Forwarded-For": client_ip},
            environ_base={"REMOTE_ADDR": "172.16.0.1"},
        ).status_code

    assert via_proxy("200.1.1.1") == 422
    assert via_proxy("200.1.1.2") == 422
    assert via_proxy("200.1.1.1") == 429


def login(client, email, password, ip="10.0.0.1"):
    body = {"email": email, "password": password}
    return client.post("/api/auth/login", json=body, environ_base={"REMOTE_ADDR": ip}).status_code


def test_login_is_limited_per_ip():
    app = make_app(RATELIMIT_LOGIN="3 per minute")
    client = app.test_client()
    register(client)
    codes = [login(client, f"outra{i}@empresa.com", "errada") for i in range(4)]
    assert codes == [401, 401, 401, 429]
    assert login(client, "ana@empresa.com", "senha-forte", ip="10.0.0.2") == 200


def test_wrong_passwords_lock_the_account_from_any_ip():
    app = make_app(RATELIMIT_LOGIN_PER_ACCOUNT="3 per minute")
    client = app.test_client()
    register(client)
    assert login(client, "ana@empresa.com", "senha-forte") == 200
    assert login(client, "ana@empresa.com", "senha-forte") == 200
    codes = [login(client, " ANA@empresa.com ", "errada", ip=f"10.0.2.{i}") for i in range(3)]
    assert codes == [401, 401, 401]
    assert login(client, "ana@empresa.com", "senha-forte", ip="10.0.3.1") == 429
    assert login(client, "bia@empresa.com", "errada", ip="10.0.3.1") == 401


def test_register_is_limited_per_ip():
    app = make_app(RATELIMIT_REGISTER="2 per minute")
    client = app.test_client()
    register(client, email="a@empresa.com")
    register(client, email="b@empresa.com")
    body = {"companyName": "C", "name": "C", "email": "c@empresa.com", "password": "senha-forte"}
    blocked = client.post("/api/auth/register", json=body)
    assert blocked.status_code == 429
    assert blocked.json["error"]["code"] == "rate_limited"


def test_login_key_ignores_a_non_text_email():
    app = make_app(RATELIMIT_LOGIN_PER_ACCOUNT="1 per minute")
    client = app.test_client()
    statuses = [client.post("/api/auth/login", json={"email": 123, "password": "x"}).status_code for _ in range(2)]
    assert statuses == [401, 429]
