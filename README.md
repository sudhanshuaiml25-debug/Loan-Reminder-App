# Loan Reminder App

A mobile app that helps small vendors track their loans and never miss a repayment deadline. It shows loan amounts, due dates and repayment status clearly, and it is built to be simple for non-technical users.

## Features

- **Vendor registration and login**: each vendor sees only their own data
- **Loan details**: lender name, amount, interest and due date
- **Repayments**: record payments and see the balance update automatically
- **Daily sales**: log sales alongside loan activity
- **Deadline reminders**: the dashboard shows upcoming and overdue dues with the amount and days left
- **Clear status**: loan balance and repayment status at a glance
- **Currency**: amounts shown in Indian Rupees (₹)

## Screens

- Vendor registration and login
- Dashboard (upcoming and overdue dues)
- Loan details
- Repayments
- Daily sales

## Tech stack

- Frontend: <add, e.g. React Native / Expo>
- Backend: <add>
- Database: <add>

## Getting started

```bash
# 1. Clone the repository
git clone <your-repo-link>
cd loan-reminder-app

# 2. Install dependencies
<add install command for frontend>
<add install command for backend>

# 3. Set up environment variables
cp .env.example .env
# then fill in your own values

# 4. Run the app
<add start command>
```

## Data model

- **Vendor**: name, contact, login details
- **Loan**: vendor, lender, amount, interest, due date, status
- **Repayment**: loan, amount, date
- **Sale**: vendor, amount, date

## Roadmap

- Local phone notifications for due dates
- Reports and monthly summaries



