"""Backend API tests for Loan Reminder app (auth, loans, repayments, sales, dashboard, isolation)."""
import os
import uuid
from datetime import date, timedelta

import pytest
import requests

BASE_URL = os.environ['EXPO_PUBLIC_BACKEND_URL'].rstrip('/') if os.environ.get('EXPO_PUBLIC_BACKEND_URL') else None
if not BASE_URL:
    # read from frontend/.env
    with open('/app/frontend/.env') as f:
        for line in f:
            if line.startswith('EXPO_PUBLIC_BACKEND_URL='):
                BASE_URL = line.split('=', 1)[1].strip().strip('"').rstrip('/')

API = f"{BASE_URL}/api"
TODAY = date.today()
DUE_SOON = (TODAY + timedelta(days=3)).isoformat()
START = TODAY.isoformat()


def _rand_email(prefix="TEST"):
    return f"{prefix}_{uuid.uuid4().hex[:8]}@test.com"


@pytest.fixture(scope="module")
def user_a():
    email = _rand_email("TESTA")
    r = requests.post(f"{API}/auth/register", json={
        "name": "TEST A", "shop_name": "Shop A", "phone": "999", "email": email, "password": "pass1234"
    })
    assert r.status_code == 201, r.text
    data = r.json()
    return {"email": email, "password": "pass1234", "token": data["access_token"], "id": data["user"]["id"]}


@pytest.fixture(scope="module")
def user_b():
    email = _rand_email("TESTB")
    r = requests.post(f"{API}/auth/register", json={
        "name": "TEST B", "email": email, "password": "pass1234"
    })
    assert r.status_code == 201, r.text
    data = r.json()
    return {"email": email, "password": "pass1234", "token": data["access_token"], "id": data["user"]["id"]}


def auth(tok):
    return {"Authorization": f"Bearer {tok}"}


# ---------------- Auth ----------------
class TestAuth:
    def test_duplicate_email_409(self, user_a):
        r = requests.post(f"{API}/auth/register", json={
            "name": "dup", "email": user_a["email"], "password": "pass1234"
        })
        assert r.status_code == 409

    def test_login_success(self, user_a):
        r = requests.post(f"{API}/auth/login", json={"email": user_a["email"], "password": user_a["password"]})
        assert r.status_code == 200
        assert "access_token" in r.json()

    def test_login_wrong_password_401(self, user_a):
        r = requests.post(f"{API}/auth/login", json={"email": user_a["email"], "password": "wrong"})
        assert r.status_code == 401

    def test_me_no_token_401(self):
        r = requests.get(f"{API}/auth/me")
        assert r.status_code == 401

    def test_me_valid(self, user_a):
        r = requests.get(f"{API}/auth/me", headers=auth(user_a["token"]))
        assert r.status_code == 200
        assert r.json()["email"] == user_a["email"]


# ---------------- Loans ----------------
class TestLoans:
    def test_create_loan_with_interest(self, user_a):
        r = requests.post(f"{API}/loans", headers=auth(user_a["token"]), json={
            "lender_name": "TEST Lender", "principal": 10000, "interest_rate": 10,
            "start_date": START, "due_date": DUE_SOON, "notes": "n1"
        })
        assert r.status_code == 201, r.text
        d = r.json()
        assert d["interest_amount"] == 1000
        assert d["total_payable"] == 11000
        assert d["balance"] == 11000
        assert d["status"] == "active"
        user_a["loan_id"] = d["id"]

    def test_due_before_start_400(self, user_a):
        r = requests.post(f"{API}/loans", headers=auth(user_a["token"]), json={
            "lender_name": "x", "principal": 100, "interest_rate": 0,
            "start_date": "2025-12-01", "due_date": "2025-11-01"
        })
        assert r.status_code == 400

    def test_list_loans(self, user_a):
        r = requests.get(f"{API}/loans", headers=auth(user_a["token"]))
        assert r.status_code == 200
        assert any(l["id"] == user_a["loan_id"] for l in r.json())

    def test_get_loan_detail(self, user_a):
        r = requests.get(f"{API}/loans/{user_a['loan_id']}", headers=auth(user_a["token"]))
        assert r.status_code == 200
        assert r.json()["loan"]["id"] == user_a["loan_id"]


