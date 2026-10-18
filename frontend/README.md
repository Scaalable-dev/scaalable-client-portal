# Client Portal — React Frontend

A modular React + Vite frontend for the Client Portal project, designed around the supplied 14-screen UI reference.

## Included screens

- Client and Admin login tabs (the tabs are functional and switch the form mode)
- Client registration
- Client dashboard (no financial values)
- Services catalogue
- Create project / book service
- Client projects list
- Project details
- Project-scoped documents (upload/list/download UI)
- Project-scoped payments and balance summary
- Admin dashboard (no financial values)
- Admin clients
- Admin services
- Admin projects
- Admin project details
- Admin payment reports (the 14th reference screen)

## Requirements

- Node.js 20 or newer
- The Spring Boot API running at `http://localhost:8080`

## Run

```bash
npm install
npm run dev
```

Open the local URL printed by Vite (normally `http://localhost:5173`).

## API URL

The default API base URL is `http://localhost:8080/api`. To override it, create `.env` in this folder:

```env
VITE_API_BASE_URL=http://localhost:8080/api
```

Restart Vite after changing `.env`.

## Admin login

The Admin Login tab submits to the same backend login endpoint as Client Login, then verifies the returned `role`. The backend determines Admin access from its environment configuration, not from the frontend. With the provided backend Docker Compose defaults, the credentials are:

- Email: `admin@clientportal.local`
- Password: `ChangeMe123!`

If you changed `ADMIN_EMAIL` or `ADMIN_PASSWORD` in the backend `.env`, use those values instead. Do not use these development defaults in production.

## Registration and HTTP 403

The provided backend's `/api/auth/register` and `/api/auth/login` endpoints are configured as public endpoints. If registration still returns HTTP 403, the running API container is likely using a different/older backend build or a different security configuration. Rebuild and restart the backend from its project directory:

```bash
docker compose down
docker compose up --build -d
docker compose logs --tail=100 api
```

Do not use `docker compose down -v` unless you intend to delete the local database volume. The frontend cannot override a 403 returned by Spring Security.

## Structure

`src/pages` contains route-level screens, `src/components` contains reusable layout/UI components, `src/context` manages auth and notifications, `src/services/api.js` centralizes HTTP requests, and `src/styles` separates layout, component, auth, and responsive styling.

## Important integration note

The frontend and backend must agree on endpoint paths and response fields. This frontend uses the existing backend routes where available. Some Admin management views may need matching API endpoints in the backend before all CRUD actions can be used end-to-end. A visible page is not proof that every server-side action has been implemented. Real payment collection also requires a payment-gateway integration and server-side verification; the UI must not be treated as a real payment processor.
