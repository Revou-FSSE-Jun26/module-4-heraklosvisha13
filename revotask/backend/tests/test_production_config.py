"""Deployment config: DATABASE_URL normalisation, CORS_ORIGINS parsing, CORS headers, Procfile."""
from pathlib import Path

from flask import Flask

from app import create_app, normalize_database_url, parse_origins


def test_postgres_scheme_is_normalised():
    assert normalize_database_url("postgres://u:p@h:5432/db") == "postgresql://u:p@h:5432/db"
    assert normalize_database_url("postgresql://u:p@h/db") == "postgresql://u:p@h/db"
    assert normalize_database_url("sqlite://") == "sqlite://"


def test_origins_are_split_and_trimmed():
    assert parse_origins(" http://localhost:3000 , https://app.vercel.app/ ,") == [
        "http://localhost:3000",
        "https://app.vercel.app",
    ]


def test_env_config_loads_cors_origins(monkeypatch):
    monkeypatch.setenv("DATABASE_URL", "postgres://u:p@localhost/db")
    monkeypatch.setenv("JWT_SECRET_KEY", "x" * 40)
    monkeypatch.setenv("CORS_ORIGINS", "http://a.test, https://b.test")
    monkeypatch.delenv("FRONTEND_URL", raising=False)
    from app import _load_config

    app = Flask(__name__)
    _load_config(app)
    assert app.config["SQLALCHEMY_DATABASE_URI"].startswith("postgresql://")
    assert app.config["CORS_ORIGINS"] == ["http://a.test", "https://b.test"]


def test_cors_defaults_to_localhost(monkeypatch):
    monkeypatch.setenv("DATABASE_URL", "sqlite://")
    monkeypatch.setenv("JWT_SECRET_KEY", "x" * 40)
    monkeypatch.delenv("CORS_ORIGINS", raising=False)
    monkeypatch.delenv("FRONTEND_URL", raising=False)
    from app import _load_config

    app = Flask(__name__)
    _load_config(app)
    assert app.config["CORS_ORIGINS"] == ["http://localhost:3000"]


def test_allowed_origin_gets_credentials_header_and_others_do_not(client):
    ok = client.get("/api/health", headers={"Origin": "http://localhost:3000"})
    assert ok.headers["Access-Control-Allow-Origin"] == "http://localhost:3000"
    assert ok.headers["Access-Control-Allow-Credentials"] == "true"
    bad = client.get("/api/health", headers={"Origin": "https://evil.test"})
    assert "Access-Control-Allow-Origin" not in bad.headers


def test_procfile_runs_migrations_then_gunicorn():
    procfile = (Path(__file__).resolve().parents[1] / "Procfile").read_text()
    assert procfile.startswith("web: ")
    assert "flask db upgrade && gunicorn run:app" in procfile
