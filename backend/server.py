"""Loan Reminder API.

FastAPI + MongoDB (Motor) backend for small vendors to track loans,
repayments, daily sales and upcoming due dates.
"""
import asyncio
import logging
import os
import time
import uuid
from contextlib import asynccontextmanager, suppress
from datetime import datetime, timedelta, timezone, date
from pathlib import Path
from typing import List, Literal, Optional

import bcrypt
import jwt
from dotenv import load_dotenv
from fastapi import APIRouter, Depends, FastAPI, HTTPException, Query
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from motor.motor_asyncio import AsyncIOMotorClient
from pydantic import BaseModel, Field, field_validator
from pymongo import ASCENDING, DESCENDING, IndexModel
from starlette.middleware.cors import CORSMiddleware
from starlette.middleware.gzip import GZipMiddleware

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]
JWT_SECRET = os.environ['JWT_SECRET']
JWT_EXPIRE_DAYS = int(os.environ.get('JWT_EXPIRE_DAYS', '30'))
# Comma-separated list of allowed origins. Defaults to "*" for local development.
CORS_ORIGINS = [o.strip() for o in os.environ.get('CORS_ORIGINS', '*').split(',') if o.strip()]

logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(name)s - %(levelname)s - %(message)s')
logger = logging.getLogger("loan_reminder")

INDEXES: dict[str, list[IndexModel]] = {
    "users": [
        IndexModel([("id", ASCENDING)], name="id", unique=True),
        IndexModel([("email", ASCENDING)], name="email", unique=True),
    ],
    "loans": [
        IndexModel([("id", ASCENDING)], name="id", unique=True),
        IndexModel([("user_id", ASCENDING), ("due_date", ASCENDING)], name="user_due"),
    ],
    "repayments": [
        IndexModel([("id", ASCENDING)], name="id", unique=True),
        IndexModel([("loan_id", ASCENDING), ("date", DESCENDING)], name="loan_date"),
    ],
    "sales": [
        IndexModel([("id", ASCENDING)], name="id", unique=True),
        IndexModel([("user_id", ASCENDING), ("date", DESCENDING)], name="user_date"),
    ],
}


async def ensure_indexes() -> None:
    for collection, models in INDEXES.items():
        for model in models:
            try:
                await db[collection].create_indexes([model])
            except Exception as exc:
                logger.error("ensure_indexes(%s.%s): %s", collection, model.document["name"], exc)


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Build indexes in the background so startup is never blocked by the database.
    app.state.index_task = asyncio.create_task(ensure_indexes())
    yield
    app.state.index_task.cancel()
    with suppress(asyncio.CancelledError):
        await app.state.index_task
    client.close()


app = FastAPI(
    title="Loan Reminder API",
    description="Track loans, repayments, daily sales and due-date reminders for small vendors.",
    version="1.1.0",
    lifespan=lifespan,
)


@app.get("/health", include_in_schema=False)
@app.head("/health", include_in_schema=False)
async def health():
    return {"status": "ok"}


api_router = APIRouter(prefix="/api")
bearer = HTTPBearer(auto_error=False)


def now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def new_id() -> str:
    return str(uuid.uuid4())


def money(v: float) -> float:
    return round(float(v), 2)


def validate_date(v: str) -> str:
    try:
        date.fromisoformat(v)
    except ValueError:
        raise ValueError("Date must be in YYYY-MM-DD format")
    return v


# ---------------- Models ----------------
class RegisterIn(BaseModel):
    name: str = Field(min_length=1, max_length=80)
    shop_name: str = Field(default="", max_length=100)
    phone: str = Field(default="", max_length=20)
    email: str = Field(min_length=3, max_length=254)
    password: str = Field(min_length=6, max_length=128)


class LoginIn(BaseModel):
    email: str
    password: str


class User(BaseModel):
    id: str
    name: str
    shop_name: str = ""
    phone: str = ""
    email: str
    created_at: str


class AuthOut(BaseModel):
    access_token: str
    user: User


class LoanIn(BaseModel):
    lender_name: str = Field(min_length=1, max_length=100)
    principal: float = Field(gt=0)
    interest_rate: float = Field(default=0, ge=0, le=100)
    start_date: str
    due_date: str
    notes: str = Field(default="", max_length=500)

    _v_start = field_validator("start_date")(validate_date)
    _v_due = field_validator("due_date")(validate_date)


