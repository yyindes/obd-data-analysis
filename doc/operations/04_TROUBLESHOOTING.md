# OBD Troubleshooting

> Version: v1.0  
> Updated: 2026-04-28  
> Scope: common operational failures for the standalone OBD project.

## 1. First Checks

Run from the project root:

```powershell
Set-Location F:\OBD
docker compose ps
docker compose logs --tail=120 obd
docker compose logs --tail=120 obd-importer
```

Check health:

```powershell
Invoke-WebRequest http://localhost:8081/api/health
Invoke-WebRequest http://localhost:8081/api/health/deep
Invoke-WebRequest http://localhost:8123/ping
```

## 2. Startup Fails

| Symptom | Likely Cause | Check |
| --- | --- | --- |
| `.env.obd` not found | env file was not created | copy `.env.obd.example` to `.env.obd` |
| `postgres` unhealthy | password/database mismatch or volume problem | `docker compose logs postgres` |
| `clickhouse` unhealthy | password mismatch, disk, or file-handle limit | `docker compose logs clickhouse` |
| `obd` unhealthy | cannot connect to PostgreSQL/Redis/ClickHouse | `docker compose logs obd` |
| `nginx` returns 502 | `obd` is unhealthy or not reachable | `docker compose ps obd` |

## 3. Port Conflicts

Baseline host ports:

- `8081` for Nginx web/API entry
- `5433` for PostgreSQL diagnostics
- `6380` for Redis diagnostics
- `8123` and `9000` for ClickHouse diagnostics

If a port is occupied, change the host-side port in
[docker-compose.yml](F:/OBD/docker-compose.yml). Do not change container service
names such as `postgres`, `redis`, or `clickhouse` unless `.env.obd` is updated
at the same time.

## 4. Login Or Registration Problems

Check:

- `.env.obd` has non-empty `JWT_SECRET` and `COOKIE_SECRET`
- PostgreSQL is healthy
- `system_config.enable_registration` is set as intended
- browser requests send `Authorization: Bearer <token>` after login
- Casdoor variables are blank when local login is intended

Production bootstrap should disable open registration if public self-registration
is not intended.

## 5. Dashboard Has No Data

Check the pipeline in order:

```powershell
docker compose exec clickhouse clickhouse-client --password obd_clickhouse_2026 --query "SELECT count() FROM obd_data.obd_raw_data"
docker compose exec clickhouse clickhouse-client --password obd_clickhouse_2026 --query "SELECT count() FROM obd_data.obd_clean_data"
docker compose logs --tail=200 obd-importer
```

The dashboard depends on clean data and aggregates. Rows in raw tables alone may
not be enough for all views.

## 6. CSV File Does Not Import

Check:

- the file extension is `.csv`
- the file is under `F:\OBD\server\data\obd`
- the importer container is running
- `.import_state.json` has not already marked the file as imported
- ClickHouse credentials in `.env.obd` match the ClickHouse container

The watcher observes the container path `/app/data/obd`, which maps to the host
directory `F:\OBD\server\data\obd`.

## 7. Frontend Looks Stale

The production image builds frontend assets at image build time. After frontend
code changes:

```powershell
Set-Location F:\OBD
docker compose up -d --build obd nginx
```

For frontend-only local checks:

```powershell
Set-Location F:\OBD\client
npm install
npm run build
```

## 8. Docker Is Not Available

Local code checks can still run without Docker:

```powershell
node --check F:\OBD\server\index.js
node --check F:\OBD\server\routes\obd.js
Set-Location F:\OBD\client
npm run build
```

Compose startup, database health, and import verification require Docker.
