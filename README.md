<div align="center">

# 💸 Loan Reminder App

**Never miss a repayment again.**
A simple mobile app that helps small vendors track loans, repayments and daily sales, and warns them before a due date arrives.

![Python](https://img.shields.io/badge/Python-3.10%2B-3776AB?logo=python&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-0.110-009688?logo=fastapi&logoColor=white)
![MongoDB](https://img.shields.io/badge/MongoDB-Motor-47A248?logo=mongodb&logoColor=white)
![Expo](https://img.shields.io/badge/Expo-React%20Native-000020?logo=expo&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)
![Tests](https://img.shields.io/badge/tests-30%20passing-brightgreen)

</div>

---

## 📖 Table of contents

- [Why this app](#-why-this-app)
- [Features](#-features)
- [Architecture](#-architecture)
- [Tech stack](#-tech-stack)
- [Project structure](#-project-structure)
- [Getting started](#-getting-started)
- [API reference](#-api-reference)
- [Data model](#-data-model)
- [Testing](#-testing)
- [Security](#-security)
- [Roadmap](#-roadmap)
- [Contributors](#-contributors)

## 🎯 Why this app

Small shopkeepers and street vendors often borrow money to stock their business, then lose track of what is due, to whom, and when. Missed deadlines mean penalties and damaged trust.

Loan Reminder gives them one clear screen: **what do I owe, what is due soon, and how much have I already paid?** It is designed to be easy for non-technical users, with big numbers, plain words and amounts in Indian Rupees (₹).

## ✨ Features

| | Feature | Details |
|---|---|---|
| 🔐 | **Vendor accounts** | Register and log in with JWT auth. Each vendor only ever sees their own data. |
| 🏦 | **Loan tracking** | Lender, principal, interest %, start and due date, notes. Interest and total payable are calculated automatically. |
| 💰 | **Repayments** | Record payments and watch the balance update. Overpayment is blocked and loans auto-close when fully paid. |
| 🧾 | **Daily sales** | Log sales next to loan activity to see today, 7-day and monthly totals. |
| ⏰ | **Due-date reminders** | The dashboard lists overdue loans and those due within 7 days, with amount and days left. |
| 📊 | **Monthly reports** | Sales, repayments and new borrowing per month for the last N months, ready for charts. |
| 🔎 | **Status filters** | List only `active` or `paid` loans. |
| ⚡ | **Fast API** | GZip compression, background index creation and an `X-Process-Time` header on every response. |

## 🏗 Architecture

```mermaid
flowchart LR
    subgraph Mobile["📱 Expo / React Native app"]
        UI["Screens<br/>(expo-router)"] --> RQ["TanStack Query<br/>cache + refetch"]
    end
    RQ -- "HTTPS + JWT Bearer" --> API
    subgraph Server["🖥 FastAPI backend"]
        API["/api routes"] --> AUTH["Auth<br/>bcrypt + PyJWT"]
        API --> LOGIC["Loan maths<br/>balance / status"]
    end
    LOGIC -- "Motor (async)" --> DB[("MongoDB<br/>users · loans<br/>repayments · sales")]
```

**How a repayment flows:** the app posts to `/api/loans/{id}/repayments` → the API verifies the loan belongs to the logged-in vendor, rejects overpayments, stores the repayment, recalculates `amount_paid`, `balance` and `status`, and returns the fresh loan so the UI updates immediately.

## 🧰 Tech stack

| Layer | Technology |
|---|---|
| **Web UI** | React 18, Vite, lucide-react, responsive CSS with light and dark themes |
| **Mobile UI** | Expo, React Native, TypeScript, expo-router, TanStack Query |
| **Backend** | Python, FastAPI, Pydantic v2, Uvicorn |
| **Database** | MongoDB via Motor (async driver) |
| **Auth** | JWT (PyJWT) with bcrypt password hashing |
| **Testing** | pytest, Starlette TestClient, mongomock-motor |

## 📁 Project structure

```text
Loan-Reminder-App/
├── backend/
│   ├── server.py            # FastAPI app: models, auth, routes, middleware
│   ├── requirements.txt     # runtime dependencies
│   ├── requirements-dev.txt # + test and lint tools
│   ├── .env.example         # environment variable template
│   ├── pytest.ini
│   └── tests/
│       ├── conftest.py      # in-memory DB by default, or a live URL
│       └── test_api.py      # 30 API tests
├── web/                     # React + Vite web app (responsive redesign)
├── FRONTEND/
│   └── APP/                 # expo-router screens
│       ├── login / register
│       ├── tab/             # Home dashboard · Loans · Sales · Profile
│       ├── LOAN/            # new loan · loan details and repayments
│       └── SALES/           # new sale
├── docs/
│   └── EXPO_TEMPLATE_NOTES.md
└── README.md
```

## 🚀 Getting started

### Prerequisites

- Python 3.10+
- A running MongoDB (local install or a free [MongoDB Atlas](https://www.mongodb.com/atlas) cluster)
- Node.js 18+ and Expo Go on your phone (for the app)

### 1. Clone

```bash
git clone https://github.com/sudhanshuaiml25-debug/Loan-Reminder-App.git
cd Loan-Reminder-App
```

### 2. Run the backend

```bash
cd backend
python -m venv .venv && source .venv/bin/activate     # Windows: .venv\Scripts\activate
pip install -r requirements.txt

cp .env.example .env                                  # then edit the values
uvicorn server:app --reload --port 8001
```

Open **http://localhost:8001/docs** for the interactive Swagger UI. A health check is available at `/health`.

#### Environment variables

| Variable | Required | Description |
|---|---|---|
| `MONGO_URL` | ✅ | MongoDB connection string |
| `DB_NAME` | ✅ | Database name |
| `JWT_SECRET` | ✅ | Long random string used to sign tokens |
| `JWT_EXPIRE_DAYS` | ➖ | Token lifetime in days (default `30`) |
| `CORS_ORIGINS` | ➖ | Comma-separated allowed origins (default `*`, set explicit origins in production) |

### 3a. Run the web app (React)

```bash
cd web && npm install
cp .env.example .env    # VITE_API_URL=http://localhost:8001
npm run dev             # http://localhost:5173
```

### 3b. Run the mobile app (Expo)

The screens in `FRONTEND/APP` are built for an Expo Router project. In that project, point the app at your API and start it:

```bash
# .env in the Expo project
EXPO_PUBLIC_BACKEND_URL=http://<your-computer-ip>:8001

npx expo start        # scan the QR code with Expo Go, or press w for web
```

> 💡 On a physical phone use your computer's LAN IP, not `localhost`.

## 📡 API reference

All routes live under `/api` and, except register and login, need the header `Authorization: Bearer <token>`.

| Method | Endpoint | Description |
|---|---|---|
| `POST` | `/auth/register` | Create a vendor account, returns token and user |
| `POST` | `/auth/login` | Log in, returns token and user |
| `GET` | `/auth/me` | Current vendor profile |
| `GET` | `/loans?status=active\|paid` | List loans, soonest due first, optional status filter |
| `POST` | `/loans` | Create a loan (interest and total payable are computed) |
| `GET` | `/loans/{id}` | Loan with its repayment history |
| `DELETE` | `/loans/{id}` | Delete a loan and its repayments |
| `POST` | `/loans/{id}/repayments` | Add a repayment (blocks overpayment) |
| `DELETE` | `/repayments/{id}` | Remove a repayment and recalculate the loan |
| `GET` | `/sales?limit=300` | List sales, newest first |
| `POST` | `/sales` | Log a sale |
| `DELETE` | `/sales/{id}` | Delete a sale |
| `GET` | `/dashboard` | Totals, overdue amount, repayment progress, reminders and sales summaries |
| `GET` | `/reports/monthly?months=6` | Per-month sales, repayments and new borrowing, zero-filled |

<details>
<summary><b>Example: create a loan</b></summary>

```bash
curl -X POST http://localhost:8001/api/loans \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"lender_name":"Ramesh","principal":10000,"interest_rate":10,
       "start_date":"2026-12-01","due_date":"2027-01-01"}'
```

```json
{
  "lender_name": "Ramesh",
  "principal": 10000.0,
  "interest_amount": 1000.0,
  "total_payable": 11000.0,
  "amount_paid": 0.0,
  "balance": 11000.0,
  "status": "active"
}
```
</details>

<details>
<summary><b>Example: monthly report</b></summary>

```bash
curl "http://localhost:8001/api/reports/monthly?months=3" -H "Authorization: Bearer $TOKEN"
```

```json
[
  {"month": "2026-10", "sales": 0.0,    "repayments": 0.0,    "new_borrowed": 0.0},
  {"month": "2026-11", "sales": 8400.0, "repayments": 2000.0, "new_borrowed": 0.0},
  {"month": "2026-12", "sales": 5150.0, "repayments": 4000.0, "new_borrowed": 10000.0}
]
```
</details>

## 🗄 Data model

```mermaid
erDiagram
    USER ||--o{ LOAN : takes
    USER ||--o{ SALE : records
    LOAN ||--o{ REPAYMENT : receives
    USER {
        string id PK
        string name
        string shop_name
        string phone
        string email UK
    }
    LOAN {
        string id PK
        string user_id FK
        string lender_name
        float principal
        float interest_rate
        float total_payable
        float amount_paid
        float balance
        date due_date
        string status "active or paid"
    }
    REPAYMENT {
        string id PK
        string loan_id FK
        float amount
        date date
    }
    SALE {
        string id PK
        string user_id FK
        float amount
        date date
    }
```

Interest is a flat percentage of the principal: `total_payable = principal + principal × interest_rate / 100`. Collections are indexed on `user_id` plus date for fast dashboard queries.

## 🧪 Testing

The suite covers auth, loan maths, repayments, sales, the dashboard, monthly reports and **data isolation between vendors**.

```bash
cd backend
pip install -r requirements-dev.txt
pytest                                      # runs in-process on an in-memory database, no setup needed
API_BASE_URL=http://localhost:8001 pytest   # or test a real running server
```

## 🔒 Security

- Passwords are hashed with **bcrypt**, never stored in plain text
- Every query is scoped by `user_id`, so one vendor can never read or change another's data (covered by tests)
- The JWT secret is read from the environment, with no secrets in the repo
- Set `CORS_ORIGINS` to your real domains before deploying

## 🗺 Roadmap

- [x] Vendor auth, loans, repayments, sales
- [x] Dashboard with overdue and upcoming dues
- [x] Monthly report API
- [x] Loan status filter
- [ ] Monthly summary charts in the app
- [ ] Local push notifications for due dates
- [ ] Multi-language UI (Hindi, Kannada)
- [ ] Export report as PDF / share on WhatsApp


## ?? UI Design Preview (Google Stitch)

### Mobile App Screens
![Loan Reminder Mobile UI](docs/stitch-mobile-ui.png)

### Desktop Web Screens
![Loan Reminder Desktop UI](docs/stitch-desktop-ui.png)

## ?? Stitch UI & Design System Export

The exported Google Stitch mobile (390px) and desktop (1440px) screen templates and design specification are saved in [docs/stitch-ui](docs/stitch-ui):
- **Design System:** [loan_reminder_design_system.md](docs/stitch-ui/loan_reminder_design_system.md)
- **Screens:** Home Dashboard, Loans, Loan Details & Repayments, Daily Sales, and Login & Register (Mobile & Desktop)
