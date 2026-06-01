# OBD Project Documentation Index

> Version: v1.1  
> Updated: 2026-04-28  
> Scope: standalone OBD project documentation for `F:\OBD`.  
> Boundary: these documents describe only the independent OBD project. They are not OA production-chain documents.

## 1. Project Status

`F:\OBD` is an independent heavy-duty diesel OBD data analysis project.
It is not part of the `INFRA + CASDOOR + OA + OPENCLAW` default production chain.

Use this document set when the user explicitly names OBD or `F:\OBD`.
For OA work, continue using `F:\OA\README.md` and `F:\OA\doc\INDEX.md`.

## 2. Read Order

1. [F:\README.md](F:/README.md) for workspace topology.
2. [F:\OBD\AGENTS.md](F:/OBD/AGENTS.md) for agent and workflow rules.
3. [F:\OBD\README.md](F:/OBD/README.md) for project startup and scope.
4. This index.
5. Architecture docs for boundaries, data model, API, and auth.
6. Reference docs for env, ports, and schema.
7. Operations docs for deployment, import, backup, monitoring, and recovery.
8. Development docs for local work, tests, releases, and code layout.
9. [CHANGELOG.md](F:/OBD/doc/changelog/CHANGELOG.md) for durable handoff notes.

## 3. Must-Read For Handoff

| Document | Purpose |
| --- | --- |
| [01_STANDALONE_ARCHITECTURE.md](F:/OBD/doc/architecture/01_STANDALONE_ARCHITECTURE.md) | runtime topology, service boundaries, data flow, OA separation |
| [01_DEPLOYMENT_RUNBOOK.md](F:/OBD/doc/operations/01_DEPLOYMENT_RUNBOOK.md) | local and server deployment checklist |
| [01_ENVIRONMENT_VARIABLES.md](F:/OBD/doc/reference/01_ENVIRONMENT_VARIABLES.md) | required and optional environment variables |
| [02_SERVICE_PORTS_AND_ENDPOINTS.md](F:/OBD/doc/reference/02_SERVICE_PORTS_AND_ENDPOINTS.md) | service ports, public endpoints, exposure rules |
| [03_BACKUP_AND_RESTORE.md](F:/OBD/doc/operations/03_BACKUP_AND_RESTORE.md) | backup surfaces, restore order, full reset |
| [04_TROUBLESHOOTING.md](F:/OBD/doc/operations/04_TROUBLESHOOTING.md) | common startup, login, import, and dashboard failures |

## 4. Architecture

| Document | Purpose |
| --- | --- |
| [01_STANDALONE_ARCHITECTURE.md](F:/OBD/doc/architecture/01_STANDALONE_ARCHITECTURE.md) | runtime architecture and OA separation |
| [02_DATA_MODEL.md](F:/OBD/doc/architecture/02_DATA_MODEL.md) | PostgreSQL, Redis, ClickHouse, filesystem data ownership |
| [03_API_SURFACE.md](F:/OBD/doc/architecture/03_API_SURFACE.md) | API route groups and `SERVICE_NAME=obd` baseline |
| [04_AUTH_AND_INTEGRATIONS.md](F:/OBD/doc/architecture/04_AUTH_AND_INTEGRATIONS.md) | local auth, permissions, optional Casdoor/AI/WeCom/map boundaries |

## 5. Operations

| Document | Purpose |
| --- | --- |
| [01_DEPLOYMENT_RUNBOOK.md](F:/OBD/doc/operations/01_DEPLOYMENT_RUNBOOK.md) | deployment and smoke checklist |
| [02_DATA_IMPORT.md](F:/OBD/doc/operations/02_DATA_IMPORT.md) | CSV/T-BOX import workflow |
| [03_BACKUP_AND_RESTORE.md](F:/OBD/doc/operations/03_BACKUP_AND_RESTORE.md) | backups, restore sequence, reset behavior |
| [04_TROUBLESHOOTING.md](F:/OBD/doc/operations/04_TROUBLESHOOTING.md) | failure triage |
| [05_MONITORING_AND_LOGS.md](F:/OBD/doc/operations/05_MONITORING_AND_LOGS.md) | health endpoints, metrics, logs, smoke checks |

## 6. Development

| Document | Purpose |
| --- | --- |
| [01_LOCAL_DEVELOPMENT.md](F:/OBD/doc/development/01_LOCAL_DEVELOPMENT.md) | local full-stack, frontend, backend, import workflows |
| [02_TESTING_AND_RELEASE.md](F:/OBD/doc/development/02_TESTING_AND_RELEASE.md) | checks for docs, backend, frontend, compose, import, release notes |
| [03_CODE_LAYOUT_AND_WORKFLOWS.md](F:/OBD/doc/development/03_CODE_LAYOUT_AND_WORKFLOWS.md) | backend/frontend code map and durable update rules |

## 7. Reference

| Document | Purpose |
| --- | --- |
| [01_ENVIRONMENT_VARIABLES.md](F:/OBD/doc/reference/01_ENVIRONMENT_VARIABLES.md) | env var groups, defaults, sensitivity, drift risks |
| [02_SERVICE_PORTS_AND_ENDPOINTS.md](F:/OBD/doc/reference/02_SERVICE_PORTS_AND_ENDPOINTS.md) | ports, endpoint map, exposure policy |
| [03_DATABASE_SCHEMA.md](F:/OBD/doc/reference/03_DATABASE_SCHEMA.md) | quick PostgreSQL and ClickHouse schema reference |

## 8. Changelog

| Document | Purpose |
| --- | --- |
| [CHANGELOG.md](F:/OBD/doc/changelog/CHANGELOG.md) | durable project change record |

## 9. Current Runtime

The standalone runtime is defined by [docker-compose.yml](F:/OBD/docker-compose.yml):

- `postgres`: local application database
- `redis`: cache, locks, and queue support
- `clickhouse`: OBD time-series storage
- `obd`: Node.js backend plus built React frontend
- `obd-importer`: CSV/T-BOX import watcher
- `nginx`: local reverse proxy on `http://localhost:8081`

## 10. Boundary Rules

- Do not require `F:\OA`, `F:\INFRA`, `F:\CASDOOR`, or `F:\OPENCLAW` to start OBD.
- Do not copy OA `.env` values into OBD.
- Do not treat OBD routes, services, or ClickHouse schema as OA truth.
- Optional integrations such as Casdoor, AI models, WeCom, and external map services must remain optional.

## 11. Verification Checklist

Before treating OBD documentation or deployment changes as complete:

- `docker compose config` passes in `F:\OBD` when Docker is available.
- `F:\OBD\.env.obd` exists and secrets are changed for non-local deployment.
- `npm run build` passes in `F:\OBD\client` when frontend code changes.
- Backend changed files pass `node --check`.
- `http://localhost:8081/api/health` is healthy after compose startup.
- CSV import writes to ClickHouse when import behavior changes.
- links from `README.md`, `AGENTS.md`, and this index point to current topic docs.
