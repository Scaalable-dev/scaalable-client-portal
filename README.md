# Client Portal — Frontend + Backend

This folder contains both applications in one project:
- `frontend/` — React + Vite client portal
- `backend/` — Spring Boot API + PostgreSQL Docker Compose setup

## Requirements
- Docker Desktop running
- Node.js 20+ and npm

## Start the backend
Open CMD in this folder and run:

```cmd
docker compose -f backend\docker-compose.yml up --build -d
```

API: http://localhost:8080  
Health check (if enabled): http://localhost:8080/actuator/health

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
