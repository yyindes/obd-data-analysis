# OBD - Standalone Data Analysis Project

> Version: v1.2  
> Updated: 2026-05-21  
> Role: `F:\OBD` is an independent heavy-duty diesel OBD data analysis project. It no longer depends on the OA production startup chain.  
> Read order: workspace [README.md](F:/README.md), then [AGENTS.md](F:/OBD/AGENTS.md), then this file, then [doc/INDEX.md](F:/OBD/doc/INDEX.md).

## Open Source Release

This project is prepared for a standalone GitHub release under the MIT license.
Use [.env.obd.example](.env.obd.example) as the public configuration
template and keep real `.env.obd` files, CSV/T-BOX source data, uploads,
backups, logs, vector databases, and build outputs out of Git.

Before publishing, follow [OPEN_SOURCE_RELEASE.md](OPEN_SOURCE_RELEASE.md).

## 1. Status

- Status: standalone project
- Not part of the current `INFRA + CASDOOR + OA + OPENCLAW` production chain
- Includes its own PostgreSQL, Redis, ClickHouse, Node service, and Nginx compose stack
- External Casdoor, AI, and map services are optional integrations, not baseline startup requirements

## 2. Boundary

`OBD` is decoupled from the OA production system:

- Do not use `F:\OBD` service boundaries, deployment steps, or data schema as OA production truth.
- Do not inherit environment variables from `F:\OA`, `F:\INFRA`, `F:\CASDOOR`, or `F:\OPENCLAW`.
- Authentication defaults to local JWT plus the local PostgreSQL `users` table. Casdoor is used only when configured.
- Git is still resolved from the workspace root; scope commands with a pathspec such as `git -C F:\ status -- OBD`.

## 3. Responsibilities

- Ingest raw T-BOX / OBD data.
- Store and analyze time-series points in ClickHouse.
- Serve OBD dashboard, trajectory, environmental risk, engineering diagnosis, and AI diagnosis APIs/pages.
- Store users, permissions, and supporting application data in local PostgreSQL.
- Use Redis for cache, distributed locks, and queue support.

## 4. Startup

```powershell
Set-Location F:\OBD
Copy-Item .env.obd.example .env.obd -Force
docker compose up -d --build
```

Default endpoints:

- Web: `http://localhost:8081`
- API health: `http://localhost:8081/api/health`
- ClickHouse HTTP: `http://localhost:8123`
- PostgreSQL: `localhost:5433`

By default, compose binds published service ports to `127.0.0.1`. On the X
production host, OBD runs as a sidecar under `/opt/x/obd-sidecar/current` and is
published through host Nginx at `http://192.168.12.88/obd/` with API proxy
`/obd-api/*`.

When OBD is mounted behind X, set `VITE_USE_X_PROJECT_LOGIN=true`,
`VITE_X_PROJECT_LOGIN_PATH=/obd`, and `X_PROJECT_LOGIN_SHARED_SECRET` in the
production `.env.obd`. In that mode OBD `/login`, `/register`, and
unauthenticated protected routes redirect to X `/obd`; X project-login creates
the OBD local session through the trusted sidecar endpoint instead of showing a
second OBD login page.

The compose stack also starts `obd-importer`, which watches `server/data/obd`
inside the project and imports `.csv` files into ClickHouse. Put deployment
CSV/T-BOX files under `server/data/obd`; import state is stored at
`server/data/obd/.import_state.json`.

## 5. Data Flow

- CSV / T-BOX raw data is inserted into `obd_data.obd_raw_buffer`.
- ClickHouse materialized views copy data to `obd_data.obd_raw_data`.
- The cleaning service writes normalized rows to `obd_data.obd_clean_data`.
- Dashboard APIs read `obd_data.obd_clean_data` and `obd_data.daily_overview_agg`.

## 6. Frontend

The frontend lives in [client](F:/OBD/client). The root [Dockerfile](F:/OBD/Dockerfile) builds it automatically for production.

