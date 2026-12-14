# Sweety · Blood glucose tracker

Sweety is a small React and Express app for recording up to four blood glucose readings per day. PostgreSQL stores account and reading data; bcrypt hashes account passwords, and signed bearer tokens protect each user's readings.

![Sweety dashboard with sample readings and reports](docs/sweety-dashboard.png)

![Doctor view with the assigned patient name and report link](docs/doctor-patients.png)

## Requirements

- Git
- Node.js 20 or newer and npm
- PostgreSQL 16 (or another supported recent PostgreSQL release)
- pgAdmin 4 is optional and provides a graphical way to inspect the database

On Windows, these can be installed from the official WinGet packages (`Git.Git`, `OpenJS.NodeJS.LTS`, `PostgreSQL.PostgreSQL.16`, and `PostgreSQL.pgAdmin`). PostgreSQL's installer creates the local `postgres` administrator account. Configure its password during installation, then use that password in the server environment file.

## Database setup

1. Start the PostgreSQL service. In pgAdmin, connect to the local server as `postgres` and create a database named `sweety`. Or create it from a terminal with `createdb -U postgres sweety`.
2. Apply the schema from the repository root:

   ```powershell
   psql -U postgres -d sweety -f server/db/schema.sql
   ```

3. Copy `server/.env.example` to `server/.env` and set `PGPASSWORD` to your PostgreSQL password. Set `JWT_SECRET` to a long, random value. The default timezone is `Asia/Kolkata`; change `APP_TIME_ZONE` if your local calendar day uses another timezone.
4. To create the sample patient, doctor, assignment, and readings, run `npm run seed` in the `server` directory. Patient login: `demo@sweety.local` / `SweetyDemo2026!`. Doctor login: `doctor@sweety.local` / `SweetyDoctor2026!`.

In pgAdmin, you can register the local server using host `localhost`, port `5432`, username `postgres`, and your PostgreSQL password. Open the `sweety` database's Query Tool to inspect the `users`, `readings`, and `patient_doctor_assignments` tables.

## Run the app

Open two terminals from the repository root.

```powershell
cd server
npm install
npm run dev
```

```powershell
cd client
npm install
npm run dev
```

Open <http://localhost:5173>. The Vite development server proxies `/api` requests to `http://localhost:4000`. The API health check is at <http://localhost:4000/api/health>.

## Tests and production build

```powershell
cd server
npm test
```

```powershell
cd client
npm test
npm run build
```

## API overview

- `POST /api/auth/register` and `POST /api/auth/login`
- `GET /api/readings?date=YYYY-MM-DD`, `POST /api/readings`, `PATCH /api/readings/:id`, and `DELETE /api/readings/:id`
- `GET /api/reports?date=YYYY-MM-DD` for the selected day, month to date, previous full month, and daily chart data
- `GET /api/assignments`, `POST /api/assignments`, and `DELETE /api/assignments/:doctorId` for patient-controlled doctor access
- `GET /api/doctor/patients`, plus assigned-patient readings and reports under `/api/doctor/patients/:patientId/...`
- `GET /api/health`

Reading and report routes require `Authorization: Bearer <token>`. The API validates values, dates, slots, per-day limits, and account ownership. A database unique constraint also prevents a duplicate slot for the same user and day.

## Notes and assumptions

- Calendar dates use `APP_TIME_ZONE` (default `Asia/Kolkata`) so future-date checks and the date picker agree on what “today” means.
- A month-to-date report ends on the selected date; the monthly report covers the entire previous calendar month.
- New accounts can be registered as patients or doctors. A patient connects a doctor by email from the Care team page; only that doctor's account can then view the patient's readings and reports. Patients can revoke that access at any time.
- Doctor role selection is self-service for this assignment and does not verify medical credentials. A production system should verify clinicians before allowing doctor accounts.
- The chart is a compact month view of daily averages. A larger chart, pagination, deployment configuration, and additional accessibility review would be good next steps.
- The demo password is only for local demonstration. Change or remove the seeded account before using a non-local deployment.

## Commits

The initial implementation is split into three commits: frontend, API, and database connection/schema/seed setup.
