from sqlalchemy import func

from models import PhysicalLog, User, db


def calculate_bmi(weight_kg: float, height_cm: float) -> float:
    """Calculate Body Mass Index (BMI) rounded to 2 decimal places."""
    height_m = height_cm / 100.0
    return round(weight_kg / (height_m ** 2), 2)


def upsert_metric(user_id: int, weight_kg: float, height_cm: float, recorded_date):
    """Create or update a daily physical log for (user_id, recorded_date)."""
    bmi = calculate_bmi(weight_kg, height_cm)
    existing = PhysicalLog.query.filter_by(
        user_id=user_id, recorded_date=recorded_date
    ).first()

    if existing:
        existing.weight_kg = weight_kg
        existing.height_cm = height_cm
        existing.bmi = bmi
        db.session.commit()
        return existing, False

    new_log = PhysicalLog(
        user_id=user_id,
        weight_kg=weight_kg,
        height_cm=height_cm,
        bmi=bmi,
        recorded_date=recorded_date,
    )
    db.session.add(new_log)
    db.session.commit()
    return new_log, True


def get_metrics_with_stats(user_id: int, date_from=None, date_to=None):
    """Fetch user logs ordered by recorded_date ASC and compute weight difference."""
    query = PhysicalLog.query.filter_by(user_id=user_id)
    if date_from is not None:
        query = query.filter(PhysicalLog.recorded_date >= date_from)
    if date_to is not None:
        query = query.filter(PhysicalLog.recorded_date <= date_to)

    logs = query.order_by(PhysicalLog.recorded_date.asc()).all()
    log_dicts = [log.to_dict() for log in logs]

    weight_diff = None
    if len(logs) >= 2:
        weight_diff = round(logs[-1].weight_kg - logs[-2].weight_kg, 2)

    return {
        "logs": log_dicts,
        "summary": {
            "count": len(log_dicts),
            "latest": log_dicts[-1] if log_dicts else None,
            "weight_diff": weight_diff,
        },
    }


def lookup_metrics_by_person(first_name: str, last_name: str, birth_year: int):
    """Find user by case-insensitive first/last name and birth_year, and return their metrics."""
    user = User.query.filter(
        func.trim(func.lower(User.first_name)) == first_name.strip().lower(),
        func.trim(func.lower(User.last_name)) == last_name.strip().lower(),
        User.birth_year == birth_year,
    ).first()

    if not user:
        return None

    stats = get_metrics_with_stats(user.id)
    return {
        "person": user.to_public_dict(),
        "logs": stats["logs"],
        "summary": stats["summary"],
    }


def delete_metric_by_date(user_id: int, recorded_date) -> bool:
    """Delete a user's log for a specific date. Return True if deleted."""
    log = PhysicalLog.query.filter_by(
        user_id=user_id, recorded_date=recorded_date
    ).first()
    if not log:
        return False
    db.session.delete(log)
    db.session.commit()
    return True
