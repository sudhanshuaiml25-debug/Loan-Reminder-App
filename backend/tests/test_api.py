"""Backend API tests for Loan Reminder app (auth, loans, repayments, sales, dashboard, reports, isolation)."""
import uuid
from datetime import date, timedelta

import pytest

from conftest import http

API = "/api"
TODAY = date.today()
DUE_SOON = (TODAY + timedelta(days=3)).isoformat()
START = TODAY.isoformat()


def _rand_email(prefix="TEST"):
    return f"{prefix}_{uuid.uuid4().hex[:8]}@test.com"


@pytest.fixture(scope="module")
def user_a():
    email = _rand_email("TESTA")
    r = http.post(f"{API}/auth/register", json={
        "name": "TEST A", "shop_name": "Shop A", "phone": "999", "email": email, "password": "pass1234"
    })
    assert r.status_code == 201, r.text
    data = r.json()
    return {"email": email, "password": "pass1234", "token": data["access_token"], "id": data["user"]["id"]}


@pytest.fixture(scope="module")
def user_b():
    email = _rand_email("TESTB")
    r = http.post(f"{API}/auth/register", json={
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
        r = http.post(f"{API}/auth/register", json={
            "name": "dup", "email": user_a["email"], "password": "pass1234"
        })
        assert r.status_code == 409

    def test_login_success(self, user_a):
        r = http.post(f"{API}/auth/login", json={"email": user_a["email"], "password": user_a["password"]})
        assert r.status_code == 200
        assert "access_token" in r.json()

    def test_login_wrong_password_401(self, user_a):
        r = http.post(f"{API}/auth/login", json={"email": user_a["email"], "password": "wrong"})
        assert r.status_code == 401

    def test_me_no_token_401(self):
        r = http.get(f"{API}/auth/me")
        assert r.status_code == 401

    def test_me_valid(self, user_a):
        r = http.get(f"{API}/auth/me", headers=auth(user_a["token"]))
        assert r.status_code == 200
        assert r.json()["email"] == user_a["email"].lower()  # server normalises emails


# ---------------- Loans ----------------
class TestLoans:
    def test_create_loan_with_interest(self, user_a):
        r = http.post(f"{API}/loans", headers=auth(user_a["token"]), json={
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
        r = http.post(f"{API}/loans", headers=auth(user_a["token"]), json={
            "lender_name": "x", "principal": 100, "interest_rate": 0,
            "start_date": "2025-12-01", "due_date": "2025-11-01"
        })
        assert r.status_code == 400

    def test_list_loans(self, user_a):
        r = http.get(f"{API}/loans", headers=auth(user_a["token"]))
        assert r.status_code == 200
        assert any(l["id"] == user_a["loan_id"] for l in r.json())

    def test_get_loan_detail(self, user_a):
        r = http.get(f"{API}/loans/{user_a['loan_id']}", headers=auth(user_a["token"]))
        assert r.status_code == 200
        assert r.json()["loan"]["id"] == user_a["loan_id"]


# ---------------- Repayments ----------------
class TestRepayments:
    def test_partial_repayment(self, user_a):
        r = http.post(f"{API}/loans/{user_a['loan_id']}/repayments", headers=auth(user_a["token"]), json={
            "amount": 4000, "date": START, "note": "partial"
        })
        assert r.status_code == 201, r.text
        d = r.json()
        assert d["loan"]["balance"] == 7000
        assert d["loan"]["status"] == "active"
        user_a["rep_id"] = d["repayments"][0]["id"]

    def test_overpayment_400(self, user_a):
        r = http.post(f"{API}/loans/{user_a['loan_id']}/repayments", headers=auth(user_a["token"]), json={
            "amount": 999999, "date": START
        })
        assert r.status_code == 400

    def test_full_repayment_marks_paid(self, user_a):
        r = http.post(f"{API}/loans/{user_a['loan_id']}/repayments", headers=auth(user_a["token"]), json={
            "amount": 7000, "date": START
        })
        assert r.status_code == 201
        d = r.json()
        assert d["loan"]["balance"] == 0
        assert d["loan"]["status"] == "paid"

    def test_repayment_on_paid_loan_400(self, user_a):
        r = http.post(f"{API}/loans/{user_a['loan_id']}/repayments", headers=auth(user_a["token"]), json={
            "amount": 1, "date": START
        })
        assert r.status_code == 400

    def test_delete_repayment_restores_balance(self, user_a):
        r = http.delete(f"{API}/repayments/{user_a['rep_id']}", headers=auth(user_a["token"]))
        assert r.status_code == 200
        # loan now should be active with balance 4000 (only 7000 paid remaining)
        d = r.json()
        assert d["loan"]["balance"] == 4000
        assert d["loan"]["status"] == "active"


# ---------------- Sales ----------------
class TestSales:
    def test_create_sale(self, user_a):
        r = http.post(f"{API}/sales", headers=auth(user_a["token"]), json={
            "amount": 500, "date": START, "note": "TEST sale"
        })
        assert r.status_code == 201
        user_a["sale_id"] = r.json()["id"]

    def test_list_sales(self, user_a):
        r = http.get(f"{API}/sales", headers=auth(user_a["token"]))
        assert r.status_code == 200
        assert any(s["id"] == user_a["sale_id"] for s in r.json())

    def test_delete_sale(self, user_a):
        r = http.delete(f"{API}/sales/{user_a['sale_id']}", headers=auth(user_a["token"]))
        assert r.status_code == 200
        r2 = http.delete(f"{API}/sales/{user_a['sale_id']}", headers=auth(user_a["token"]))
        assert r2.status_code == 404


# ---------------- Dashboard ----------------
class TestDashboard:
    def test_dashboard_reminders(self, user_a):
        # Create a new sale for today
        http.post(f"{API}/sales", headers=auth(user_a["token"]), json={"amount": 300, "date": START})
        r = http.get(f"{API}/dashboard", headers=auth(user_a["token"]), params={"today": START})
        assert r.status_code == 200
        d = r.json()
        assert d["today_sales"] >= 300
        # Loan is due_date within 7 days -> should be in reminders (active)
        assert d["active_loans"] >= 1
        assert any(l["id"] == user_a["loan_id"] for l in d["reminders"])


# ---------------- Data Isolation ----------------
class TestIsolation:
    def test_user_b_cannot_see_user_a_loan(self, user_a, user_b):
        r = http.get(f"{API}/loans/{user_a['loan_id']}", headers=auth(user_b["token"]))
        assert r.status_code == 404

    def test_user_b_cannot_delete_user_a_loan(self, user_a, user_b):
        r = http.delete(f"{API}/loans/{user_a['loan_id']}", headers=auth(user_b["token"]))
        assert r.status_code == 404

    def test_user_b_loan_list_empty(self, user_b):
        r = http.get(f"{API}/loans", headers=auth(user_b["token"]))
        assert r.status_code == 200
        assert r.json() == []


# ---------------- Cleanup ----------------
def test_zz_cleanup(user_a, user_b):
    # delete loan (also deletes repayments)
    http.delete(f"{API}/loans/{user_a['loan_id']}", headers=auth(user_a["token"]))
    # cleanup sales
    for s in http.get(f"{API}/sales", headers=auth(user_a["token"])).json():
        http.delete(f"{API}/sales/{s['id']}", headers=auth(user_a["token"]))


# ---------------- Loan status filter ----------------
class TestLoanFilter:
    def test_filter_by_status(self, user_b):
        h = auth(user_b["token"])
        paid = http.post(f"{API}/loans", headers=h, json={
            "lender_name": "Paid Lender", "principal": 100, "start_date": START, "due_date": DUE_SOON}).json()
        http.post(f"{API}/loans", headers=h, json={
            "lender_name": "Open Lender", "principal": 200, "start_date": START, "due_date": DUE_SOON})
        http.post(f"{API}/loans/{paid['id']}/repayments", headers=h, json={"amount": 100, "date": START})

        active = http.get(f"{API}/loans", headers=h, params={"status": "active"}).json()
        done = http.get(f"{API}/loans", headers=h, params={"status": "paid"}).json()
        assert [l["lender_name"] for l in active] == ["Open Lender"]
        assert [l["lender_name"] for l in done] == ["Paid Lender"]
        assert len(http.get(f"{API}/loans", headers=h).json()) == 2

    def test_invalid_status_422(self, user_b):
        r = http.get(f"{API}/loans", headers=auth(user_b["token"]), params={"status": "nope"})
        assert r.status_code == 422


# ---------------- Dashboard extras ----------------
class TestDashboardExtras:
    def test_overdue_amount_and_progress(self, user_b):
        h = auth(user_b["token"])
        d = http.get(f"{API}/dashboard", headers=h, params={"today": (TODAY + timedelta(days=30)).isoformat()}).json()
        # "Open Lender" (200, nothing paid) is overdue 30 days from now; the other loan is fully paid
        assert d["overdue_count"] == 1
        assert d["overdue_amount"] == 200
        assert d["repayment_progress"] == pytest.approx(100 / 300 * 100, abs=0.01)

    def test_bad_today_param_400(self, user_b):
        r = http.get(f"{API}/dashboard", headers=auth(user_b["token"]), params={"today": "not-a-date"})
        assert r.status_code == 400


# ---------------- Monthly report ----------------
class TestMonthlyReport:
    def test_zero_filled_months_and_totals(self, user_b):
        h = auth(user_b["token"])
        http.post(f"{API}/sales", headers=h, json={"amount": 250, "date": START})
        r = http.get(f"{API}/reports/monthly", headers=h, params={"months": 3, "today": START})
        assert r.status_code == 200
        rows = r.json()
        assert len(rows) == 3
        assert rows[-1]["month"] == START[:7]
        assert rows[0]["sales"] == 0 and rows[0]["repayments"] == 0  # older months are zero-filled
        assert rows[-1]["sales"] == 250
        assert rows[-1]["repayments"] == 100
        assert rows[-1]["new_borrowed"] == 300

    def test_year_boundary(self, user_b):
        r = http.get(f"{API}/reports/monthly", headers=auth(user_b["token"]), params={"months": 3, "today": "2026-01-15"})
        assert [row["month"] for row in r.json()] == ["2025-11", "2025-12", "2026-01"]

    def test_requires_auth_and_valid_months(self, user_b):
        assert http.get(f"{API}/reports/monthly").status_code == 401
        assert http.get(f"{API}/reports/monthly", headers=auth(user_b["token"]), params={"months": 99}).status_code == 422


# ---------------- Response headers ----------------
def test_process_time_header():
    assert "x-process-time" in http.get("/health").headers
