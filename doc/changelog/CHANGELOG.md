# OBD Changelog

> Scope: durable change record for the independent `F:\OBD` project.

## 2026-05-21

### X Project Login Sidecar Session Bridge

- Added X sidecar login mode so OBD `/login`, `/register`, and unauthenticated
  protected routes redirect to X `/obd` instead of rendering a second OBD login
  page.
- Added trusted internal endpoint `POST /api/auth/x-project-session`, protected
  by `X_PROJECT_LOGIN_SHARED_SECRET`, for X API to request an OBD-owned local
  access and refresh token after x-obd Casdoor validation.
- Added frontend build variables `VITE_USE_X_PROJECT_LOGIN` and
  `VITE_X_PROJECT_LOGIN_PATH`.
- Disabled OBD sidecar registration in X production public config.
- Deployed and smoked the updated sidecar behavior on X production host
  `192.168.12.88`.

## 2026-05-20

### X Production Sidecar Deployment

- Added configurable frontend base path and API base path for path-mounted
  deployments such as X production `/obd/` and `/obd-api/*`.
- Added compose image and port variables so production can use approved registry
  mirrors and bind all OBD service ports to loopback by default.
- Updated PostgreSQL and ClickHouse compose environments to read passwords from
  `.env.obd`, keeping container credentials aligned with application settings.
- Disabled the inherited HTTP health check for `obd-importer`, because the
  importer is a watcher process and does not serve `/api/health`.
- Deployed OBD as an X production sidecar on `192.168.12.88` with host Nginx as
  the only public boundary.

## 2026-04-28

### Standalone Project Documentation

- Added independent OBD documentation index under `F:\OBD\doc`.
- Added standalone architecture, deployment, and data import documentation.
- Added data model, API surface, auth/integration, environment, port, backup,
  troubleshooting, monitoring, development, testing, and code-layout documents.
- Clarified that OBD baseline runtime is `SERVICE_NAME=obd` and does not depend
  on the OA production chain.
- Documented optional integration boundaries for Casdoor, AI/LLM, WeCom, and map
  services.
- Documented backup surfaces for PostgreSQL, ClickHouse, Redis, uploads, import
  data, import state, vector data, and `.env.obd`.

### Standalone Runtime Baseline

- OBD owns its compose stack, PostgreSQL, Redis, ClickHouse, importer, Nginx, and
  runtime env file.
- OA documentation and OA runtime are no longer the source of truth for OBD.
