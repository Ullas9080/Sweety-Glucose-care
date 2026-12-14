# Sweety

## Install

Install Node.js and PostgreSQL. pgAdmin is optional.

In pgAdmin, create a PostgreSQL database named `sweety`. Open its Query Tool, open `server/db/schema.sql`, and run the file.

Copy the server environment file and add your PostgreSQL password and a secret for JWT tokens:

```powershell
Copy-Item server/.env.example server/.env
```

If PowerShell blocks `npm`, allow local scripts for your Windows account once, then reopen PowerShell:

```powershell
Set-ExecutionPolicy -Scope CurrentUser -ExecutionPolicy RemoteSigned
```

## Run

Open two PowerShell terminals in the project folder.

**Terminal 1 - API:**

```powershell
cd server
npm install
npm run dev
```

**Terminal 2 - website:**

```powershell
cd client
npm install
npm run dev
```

Open <http://localhost:5173> and create an account.

# Sweety - Blood Glucose Tracker

A full-stack blood glucose tracker built for the Kenpath Junior Full Stack
Developer assignment. Users register, log up to 4 glucose readings per day
(Morning fasting, After breakfast, After lunch, After dinner), and view
daily, month-to-date and previous-monthly reports.

## Tech Stack
- Frontend: React (Vite)
- Backend: Node.js, Express (MVC structure)
- Database: PostgreSQL
- Auth: bcrypt password hashing, JWT in a secure same-site cookie

## Features
- Register / login; each user sees only their own readings
- Readings CRUD with validation: value required, 40-600 mg/dl range,
  one reading per slot per day, maximum 4 readings per day,
  no future dates - with clear error messages for each case
- Reports: daily, month-to-date, and monthly (whole previous month),
  showing highest, lowest, average and count, with a friendly empty state
- Bonus: paginated reading history, separate report screens,
  patient-controlled doctor report access

