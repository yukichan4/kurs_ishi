from datetime import date
from marshmallow import Schema, ValidationError, fields, validate, validates


class LoginSchema(Schema):
    email = fields.Email(
        required=True,
        error_messages={"required": "Email kiritilishi shart", "invalid": "Email formati noto'g'ri"},
    )
    password = fields.Str(
        required=True,
        validate=validate.Length(min=6, error="Parol kamida 6 ta belgidan iborat bo'lishi kerak"),
        error_messages={"required": "Parol kiritilishi shart"},
    )
    first_name = fields.Str(
        required=False,
        validate=validate.Length(min=1, max=100, error="Ism bo'sh bo'lmasligi kerak"),
    )
    last_name = fields.Str(
        required=False,
        validate=validate.Length(min=1, max=100, error="Familiya bo'sh bo'lmasligi kerak"),
    )
    birth_year = fields.Int(
        required=False,
        validate=validate.Range(
            min=1900,
            max=date.today().year,
            error=f"Tug'ilgan yil 1900 dan {date.today().year} gacha bo'lishi kerak",
        ),
        error_messages={"invalid": "Tug'ilgan yil butun son bo'lishi kerak"},
    )


class RegisterSchema(LoginSchema):
    first_name = fields.Str(
        required=True,
        validate=validate.Length(min=1, max=100, error="Ism bo'sh bo'lmasligi kerak"),
        error_messages={"required": "Ism kiritilishi shart"},
    )
    last_name = fields.Str(
        required=True,
        validate=validate.Length(min=1, max=100, error="Familiya bo'sh bo'lmasligi kerak"),
        error_messages={"required": "Familiya kiritilishi shart"},
    )
    birth_year = fields.Int(
        required=True,
        validate=validate.Range(
            min=1900,
            max=date.today().year,
            error=f"Tug'ilgan yil 1900 dan {date.today().year} gacha bo'lishi kerak",
        ),
        error_messages={
            "required": "Tug'ilgan yil kiritilishi shart",
            "invalid": "Tug'ilgan yil butun son bo'lishi kerak",
        },
    )


class LookupSchema(Schema):
    first_name = fields.Str(
        required=True,
        validate=validate.Length(min=1, max=100, error="Ism bo'sh bo'lmasligi kerak"),
        error_messages={"required": "Ism kiritilishi shart"},
    )
    last_name = fields.Str(
        required=True,
        validate=validate.Length(min=1, max=100, error="Familiya bo'sh bo'lmasligi kerak"),
        error_messages={"required": "Familiya kiritilishi shart"},
    )
    birth_year = fields.Int(
        required=True,
        validate=validate.Range(
            min=1900,
            max=date.today().year,
            error=f"Tug'ilgan yil 1900 dan {date.today().year} gacha bo'lishi kerak",
        ),
        error_messages={
            "required": "Tug'ilgan yil kiritilishi shart",
            "invalid": "Tug'ilgan yil butun son bo'lishi kerak",
        },
    )


class MetricSchema(Schema):
    weight_kg = fields.Float(
        required=True,
        validate=validate.Range(min=20, max=400, error="Vazn 20 dan 400 kg gacha bo'lishi kerak"),
        error_messages={"required": "Vazn kiritilishi shart", "invalid": "Vazn son bo'lishi kerak"},
    )
    height_cm = fields.Float(
        required=True,
        validate=validate.Range(min=50, max=270, error="Bo'y 50 dan 270 sm gacha bo'lishi kerak"),
        error_messages={"required": "Bo'y kiritilishi shart", "invalid": "Bo'y son bo'lishi kerak"},
    )
    recorded_date = fields.Date(
        load_default=date.today,
        error_messages={"invalid": "Sana YYYY-MM-DD formatida bo'lishi kerak"},
    )

    @validates("recorded_date")
    def validate_not_future(self, value, **kwargs):
        if value > date.today():
            raise ValidationError("Kelajakdagi sana kiritish mumkin emas")