# ---------------- Repayments ----------------
class TestRepayments:
    def test_partial_repayment(self, user_a):
        r = requests.post(f"{API}/loans/{user_a['loan_id']}/repayments", headers=auth(user_a["token"]), json={
            "amount": 4000, "date": START, "note": "partial"
        })
        assert r.status_code == 201, r.text
        d = r.json()
        assert d["loan"]["balance"] == 7000
        assert d["loan"]["status"] == "active"
        user_a["rep_id"] = d["repayments"][0]["id"]

    def test_overpayment_400(self, user_a):
        r = requests.post(f"{API}/loans/{user_a['loan_id']}/repayments", headers=auth(user_a["token"]), json={
            "amount": 999999, "date": START
        })
        assert r.status_code == 400

    def test_full_repayment_marks_paid(self, user_a):
        r = requests.post(f"{API}/loans/{user_a['loan_id']}/repayments", headers=auth(user_a["token"]), json={
            "amount": 7000, "date": START
        })
        assert r.status_code == 201
        d = r.json()
        assert d["loan"]["balance"] == 0
        assert d["loan"]["status"] == "paid"

    def test_repayment_on_paid_loan_400(self, user_a):
        r = requests.post(f"{API}/loans/{user_a['loan_id']}/repayments", headers=auth(user_a["token"]), json={
            "amount": 1, "date": START
        })
        assert r.status_code == 400

    def test_delete_repayment_restores_balance(self, user_a):
        r = requests.delete(f"{API}/repayments/{user_a['rep_id']}", headers=auth(user_a["token"]))
        assert r.status_code == 200
        # loan now should be active with balance 4000 (only 7000 paid remaining)
        d = r.json()
        assert d["loan"]["balance"] == 4000
        assert d["loan"]["status"] == "active"


# ---------------- Sales ----------------
class TestSales:
    def test_create_sale(self, user_a):
        r = requests.post(f"{API}/sales", headers=auth(user_a["token"]), json={
            "amount": 500, "date": START, "note": "TEST sale"
        })
        assert r.status_code == 201
        user_a["sale_id"] = r.json()["id"]

    def test_list_sales(self, user_a):
        r = requests.get(f"{API}/sales", headers=auth(user_a["token"]))
        assert r.status_code == 200
        assert any(s["id"] == user_a["sale_id"] for s in r.json())

    def test_delete_sale(self, user_a):
        r = requests.delete(f"{API}/sales/{user_a['sale_id']}", headers=auth(user_a["token"]))
        assert r.status_code == 200
        r2 = requests.delete(f"{API}/sales/{user_a['sale_id']}", headers=auth(user_a["token"]))
        assert r2.status_code == 404


# ---------------- Dashboard ----------------
class TestDashboard:
    def test_dashboard_reminders(self, user_a):
        # Create a new sale for today
        requests.post(f"{API}/sales", headers=auth(user_a["token"]), json={"amount": 300, "date": START})
        r = requests.get(f"{API}/dashboard", headers=auth(user_a["token"]), params={"today": START})
        assert r.status_code == 200
        d = r.json()
        assert d["today_sales"] >= 300
        # Loan is due_date within 7 days -> should be in reminders (active)
        assert d["active_loans"] >= 1
        assert any(l["id"] == user_a["loan_id"] for l in d["reminders"])


# ---------------- Data Isolation ----------------
class TestIsolation:
    def test_user_b_cannot_see_user_a_loan(self, user_a, user_b):
        r = requests.get(f"{API}/loans/{user_a['loan_id']}", headers=auth(user_b["token"]))
        assert r.status_code == 404

    def test_user_b_cannot_delete_user_a_loan(self, user_a, user_b):
        r = requests.delete(f"{API}/loans/{user_a['loan_id']}", headers=auth(user_b["token"]))
        assert r.status_code == 404

    def test_user_b_loan_list_empty(self, user_b):
        r = requests.get(f"{API}/loans", headers=auth(user_b["token"]))
        assert r.status_code == 200
        assert r.json() == []


# ---------------- Cleanup ----------------
def test_zz_cleanup(user_a, user_b):
    # delete loan (also deletes repayments)
    requests.delete(f"{API}/loans/{user_a['loan_id']}", headers=auth(user_a["token"]))
    # cleanup sales
    for s in requests.get(f"{API}/sales", headers=auth(user_a["token"])).json():
        requests.delete(f"{API}/sales/{s['id']}", headers=auth(user_a["token"]))