class Loan(BaseModel):
    id: str
    user_id: str
    lender_name: str
    principal: float
    interest_rate: float
    interest_amount: float
    total_payable: float
    amount_paid: float
    balance: float
    start_date: str
    due_date: str
    notes: str = ""
    status: str  # active | paid
    created_at: str


class RepaymentIn(BaseModel):
    amount: float = Field(gt=0)
    date: str
    note: str = Field(default="", max_length=200)

    _v_date = field_validator("date")(validate_date)


class Repayment(BaseModel):
    id: str
    loan_id: str
    user_id: str
    amount: float
    date: str
    note: str = ""
    created_at: str


class LoanDetail(BaseModel):
    loan: Loan
    repayments: List[Repayment]


class SaleIn(BaseModel):
    amount: float = Field(gt=0)
    date: str
    note: str = Field(default="", max_length=200)

    _v_date = field_validator("date")(validate_date)


class Sale(BaseModel):
    id: str
    user_id: str
    amount: float
    date: str
    note: str = ""
    created_at: str


class Dashboard(BaseModel):
    total_borrowed: float
    total_payable: float
    total_paid: float
    total_outstanding: float
    active_loans: int
    paid_loans: int
    overdue_count: int
    overdue_amount: float = 0
    repayment_progress: float = 0  # percent of total payable already repaid (0-100)
    reminders: List[Loan]
    today_sales: float
    week_sales: float
    month_sales: float


# ---------------- Auth ----------------
def make_token(user_id: str) -> str:
    now = datetime.now(timezone.utc)
    return jwt.encode({"sub": user_id, "iat": now, "exp": now + timedelta(days=JWT_EXPIRE_DAYS)}, JWT_SECRET, algorithm="HS256")


async def current_user(creds: Optional[HTTPAuthorizationCredentials] = Depends(bearer)) -> User:
    err = HTTPException(status_code=401, detail="Please log in again")
    if not creds:
        raise err
    try:
        payload = jwt.decode(creds.credentials, JWT_SECRET, algorithms=["HS256"])
    except jwt.InvalidTokenError:
        raise err
    doc = await db.users.find_one({"id": payload.get("sub")}, {"_id": 0, "password_hash": 0})
    if not doc:
        raise err
    return User(**doc)


@api_router.post("/auth/register", response_model=AuthOut, status_code=201)
async def register(body: RegisterIn):
    email = body.email.strip().lower()
    if "@" not in email:
        raise HTTPException(400, "Enter a valid email")
    if await db.users.find_one({"email": email}, {"_id": 1}):
        raise HTTPException(409, "Email already registered")
    user = User(id=new_id(), name=body.name.strip(), shop_name=body.shop_name.strip(), phone=body.phone.strip(), email=email, created_at=now_iso())
    doc = user.model_dump()
    doc["password_hash"] = bcrypt.hashpw(body.password.encode(), bcrypt.gensalt()).decode()
    await db.users.insert_one(doc)
    return AuthOut(access_token=make_token(user.id), user=user)


@api_router.post("/auth/login", response_model=AuthOut)
async def login(body: LoginIn):
    doc = await db.users.find_one({"email": body.email.strip().lower()}, {"_id": 0})
    if not doc or not bcrypt.checkpw(body.password.encode(), doc["password_hash"].encode()):
        raise HTTPException(401, "Incorrect email or password")
    doc.pop("password_hash")
    user = User(**doc)
    return AuthOut(access_token=make_token(user.id), user=user)


@api_router.get("/auth/me", response_model=User)
async def me(user: User = Depends(current_user)):
    return user


# ---------------- Loans ----------------
async def get_owned_loan(loan_id: str, user: User) -> Loan:
    doc = await db.loans.find_one({"id": loan_id, "user_id": user.id}, {"_id": 0})
    if not doc:
        raise HTTPException(404, "Loan not found")
    return Loan(**doc)


async def recalc_loan(loan: Loan) -> Loan:
    rows = await db.repayments.find({"loan_id": loan.id}, {"_id": 0, "amount": 1}).to_list(5000)
    paid = money(sum(r["amount"] for r in rows))
    balance = money(max(loan.total_payable - paid, 0))
    status = "paid" if balance <= 0 else "active"
    await db.loans.update_one({"id": loan.id}, {"$set": {"amount_paid": paid, "balance": balance, "status": status}})
    return loan.model_copy(update={"amount_paid": paid, "balance": balance, "status": status})


