from flask import Blueprint, jsonify, request
from flask_jwt_extended import create_access_token
from marshmallow import ValidationError
from werkzeug.security import check_password_hash, generate_password_hash

from models import User, db
from schemas import LoginSchema, RegisterSchema

auth_bp = Blueprint("auth", __name__, url_prefix="/api/v1/auth")
login_schema = LoginSchema()
register_schema = RegisterSchema()


@auth_bp.route("/register", methods=["POST"])
def register():
    payload = request.get_json(silent=True) or {}
    try:
        data = register_schema.load(payload)
    except ValidationError as err:
        return jsonify({"error": "Validatsiya xatosi", "details": err.messages}), 400

    email = data["email"].strip().lower()
    if User.query.filter_by(email=email).first():
        return jsonify({"error": "Ushbu email allaqachon ro'yxatdan o'tgan"}), 400

    user = User(
        email=email,
        password_hash=generate_password_hash(data["password"]),
        first_name=data["first_name"].strip(),
        last_name=data["last_name"].strip(),
        birth_year=data["birth_year"],
    )
    db.session.add(user)
    db.session.commit()

    access_token = create_access_token(identity=str(user.id))
    return jsonify({
        "message": "Ro'yxatdan o'tish muvaffaqiyatli yakunlandi",
        "access_token": access_token,
        "user": user.to_dict(),
    }), 201


def _verify_or_backfill_profile(user, data):
    """Verify provided first_name/last_name/birth_year against user or backfill if empty."""
    updated = False
    for field in ("first_name", "last_name"):
        if field not in data:
            continue
        incoming = data[field].strip()
        existing = getattr(user, field)
        if existing:
            if existing.strip().lower() != incoming.lower():
                return False
        else:
            setattr(user, field, incoming)
            updated = True

    if "birth_year" in data:
        incoming_year = data["birth_year"]
        if user.birth_year is not None:
            if user.birth_year != incoming_year:
                return False
        else:
            user.birth_year = incoming_year
            updated = True

    if updated:
        db.session.commit()
    return True


@auth_bp.route("/login", methods=["POST"])
def login():
    payload = request.get_json(silent=True) or {}
    try:
        data = login_schema.load(payload)
    except ValidationError as err:
        return jsonify({"error": "Validatsiya xatosi", "details": err.messages}), 400

    email = data["email"].strip().lower()
    user = User.query.filter_by(email=email).first()
    if not user or not check_password_hash(user.password_hash, data["password"]):
        return jsonify({"error": "Email yoki parol noto'g'ri"}), 401

    if not _verify_or_backfill_profile(user, data):
        return jsonify({"error": "Ism, familiya yoki tug'ilgan yil noto'g'ri"}), 401

    access_token = create_access_token(identity=str(user.id))
    return jsonify({
        "message": "Tizimga muvaffaqiyatli kirildi",
        "access_token": access_token,
        "user": user.to_dict(),
    }), 200
