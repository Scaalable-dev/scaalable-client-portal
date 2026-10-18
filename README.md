# Client Portal — Frontend + Backend

This folder contains both applications in one project:
- `frontend/` — React + Vite client portal
- `backend/` — Spring Boot API + PostgreSQL Docker Compose setup

## Requirements
- Docker Desktop running
- Node.js 20+ and npm

## Start the complete application with Docker

Open CMD or PowerShell in this folder and run:

```cmd
docker compose up --build -d
```

Then open the frontend at http://localhost:5173 (or http://localhost:3000).
The API is at http://localhost:8080 and PostgreSQL is at `localhost:5432`.

Check whether every service is actually running:

```cmd
docker compose ps
docker compose logs --tail=100 api frontend
```

`Recreated` in the `docker compose up` output only means Docker replaced an old
container; it does **not** by itself mean that the service is failing. A healthy
result in `docker compose ps` shows `Up` for `db`, `api`, and `frontend`.

### If the API cannot connect after an older setup

The PostgreSQL volume persists its original password. If you previously changed
`DB_PASSWORD`, keep using that value in a root `.env` file. For a disposable
local database, stop the stack and remove the volume before starting again:

```cmd
docker compose down -v
docker compose up --build -d
```

This permanently deletes the local database and uploaded files.

## Start the frontend
Open a second CMD in this folder and run:

```cmd
cd frontend
npm install
npm run dev
```

Open the Vite URL shown in the terminal (usually http://localhost:5173).

The frontend uses `http://localhost:8080/api` by default. To change it, create `frontend/.env` based on `frontend/.env.example` and set `VITE_API_BASE_URL`.

## Admin login
The backend's local demo credentials are configured in `backend/.env`. Change `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `DB_PASSWORD`, and `JWT_SECRET` before using this outside a local demo. Do not expose the `.env` file or use demo credentials in production.

## Documents and Payments
Use the left sidebar's Documents or Payments entry to choose a project first. Each project has its own documents and payment history/balance. Document upload/download is scoped to the selected project.

**Payment note:** this version records pending payment entries only; it does not charge money or include a real payment-gateway integration.

## Database persistence
PostgreSQL data is stored in the Docker volume `portal_db_data`; uploaded files use `portal_uploads`. Avoid `docker compose down -v` unless you intentionally want to delete persistent data.

## Verification note
JS/JSX source syntax was parsed after the changes. A full Vite build could not be completed in the build environment because the supplied Windows `node_modules` archive did not contain the Linux Rollup native package and dependency installation could not finish here. Run `npm install` and `npm run build` on your Windows machine to verify the environment-specific build. The backend build likewise must be verified with Docker Desktop on your machine.