@api_router.get("/loans", response_model=List[Loan])
async def list_loans(
    status: Optional[Literal["active", "paid"]] = Query(None, description="Only return loans with this status"),
    user: User = Depends(current_user),
):
    query: dict = {"user_id": user.id}
    if status:
        query["status"] = status
    docs = await db.loans.find(query, {"_id": 0}).sort("due_date", 1).to_list(1000)
    return [Loan(**d) for d in docs]


@api_router.post("/loans", response_model=Loan, status_code=201)
async def create_loan(body: LoanIn, user: User = Depends(current_user)):
    if body.due_date < body.start_date:
        raise HTTPException(400, "Due date must be after start date")
    interest = money(body.principal * body.interest_rate / 100)
    total = money(body.principal + interest)
    loan = Loan(id=new_id(), user_id=user.id, lender_name=body.lender_name.strip(), principal=money(body.principal),
                interest_rate=body.interest_rate, interest_amount=interest, total_payable=total, amount_paid=0,
                balance=total, start_date=body.start_date, due_date=body.due_date, notes=body.notes.strip(),
                status="active", created_at=now_iso())
    await db.loans.insert_one(loan.model_dump())
    return loan


@api_router.get("/loans/{loan_id}", response_model=LoanDetail)
async def get_loan(loan_id: str, user: User = Depends(current_user)):
    loan = await get_owned_loan(loan_id, user)
    reps = await db.repayments.find({"loan_id": loan_id}, {"_id": 0}).sort([("date", -1), ("created_at", -1)]).to_list(5000)
    return LoanDetail(loan=loan, repayments=[Repayment(**r) for r in reps])


@api_router.delete("/loans/{loan_id}")
async def delete_loan(loan_id: str, user: User = Depends(current_user)):
    await get_owned_loan(loan_id, user)
    await db.repayments.delete_many({"loan_id": loan_id})
    await db.loans.delete_one({"id": loan_id})
    return {"ok": True}


@api_router.post("/loans/{loan_id}/repayments", response_model=LoanDetail, status_code=201)
async def add_repayment(loan_id: str, body: RepaymentIn, user: User = Depends(current_user)):
    loan = await get_owned_loan(loan_id, user)
    if loan.status == "paid":
        raise HTTPException(400, "This loan is already fully paid")
    if money(body.amount) > loan.balance:
        raise HTTPException(400, f"Amount is more than balance (₹{loan.balance:g})")
    rep = Repayment(id=new_id(), loan_id=loan_id, user_id=user.id, amount=money(body.amount), date=body.date,
                    note=body.note.strip(), created_at=now_iso())
    await db.repayments.insert_one(rep.model_dump())
    await recalc_loan(loan)
    return await get_loan(loan_id, user)


@api_router.delete("/repayments/{rep_id}", response_model=LoanDetail)
async def delete_repayment(rep_id: str, user: User = Depends(current_user)):
    doc = await db.repayments.find_one({"id": rep_id, "user_id": user.id}, {"_id": 0})
    if not doc:
        raise HTTPException(404, "Repayment not found")
    await db.repayments.delete_one({"id": rep_id})
    loan = await get_owned_loan(doc["loan_id"], user)
    await recalc_loan(loan)
    return await get_loan(loan.id, user)


# ---------------- Sales ----------------
@api_router.get("/sales", response_model=List[Sale])
async def list_sales(limit: int = Query(300, ge=1, le=1000), user: User = Depends(current_user)):
    docs = await db.sales.find({"user_id": user.id}, {"_id": 0}).sort([("date", -1), ("created_at", -1)]).to_list(limit)
    return [Sale(**d) for d in docs]


@api_router.post("/sales", response_model=Sale, status_code=201)
async def create_sale(body: SaleIn, user: User = Depends(current_user)):
    sale = Sale(id=new_id(), user_id=user.id, amount=money(body.amount), date=body.date, note=body.note.strip(), created_at=now_iso())
    await db.sales.insert_one(sale.model_dump())
    return sale


@api_router.delete("/sales/{sale_id}")
async def delete_sale(sale_id: str, user: User = Depends(current_user)):
    res = await db.sales.delete_one({"id": sale_id, "user_id": user.id})
    if res.deleted_count == 0:
        raise HTTPException(404, "Sale not found")
    return {"ok": True}


