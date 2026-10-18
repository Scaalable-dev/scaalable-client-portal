# Client Management Portal — Spring Boot + PostgreSQL + Docker

This is a runnable starter backend based on the finalized five-entity model:
`CLIENT`, `SERVICE`, `PROJECT`, `DOCUMENT`, `PAYMENT`.

## What Docker does
Docker runs the database in a container, creates the database automatically, and keeps database files in a named volume. The API container waits for PostgreSQL to become healthy. You do not need to install PostgreSQL or create tables manually.

You need **Docker Desktop** installed and running. The one Compose file for the
complete project is in the repository root (`../docker-compose.yml`); do not run
Docker Compose from this `backend` folder.

## Start everything
1. Open PowerShell in the repository root (the folder containing `frontend`,
   `backend`, and `docker-compose.yml`).
2. Optionally create a root `.env` file to set `DB_PASSWORD`, `JWT_SECRET`,
   `ADMIN_EMAIL`, and `ADMIN_PASSWORD`.
3. Run:

```bash
docker compose up --build -d
docker compose logs -f api
```

API base URL: `http://localhost:8080/api`

To stop the containers without deleting your data:
```bash
docker compose down
```

To delete containers AND the database data permanently:
```bash
docker compose down -v
```

## Authentication
Register a client with `POST /api/auth/register`, then log in with `POST /api/auth/login`. Login returns a JWT token. Send it on protected requests as:
`Authorization: Bearer <token>`

The single Admin account is configured through `ADMIN_EMAIL` and `ADMIN_PASSWORD` in `.env`; it is not a client row. Change the demo defaults before use.

## Main endpoints

### Auth
- `POST /api/auth/register`
- `POST /api/auth/login`

Registration JSON:
```json
{
  "companyName": "ABC Pvt Ltd",
  "companyAddress": "Mumbai",
  "city": "Mumbai",
  "email": "client@example.com",
  "phone": "9876543210",
  "password": "a-strong-password"
}
```

### Services
- `GET /api/services` — active services, authenticated users
- `GET /api/admin/services` — all services, Admin only
- `POST /api/admin/services` — Admin only
- `PUT /api/admin/services/{id}` — Admin only

### Projects
- `GET /api/projects` — client's projects; Admin sees all
- `GET /api/projects/{id}` — project details with ownership enforcement
- `POST /api/projects` — client creates a project

Project JSON:
```json
{
  "serviceId": 1,
  "projectName": "Company Website",
  "description": "Corporate website with admin panel",
  "totalAmount": 50000
}
```

Admin-only project operations:
- `PATCH /api/admin/projects/{id}/status` with `{"projectStatus":"IN_PROGRESS"}`
- `PATCH /api/admin/projects/{id}/amount` with `{"totalAmount":50000}`

Allowed project statuses: `PENDING`, `IN_PROGRESS`, `COMPLETED`.

### Documents (specific project only)
- `GET /api/projects/{projectId}/documents`
- `POST /api/projects/{projectId}/documents` — multipart form field named `file`
- `GET /api/projects/{projectId}/documents/{documentId}/download` — download an authorized project's document

Files are stored in a Docker named volume. The database stores metadata and the generated stored filename. Both listing and downloading enforce project ownership.

### Payments (specific project only)
- `GET /api/projects/{projectId}/payments` — returns only this project's history and financial summary
- `POST /api/projects/{projectId}/payments` — creates a `PENDING` payment record
- `GET /api/admin/payments` — Admin only
- `PATCH /api/admin/payments/{paymentId}/status` — Admin only

**Payment gateway note:** This starter does not charge cards/UPI itself. It creates pending ledger records. Before production, integrate Razorpay (or another gateway), create orders on the backend, verify signatures/webhooks, and only then mark a payment `SUCCESS`. Do not expose the Admin status endpoint to clients.

### Dashboards
- `GET /api/dashboard/client`
- `GET /api/dashboard/admin`

Dashboards intentionally contain **no monetary amounts**. Project-level amounts, paid totals, and remaining balance are returned only from the project-specific payment endpoint.

## Database design notes
- `PROJECT` includes `total_amount`, because the remaining balance must be calculated separately per project.
- `DOCUMENT` and `PAYMENT` reference `PROJECT`; they do not duplicate `client_id`. Client-specific access is obtained through the project's `client_id`.
- `CLIENT` has `password_hash` and `registered_at` to support registration/authentication. The password is never returned in JSON.
- JPA creates/updates tables automatically (`ddl-auto: update`) on first startup. For production, replace this with versioned Flyway/Liquibase migrations.
- A few standard operational fields (`created_at`/upload timestamps) are included for audit/history; remove them if your final college/project specification explicitly forbids them.

## Important production checklist
- Change all secrets in `.env`.
- Integrate and verify a payment gateway before accepting real payments.
- Add document download/authorization endpoint and antivirus/content validation if needed.
- Restrict CORS origins to your actual frontend domain.
- Add database migrations, backups, rate limiting, password reset, and tests before production use.


## DTO layer

API request and response payloads use records under `src/main/java/com/clientportal/dto`:
- `auth`: registration, login and authentication responses
- `service`: service create/update requests and service responses
- `project`: project create/update requests and project responses
- `document`: document metadata responses (internal storage paths are not returned)
- `payment`: payment requests, payment responses and project-specific payment summaries
- `dashboard`: client/admin dashboard count responses
- `common`: simple message responses

The public service catalogue is available via `GET /api/services` without a token. Other protected routes still require authentication and Admin endpoints require an Admin token.

Payment creation currently creates a `PENDING` ledger entry only. A real payment gateway and server-side verification/webhook must be implemented before accepting real payments.
