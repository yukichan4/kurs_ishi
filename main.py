import os
from datetime import timedelta
from flask import Flask, jsonify, request
from flask_jwt_extended import JWTManager
from sqlalchemy import inspect, text

from models import db
from routes.auth import auth_bp
from routes.metrics import metrics_bp
from routes.web import web_bp

BASE_DIR = os.path.dirname(os.path.abspath(__file__))


def _ensure_user_profile_columns():
    """Add first_name, last_name, birth_year columns to existing SQLite users table if missing."""
    inspector = inspect(db.engine)
    if "users" not in inspector.get_table_names():
        return
    existing_cols = {col["name"] for col in inspector.get_columns("users")}
    alter_statements = []
    if "first_name" not in existing_cols:
        alter_statements.append("ALTER TABLE users ADD COLUMN first_name VARCHAR(100) NOT NULL DEFAULT ''")
    if "last_name" not in existing_cols:
        alter_statements.append("ALTER TABLE users ADD COLUMN last_name VARCHAR(100) NOT NULL DEFAULT ''")
    if "birth_year" not in existing_cols:
        alter_statements.append("ALTER TABLE users ADD COLUMN birth_year INTEGER")
    for stmt in alter_statements:
        db.session.execute(text(stmt))
    if alter_statements:
        db.session.commit()


def create_app(test_config=None):
    app = Flask(__name__)
    default_db_path = os.path.join(BASE_DIR, "database.db")

    app.config["SQLALCHEMY_DATABASE_URI"] = os.environ.get(
        "DATABASE_URL", f"sqlite:///{default_db_path}"
    )
    app.config["SQLALCHEMY_TRACK_MODIFICATIONS"] = False
    app.config["TEMPLATES_AUTO_RELOAD"] = True
    app.config["SEND_FILE_MAX_AGE_DEFAULT"] = 0
    app.config["JWT_SECRET_KEY"] = os.environ.get(
        "JWT_SECRET_KEY", "dev-secret-key-change-in-production"
    )
    app.config["JWT_ACCESS_TOKEN_EXPIRES"] = timedelta(days=1)

    if test_config:
        app.config.update(test_config)

    db.init_app(app)
    jwt = JWTManager(app)

    @jwt.unauthorized_loader
    def handle_missing_token(_err):
        return jsonify({"error": "Avtorizatsiya tokeni talab qilinadi"}), 401

    @jwt.invalid_token_loader
    def handle_invalid_token(_err):
        return jsonify({"error": "Token yaroqsiz"}), 401

    @jwt.expired_token_loader
    def handle_expired_token(_jwt_header, _jwt_payload):
        return jsonify({"error": "Sessiya muddati tugagan"}), 401

    app.register_blueprint(web_bp)
    app.register_blueprint(auth_bp)
    app.register_blueprint(metrics_bp)

    @app.before_request
    def handle_api_preflight():
        if request.method == "OPTIONS" and request.path.startswith("/api/"):
            return "", 204

    @app.after_request
    def add_headers(response):
        if request.path.startswith("/api/"):
            response.headers["Access-Control-Allow-Origin"] = "*"
            response.headers["Access-Control-Allow-Headers"] = "Content-Type, Authorization"
            response.headers["Access-Control-Allow-Methods"] = "GET, POST, PUT, DELETE, OPTIONS"
        else:
            response.headers["Cache-Control"] = "no-store, no-cache, must-revalidate, max-age=0"
        return response

    with app.app_context():
        db.create_all()
        _ensure_user_profile_columns()

    return app


app = create_app()

if __name__ == "__main__":
    app.run(debug=True)
