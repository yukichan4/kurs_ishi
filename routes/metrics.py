
from datetime import datetime
from flask import Blueprint, jsonify, request
from flask_jwt_extended import get_jwt_identity, jwt_required
from marshmallow import ValidationError

from schemas import LookupSchema, MetricSchema
from services import (
    delete_metric_by_date,
    get_metrics_with_stats,
    lookup_metrics_by_person,
    upsert_metric,
)

metrics_bp = Blueprint("metrics", __name__, url_prefix="/api/v1/metrics")
metric_schema = MetricSchema()
lookup_schema = LookupSchema()


def _parse_query_date(value):
    if not value:
        return None
    return datetime.strptime(value, "%Y-%m-%d").date()


@metrics_bp.route("/lookup", methods=["GET", "POST"])
def lookup_person_metrics():
    """Public endpoint: lookup weight/BMI logs by first_name, last_name, birth_year."""
    if request.method == "GET":
        payload = {
            "first_name": request.args.get("first_name", ""),
            "last_name": request.args.get("last_name", ""),
            "birth_year": request.args.get("birth_year"),
        }
        if not payload["first_name"] and not payload["last_name"] and payload["birth_year"] is None:
            payload = {}
    else:
        payload = request.get_json(silent=True) or {}

    try:
        data = lookup_schema.load(payload)
    except ValidationError as err:
        return jsonify({"error": "Validatsiya xatosi", "details": err.messages}), 400

    result = lookup_metrics_by_person(
        first_name=data["first_name"],
        last_name=data["last_name"],
        birth_year=data["birth_year"],
    )
    if not result:
        return jsonify({
            "error": "Berilgan ism, familiya va tug'ilgan yil bo'yicha foydalanuvchi topilmadi"
        }), 404

    return jsonify(result), 200


@metrics_bp.route("", methods=["GET"])
@jwt_required()
def list_metrics():
    user_id = int(get_jwt_identity())
    from_raw = request.args.get("from")
    to_raw = request.args.get("to")

    try:
        date_from = _parse_query_date(from_raw)
        date_to = _parse_query_date(to_raw)
    except ValueError:
        return jsonify({"error": "Sana filtri YYYY-MM-DD formatida bo'lishi kerak"}), 400

    result = get_metrics_with_stats(user_id, date_from=date_from, date_to=date_to)
    return jsonify(result), 200


@metrics_bp.route("", methods=["POST"])
@jwt_required()
def create_or_update_metric():
    user_id = int(get_jwt_identity())
    payload = request.get_json(silent=True) or {}
    if not payload.get("recorded_date"):
        payload.pop("recorded_date", None)

    try:
        data = metric_schema.load(payload)
    except ValidationError as err:
        return jsonify({"error": "Validatsiya xatosi", "details": err.messages}), 400

    log, created = upsert_metric(
        user_id=user_id,
        weight_kg=data["weight_kg"],
        height_cm=data["height_cm"],
        recorded_date=data["recorded_date"],
    )
    status_code = 201 if created else 200
    message = "Saqlandi" if created else "Yangilandi"
    return jsonify({"message": message, "log": log.to_dict()}), status_code


@metrics_bp.route("/<recorded_date>", methods=["DELETE"])
@jwt_required()
def remove_metric(recorded_date):
    user_id = int(get_jwt_identity())
    try:
        target_date = datetime.strptime(recorded_date, "%Y-%m-%d").date()
    except ValueError:
        return jsonify({"error": "Sana YYYY-MM-DD formatida bo'lishi kerak"}), 400

    deleted = delete_metric_by_date(user_id, target_date)
    if not deleted:
        return jsonify({"error": "Ko'rsatilgan sana bo'yicha yozuv topilmadi"}), 404

    return jsonify({"message": "Yozuv o'chirildi"}), 200

