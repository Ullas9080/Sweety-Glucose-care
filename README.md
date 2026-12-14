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

## Doctor demo account

The project does not create demo accounts automatically. To set up the local doctor demo, choose **Create your account** and register with:

| Field | Value |
| --- | --- |
| Name | Sweety Demo Doctor |
| Email | `demo.doctor@sweety.local` |
| Password | `SweetyDemoDoc2026!` |
| Account type | Doctor |

After registration, these are the credentials to use when logging in. A patient must connect to `demo.doctor@sweety.local` from the Care team page before that doctor account will show patient reports.
