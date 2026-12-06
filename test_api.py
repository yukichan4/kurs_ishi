import os
import tempfile
import unittest
from datetime import date, timedelta

from main import create_app
from models import db


class HealthTrackApiTestCase(unittest.TestCase):
    def setUp(self):
        self.db_fd, self.db_path = tempfile.mkstemp(suffix=".db")
        self.app = create_app(
            {
                "TESTING": True,
                "SQLALCHEMY_DATABASE_URI": f"sqlite:///{self.db_path}",
                "JWT_SECRET_KEY": "test-secret-key",
            }
        )
        self.client = self.app.test_client()

    def tearDown(self):
        with self.app.app_context():
            db.session.remove()
            db.engine.dispose()
        os.close(self.db_fd)
        if os.path.exists(self.db_path):
            os.remove(self.db_path)

    def _register_and_get_headers(
        self,
        email="user@example.com",
        password="password123",
        first_name="Ali",
        last_name="Valiyev",
        birth_year=2000,
    ):
        res = self.client.post(
            "/api/v1/auth/register",
            json={
                "email": email,
                "password": password,
                "first_name": first_name,
                "last_name": last_name,
                "birth_year": birth_year,
            },
        )
        self.assertEqual(res.status_code, 201)
        token = res.get_json()["access_token"]
        return {"Authorization": f"Bearer {token}"}

    def test_web_pages_load(self):
        self.assertEqual(self.client.get("/").status_code, 200)
        self.assertEqual(self.client.get("/dashboard").status_code, 200)

    def test_auth_flow_and_unauthorized_access(self):
        res = self.client.get("/api/v1/metrics")
        self.assertEqual(res.status_code, 401)

        self._register_and_get_headers("ali@example.com", "secret123", "Ali", "Valiyev", 2001)

        dup = self.client.post(
            "/api/v1/auth/register",
            json={
                "email": "ali@example.com",
                "password": "secret123",
                "first_name": "Ali",
                "last_name": "Valiyev",
                "birth_year": 2001,
            },
        )
        self.assertEqual(dup.status_code, 400)

        bad_login = self.client.post(
            "/api/v1/auth/login",
            json={"email": "ali@example.com", "password": "wrongpassword"},
        )
        self.assertEqual(bad_login.status_code, 401)

        ok_login = self.client.post(
            "/api/v1/auth/login",
            json={
                "email": "ali@example.com",
                "password": "secret123",
                "first_name": "ali",
                "last_name": "VALIYEV",
                "birth_year": 2001,
            },
        )
        self.assertEqual(ok_login.status_code, 200)
        user_data = ok_login.get_json()["user"]
        self.assertEqual(user_data["first_name"], "Ali")
        self.assertEqual(user_data["last_name"], "Valiyev")
        self.assertEqual(user_data["birth_year"], 2001)

        mismatch_login = self.client.post(
            "/api/v1/auth/login",
            json={
                "email": "ali@example.com",
                "password": "secret123",
                "first_name": "Boshqa",
                "last_name": "Valiyev",
                "birth_year": 2001,
            },
        )
        self.assertEqual(mismatch_login.status_code, 401)

    def test_metrics_upsert_filter_and_delete(self):
        headers = self._register_and_get_headers()
        today = date.today()
        yesterday = today - timedelta(days=1)

        res1 = self.client.post(
            "/api/v1/metrics",
            headers=headers,
            json={"weight_kg": 72.0, "height_cm": 180.0, "recorded_date": yesterday.isoformat()},
        )
        self.assertEqual(res1.status_code, 201)
        self.assertEqual(res1.get_json()["log"]["bmi"], 22.22)

        res2 = self.client.post(
            "/api/v1/metrics",
            headers=headers,
            json={"weight_kg": 71.0, "height_cm": 180.0, "recorded_date": today.isoformat()},
        )
        self.assertEqual(res2.status_code, 201)

        res_upsert = self.client.post(
            "/api/v1/metrics",
            headers=headers,
            json={"weight_kg": 70.5, "height_cm": 180.0, "recorded_date": today.isoformat()},
        )
        self.assertEqual(res_upsert.status_code, 200)
        self.assertEqual(res_upsert.get_json()["message"], "Yangilandi")

        res_get = self.client.get(
            f"/api/v1/metrics?from={yesterday.isoformat()}&to={today.isoformat()}",
            headers=headers,
        )
        self.assertEqual(res_get.status_code, 200)
        data = res_get.get_json()
        self.assertEqual(len(data["logs"]), 2)
        self.assertEqual(data["summary"]["weight_diff"], -1.5)

        res_del = self.client.delete(
            f"/api/v1/metrics/{yesterday.isoformat()}",
            headers=headers,
        )
        self.assertEqual(res_del.status_code, 200)

        res_del_missing = self.client.delete(
            f"/api/v1/metrics/{yesterday.isoformat()}",
            headers=headers,
        )
        self.assertEqual(res_del_missing.status_code, 404)

    def test_public_lookup_by_person(self):
        headers = self._register_and_get_headers(
            email="aziz@example.com",
            password="password123",
            first_name="Aziz",
            last_name="Karimov",
            birth_year=1998,
        )
        self.client.post(
            "/api/v1/metrics",
            headers=headers,
            json={"weight_kg": 78.0, "height_cm": 178.0},
        )

        # Case-insensitive lookup without JWT token
        res = self.client.post(
            "/api/v1/metrics/lookup",
            json={"first_name": "aziz", "last_name": "KARIMOV", "birth_year": 1998},
        )
        self.assertEqual(res.status_code, 200)
        body = res.get_json()
        self.assertEqual(body["person"]["first_name"], "Aziz")
        self.assertEqual(body["person"]["birth_year"], 1998)
        self.assertNotIn("email", body["person"])
        self.assertEqual(len(body["logs"]), 1)
        self.assertEqual(body["logs"][0]["weight_kg"], 78.0)

        # Non-existent person -> 404
        res_missing = self.client.post(
            "/api/v1/metrics/lookup",
            json={"first_name": "Noone", "last_name": "Unknown", "birth_year": 1995},
        )
        self.assertEqual(res_missing.status_code, 404)

        # Invalid payload -> 400
        res_bad = self.client.post(
            "/api/v1/metrics/lookup",
            json={"first_name": "Aziz"},
        )
        self.assertEqual(res_bad.status_code, 400)

        # GET lookup support
        res_get = self.client.get(
            "/api/v1/metrics/lookup?first_name=aziz&last_name=karimov&birth_year=1998"
        )
        self.assertEqual(res_get.status_code, 200)
        self.assertEqual(res_get.get_json()["person"]["first_name"], "Aziz")

    def test_metrics_validation_errors(self):
        headers = self._register_and_get_headers()
        tomorrow = (date.today() + timedelta(days=1)).isoformat()

        self.assertEqual(
            self.client.post(
                "/api/v1/metrics",
                headers=headers,
                json={"weight_kg": 10, "height_cm": 170},
            ).status_code,
            400,
        )
        self.assertEqual(
            self.client.post(
                "/api/v1/metrics",
                headers=headers,
                json={"weight_kg": 70, "height_cm": 300},
            ).status_code,
            400,
        )
        self.assertEqual(
            self.client.post(
                "/api/v1/metrics",
                headers=headers,
                json={"weight_kg": 70, "height_cm": 170, "recorded_date": tomorrow},
            ).status_code,
            400,
        )


if __name__ == "__main__":
    unittest.main()