For frontend-only development:

```powershell
Set-Location F:\OBD\client
npm install
npm run dev
```

## 7. Documentation

Independent project documentation lives under [doc](F:/OBD/doc):

- [doc/INDEX.md](F:/OBD/doc/INDEX.md): documentation entry, read order, and handoff map
- [doc/architecture/01_STANDALONE_ARCHITECTURE.md](F:/OBD/doc/architecture/01_STANDALONE_ARCHITECTURE.md): service topology, data flow, and OA separation
- [doc/architecture/02_DATA_MODEL.md](F:/OBD/doc/architecture/02_DATA_MODEL.md): PostgreSQL, Redis, ClickHouse, and filesystem data ownership
- [doc/architecture/03_API_SURFACE.md](F:/OBD/doc/architecture/03_API_SURFACE.md): OBD API groups and `SERVICE_NAME=obd` baseline
- [doc/architecture/04_AUTH_AND_INTEGRATIONS.md](F:/OBD/doc/architecture/04_AUTH_AND_INTEGRATIONS.md): local auth, permissions, and optional integrations
- [doc/operations/01_DEPLOYMENT_RUNBOOK.md](F:/OBD/doc/operations/01_DEPLOYMENT_RUNBOOK.md): deployment and smoke checklist
- [doc/operations/02_DATA_IMPORT.md](F:/OBD/doc/operations/02_DATA_IMPORT.md): CSV/T-BOX import workflow
- [doc/operations/03_BACKUP_AND_RESTORE.md](F:/OBD/doc/operations/03_BACKUP_AND_RESTORE.md): backup surfaces and restore order
- [doc/operations/04_TROUBLESHOOTING.md](F:/OBD/doc/operations/04_TROUBLESHOOTING.md): common failure triage
- [doc/operations/05_MONITORING_AND_LOGS.md](F:/OBD/doc/operations/05_MONITORING_AND_LOGS.md): health checks, metrics, and logs
- [doc/development/01_LOCAL_DEVELOPMENT.md](F:/OBD/doc/development/01_LOCAL_DEVELOPMENT.md): local full-stack, frontend, backend, and import development
- [doc/development/02_TESTING_AND_RELEASE.md](F:/OBD/doc/development/02_TESTING_AND_RELEASE.md): validation and release checklist
- [doc/development/03_CODE_LAYOUT_AND_WORKFLOWS.md](F:/OBD/doc/development/03_CODE_LAYOUT_AND_WORKFLOWS.md): code map and durable update rules
- [doc/reference/01_ENVIRONMENT_VARIABLES.md](F:/OBD/doc/reference/01_ENVIRONMENT_VARIABLES.md): env var reference
- [doc/reference/02_SERVICE_PORTS_AND_ENDPOINTS.md](F:/OBD/doc/reference/02_SERVICE_PORTS_AND_ENDPOINTS.md): ports and endpoint reference
- [doc/reference/03_DATABASE_SCHEMA.md](F:/OBD/doc/reference/03_DATABASE_SCHEMA.md): schema reference
- [doc/changelog/CHANGELOG.md](F:/OBD/doc/changelog/CHANGELOG.md): durable change record

For another-server deployment handoff, read these first:

1. [doc/operations/01_DEPLOYMENT_RUNBOOK.md](F:/OBD/doc/operations/01_DEPLOYMENT_RUNBOOK.md)
2. [doc/reference/01_ENVIRONMENT_VARIABLES.md](F:/OBD/doc/reference/01_ENVIRONMENT_VARIABLES.md)
3. [doc/reference/02_SERVICE_PORTS_AND_ENDPOINTS.md](F:/OBD/doc/reference/02_SERVICE_PORTS_AND_ENDPOINTS.md)
4. [doc/operations/03_BACKUP_AND_RESTORE.md](F:/OBD/doc/operations/03_BACKUP_AND_RESTORE.md)
