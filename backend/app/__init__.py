from dotenv import load_dotenv

# Antes de importar a Config, que lê as variáveis de ambiente
load_dotenv()

from flask import Flask, jsonify  # noqa: E402
from flask_cors import CORS  # noqa: E402
from werkzeug.middleware.proxy_fix import ProxyFix  # noqa: E402

from .config import Config  # noqa: E402
from .errors import register_error_handlers
from .extensions import db, limiter, migrate


def create_app(config_class=Config) -> Flask:
    app = Flask(__name__)
    app.config.from_object(config_class)
    app.json.sort_keys = False

    proxies = app.config["TRUSTED_PROXIES"]
    if proxies:
        app.wsgi_app = ProxyFix(app.wsgi_app, x_for=proxies, x_proto=proxies)

    db.init_app(app)
    migrate.init_app(app, db)
    limiter.init_app(app)
    CORS(app, resources={r"/api/*": {"origins": app.config["FRONTEND_URL"]}})

    from . import models  # noqa: F401  (registra as tabelas)
    from .cli import register_cli
    from .routes import auth, company, public, reports, templates

    app.register_blueprint(auth.bp)
    app.register_blueprint(company.bp)
    app.register_blueprint(company.public_bp)
    app.register_blueprint(templates.bp)
    app.register_blueprint(reports.bp)
    app.register_blueprint(public.bp)
    register_error_handlers(app)
    register_cli(app)

    @app.get("/api/health")
    def health():
        return jsonify({"ok": True})

    return app
