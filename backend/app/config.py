import os


class Config:
    SQLALCHEMY_DATABASE_URI = os.getenv("DATABASE_URL", "postgresql+psycopg://localhost:5432/kliq_sense")
    SQLALCHEMY_TRACK_MODIFICATIONS = False
    JWT_SECRET = os.getenv("JWT_SECRET", "dev-secret-troque")
    JWT_TTL_HOURS = int(os.getenv("JWT_TTL_HOURS", "168"))
    FRONTEND_URL = os.getenv("FRONTEND_URL", "http://localhost:4200")
    JSON_SORT_KEYS = False
    # Limite do corpo das requisições (a logo aceita até 2 MB; a folga cobre o envelope multipart)
    MAX_CONTENT_LENGTH = 3 * 1024 * 1024


class TestConfig(Config):
    TESTING = True
    SQLALCHEMY_DATABASE_URI = "sqlite:///:memory:"
    JWT_SECRET = "test-secret"
