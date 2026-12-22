"""Comandos de linha de comando: `flask --app wsgi seed-demo`."""

import random
from datetime import timedelta

import click
from werkzeug.security import generate_password_hash

from .extensions import db
from .metrics import classify
from .models import Answer, Company, Question, Response, Template, User, utcnow

DEMO_EMAIL = "demo@kliqsense.local"
DEMO_PASSWORD = "kliqsense123"

FIRST = ["Ana", "Bruno", "Carla", "Diego", "Elisa", "Fábio", "Gabi", "Heitor", "Isis", "João", "Lara", "Marcos", "Nina", "Otávio", "Paula", "Rafa"]
LAST = ["Souza", "Lima", "Alves", "Costa", "Rocha", "Martins", "Pereira", "Gomes"]
COMMENTS_GOOD = ["Atendimento excelente, super rápido!", "Equipe muito atenciosa.", "Resolveram tudo de primeira.", "Recomendo de olhos fechados."]
COMMENTS_MID = ["Foi ok, mas demorou um pouco.", "Bom, mas o preço podia ser melhor.", "Atendimento cordial, faltou agilidade."]
COMMENTS_BAD = ["Esperei muito para ser atendido.", "Não resolveram meu problema.", "Ninguém respondeu meu e-mail."]


def _person():
    first, last = random.choice(FIRST), random.choice(LAST)
    return f"{first} {last}", f"{first.lower()}.{last.lower()}{random.randint(1, 99)}@exemplo.com".replace("á", "a").replace("í", "i")


def _comment(category: str) -> str:
    return random.choice({"positive": COMMENTS_GOOD, "neutral": COMMENTS_MID, "negative": COMMENTS_BAD}[category])


def register_cli(app):
    @app.cli.command("seed-demo")
    def seed_demo():
        """Cria a empresa de demonstração com dois modelos e respostas dos últimos 120 dias."""
        if db.session.scalar(db.select(User).filter_by(email=DEMO_EMAIL)):
            click.echo("A conta de demonstração já existe.")
            return
        random.seed(42)
        company = Company(name="Café Aurora")
        user = User(company=company, name="Admin Demo", email=DEMO_EMAIL, password_hash=generate_password_hash(DEMO_PASSWORD))

        nps = Template(company=company, kind="nps", title="Experiência na loja", description="Leva menos de 1 minuto.", thank_you="Obrigado! Sua opinião faz a gente melhorar.", scale_icon="numbers")
        nps.questions = [
            Question(position=0, type="scale", text="De 0 a 10, quanto você recomendaria o Café Aurora a um amigo?", is_primary=True),
            Question(position=1, type="boolean", text="Você voltaria a nos visitar?"),
            Question(position=2, type="text", text="O que podemos melhorar?", required=False),
        ]
        csat = Template(company=company, kind="csat", title="Atendimento do delivery", description="Conte como foi seu pedido.", thank_you="Valeu pelo retorno!", scale_icon="stars")
        csat.questions = [
            Question(position=0, type="scale", text="Quão satisfeito você ficou com o atendimento?", is_primary=True),
            Question(position=1, type="scale", text="Como você avalia o tempo de entrega?"),
            Question(position=2, type="boolean", text="O pedido chegou completo?"),
            Question(position=3, type="text", text="Quer deixar um comentário?", required=False),
        ]
        db.session.add_all([company, user, nps, csat])
        db.session.flush()

        now = utcnow()
        for template, n in ((nps, 260), (csat, 180)):
            for _ in range(n):
                days_ago = random.random() ** 1.3 * 120
                created = now - timedelta(days=days_ago, minutes=random.randint(0, 600))
                trend = (120 - days_ago) / 120  # as notas melhoram com o tempo
                name, email = _person()
                r = Response(template=template, respondent_name=name, respondent_email=email, created_at=created,
                             source=random.choices(["link", "qr", "whatsapp", "email"], [3, 2, 4, 2])[0])
                for q in template.questions:
                    a = Answer(question=q)
                    if q.type == "scale":
                        if q.is_primary and template.kind == "nps":
                            v = round(random.gauss(6.6 + 2.2 * trend, 2.2))
                            v = max(0, min(10, v))
                        else:
                            v = max(1, min(5, round(random.gauss(3.2 + 1.1 * trend, 1.0))))
                        a.value_int = v
                        if q.is_primary:
                            r.score = v
                    elif q.type == "boolean":
                        a.value_bool = random.random() < 0.6 + 0.3 * trend
                    else:
                        if random.random() < 0.45:
                            continue
                        a.value_text = _comment(classify(template.kind, r.score))
                    r.answers.append(a)
                db.session.add(r)
        db.session.commit()
        click.echo(f"Conta de demonstração criada: {DEMO_EMAIL} / {DEMO_PASSWORD}")
