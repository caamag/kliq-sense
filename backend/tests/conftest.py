import pytest

from app import create_app
from app.config import TestConfig
from app.extensions import db


@pytest.fixture()
def app():
    app = create_app(TestConfig)
    with app.app_context():
        db.create_all()
        yield app
        db.session.remove()
        db.drop_all()


@pytest.fixture()
def client(app):
    return app.test_client()


def register(client, email="ana@empresa.com", company="Empresa A"):
    res = client.post(
        "/api/auth/register",
        json={"companyName": company, "name": "Ana", "email": email, "password": "senha-forte"},
    )
    assert res.status_code == 201, res.json
    return {"Authorization": f"Bearer {res.json['token']}"}


@pytest.fixture()
def auth(client):
    return register(client)


NPS_BODY = {
    "kind": "nps",
    "title": "Pesquisa NPS",
    "scaleIcon": "numbers",
    "questions": [
        {"type": "scale", "text": "Quanto você recomendaria?", "isPrimary": True},
        {"type": "boolean", "text": "Voltaria?"},
        {"type": "text", "text": "Comentário", "required": False},
    ],
}
