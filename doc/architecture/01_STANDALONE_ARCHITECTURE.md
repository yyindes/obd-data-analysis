# OBD Standalone Architecture

> Version: v1.1  
> Updated: 2026-04-28  
> Scope: architecture truth for the independent `F:\OBD` project.

## 1. Architecture Summary

`F:\OBD` is a standalone heavy-duty diesel OBD data analysis project.
It owns its application runtime, databases, data import worker, reverse proxy, and deployment configuration.

It must not depend on the OA production startup chain.

## 2. Service Topology

```mermaid
flowchart LR
    User["Browser / Operator"] --> Nginx["nginx :8081"]
    Nginx --> App["obd Node service :3001"]
    App --> Postgres["PostgreSQL obd_db"]
    App --> Redis["Redis"]
    App --> ClickHouse["ClickHouse obd_data"]
    Importer["obd-importer watcher"] --> ClickHouse
    Csv["server/data/obd/*.csv"] --> Importer
```

## 3. Runtime Services

| Service | Role | Baseline Requirement |
| --- | --- | --- |
| `postgres` | Users, auth support, permissions, app metadata | Required |
| `redis` | Cache, locks, queue support | Required |
| `clickhouse` | OBD raw and clean time-series data | Required |
| `obd` | Backend API and built frontend | Required |
| `obd-importer` | Watches CSV/T-BOX files and imports data | Required for automated import |
| `nginx` | Local reverse proxy and static/API entry | Required for compose web entry |

## 4. Data Flow

1. Operators place CSV/T-BOX files in `F:\OBD\server\data\obd`.
2. The `obd-importer` container sees files under `/app/data/obd`.
3. Raw rows are inserted into ClickHouse `obd_data.obd_raw_buffer`.
4. Materialized views move raw rows into `obd_data.obd_raw_data`.
5. Cleaning logic writes normalized rows to `obd_data.obd_clean_data`.
6. Dashboard APIs read clean data and aggregated daily overview tables.

## 5. Authentication

Baseline authentication is local:

- JWT secrets come from `.env.obd`.
- Users are stored in the local OBD PostgreSQL database.
- The first local registered user can bootstrap administrative access.

Casdoor is optional. Empty `CASDOOR_CLIENT_ID` and `CASDOOR_CLIENT_SECRET` mean local auth is used.

## 6. Optional Integrations

These integrations are optional and must not be required for baseline startup:

- Casdoor SSO
- AI / LLM providers
- WeCom
- external map services

When an optional integration is enabled, document the required environment variables in this project, not in OA.

## 7. OA Separation

OBD is separated from OA in these ways:

- `F:\OA` does not mount `/api/obd`.
- `F:\OA` does not carry ClickHouse/OBD env vars.
- `F:\OA` does not publish OBD frontend pages.
- OBD deploys from `F:\OBD`, with its own compose stack.
- OBD documentation lives under `F:\OBD\doc`.

If a future task compares OA and OBD, treat that as an integration or migration task, not as a default coupling.

## 8. Source Of Truth

- Project entry: [F:\OBD\README.md](F:/OBD/README.md)
- Agent rules: [F:\OBD\AGENTS.md](F:/OBD/AGENTS.md)
- Runtime compose: [F:\OBD\docker-compose.yml](F:/OBD/docker-compose.yml)
- Environment template: [F:\OBD\.env.obd.example](F:/OBD/.env.obd.example)
- Documentation index: [F:\OBD\doc\INDEX.md](F:/OBD/doc/INDEX.md)

## 9. Related Architecture References

- [02_DATA_MODEL.md](F:/OBD/doc/architecture/02_DATA_MODEL.md): data ownership and schema model
- [03_API_SURFACE.md](F:/OBD/doc/architecture/03_API_SURFACE.md): API route groups and service modes
- [04_AUTH_AND_INTEGRATIONS.md](F:/OBD/doc/architecture/04_AUTH_AND_INTEGRATIONS.md): auth, permissions, and optional integrations
