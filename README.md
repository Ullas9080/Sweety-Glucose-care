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