# ---------------- Dashboard ----------------
@api_router.get("/dashboard", response_model=Dashboard)
async def dashboard(today: Optional[str] = None, user: User = Depends(current_user)):
    try:
        t = date.fromisoformat(today) if today else datetime.now(timezone.utc).date()
    except ValueError:
        raise HTTPException(400, "today must be in YYYY-MM-DD format")
    loans = [Loan(**d) for d in await db.loans.find({"user_id": user.id}, {"_id": 0}).sort("due_date", 1).to_list(1000)]
    active = [l for l in loans if l.status == "active"]
    soon = (t + timedelta(days=7)).isoformat()
    reminders = [l for l in active if l.due_date <= soon]
    overdue = [l for l in active if l.due_date < t.isoformat()]
    week_start = (t - timedelta(days=6)).isoformat()
    month_start = t.replace(day=1).isoformat()
    first = min(week_start, month_start)
    sales = await db.sales.find({"user_id": user.id, "date": {"$gte": first, "$lte": t.isoformat()}}, {"_id": 0, "amount": 1, "date": 1}).to_list(5000)
    total_payable = sum(l.total_payable for l in loans)
    total_paid = sum(l.amount_paid for l in loans)
    return Dashboard(
        total_borrowed=money(sum(l.principal for l in loans)),
        total_payable=money(total_payable),
        total_paid=money(total_paid),
        total_outstanding=money(sum(l.balance for l in active)),
        active_loans=len(active),
        paid_loans=len(loans) - len(active),
        overdue_count=len(overdue),
        overdue_amount=money(sum(l.balance for l in overdue)),
        repayment_progress=money(total_paid / total_payable * 100) if total_payable else 0,
        reminders=reminders,
        today_sales=money(sum(s["amount"] for s in sales if s["date"] == t.isoformat())),
        week_sales=money(sum(s["amount"] for s in sales if s["date"] >= week_start)),
        month_sales=money(sum(s["amount"] for s in sales if s["date"] >= month_start)),
    )


# ---------------- Reports ----------------
class MonthlyReportRow(BaseModel):
    month: str  # YYYY-MM
    sales: float
    repayments: float
    new_borrowed: float


def _month_keys(end: date, months: int) -> List[str]:
    """Return `months` consecutive YYYY-MM keys ending at `end`'s month, oldest first."""
    keys, y, m = [], end.year, end.month
    for _ in range(months):
        keys.append(f"{y:04d}-{m:02d}")
        m -= 1
        if m == 0:
            y, m = y - 1, 12
    return keys[::-1]


@api_router.get("/reports/monthly", response_model=List[MonthlyReportRow])
async def monthly_report(
    months: int = Query(6, ge=1, le=24, description="How many months to include, ending with the current one"),
    today: Optional[str] = None,
    user: User = Depends(current_user),
):
    """Monthly totals of sales, repayments made and new money borrowed (zero-filled for empty months)."""
    try:
        t = date.fromisoformat(today) if today else datetime.now(timezone.utc).date()
    except ValueError:
        raise HTTPException(400, "today must be in YYYY-MM-DD format")
    keys = _month_keys(t, months)
    first_day = f"{keys[0]}-01"
    totals = {k: {"sales": 0.0, "repayments": 0.0, "new_borrowed": 0.0} for k in keys}

    sources = [
        ("sales", db.sales, "amount", "date"),
        ("repayments", db.repayments, "amount", "date"),
        ("new_borrowed", db.loans, "principal", "start_date"),
    ]
    for bucket, coll, amount_field, date_field in sources:
        rows = await coll.find(
            {"user_id": user.id, date_field: {"$gte": first_day}}, {"_id": 0, amount_field: 1, date_field: 1}
        ).to_list(20000)
        for r in rows:
            key = r[date_field][:7]
            if key in totals:
                totals[key][bucket] += r[amount_field]
    return [MonthlyReportRow(month=k, **{b: money(v) for b, v in totals[k].items()}) for k in keys]


app.include_router(api_router)

# ---------------- Middleware ----------------
app.add_middleware(GZipMiddleware, minimum_size=500)
app.add_middleware(
    CORSMiddleware,
    # Browsers reject credentials together with a wildcard origin, so only enable them for explicit origins.
    allow_credentials="*" not in CORS_ORIGINS,
    allow_origins=CORS_ORIGINS,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.middleware("http")
async def timing_middleware(request, call_next):
    """Add an X-Process-Time header and log slow requests (>500 ms)."""
    start = time.perf_counter()
    response = await call_next(request)
    elapsed_ms = (time.perf_counter() - start) * 1000
    response.headers["X-Process-Time"] = f"{elapsed_ms:.1f}ms"
    if elapsed_ms > 500:
        logger.warning("Slow request: %s %s took %.0f ms", request.method, request.url.path, elapsed_ms)
    return response
