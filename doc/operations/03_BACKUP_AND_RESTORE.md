# OBD Backup And Restore

> Version: v1.0  
> Updated: 2026-04-28  
> Scope: backup, restore, and reset procedures for the standalone OBD stack.

## 1. Backup Surfaces

| Surface | Kind | Why It Matters |
| --- | --- | --- |
| `postgres-data` | Docker named volume | users, roles, refresh tokens, settings, logs |
| `clickhouse-data` | Docker named volume | OBD raw/clean telemetry and aggregate data |
| `redis-data` | Docker named volume | Redis AOF cache/queue state; lower restore priority |
| `clickhouse-logs` | Docker named volume | diagnostics; useful after incidents |
| `server/uploads` | bind mount | uploaded files |
| `server/data` | bind mount | CSV input files and `.import_state.json` |
| `server/vector_db` | bind mount | local vector data if optional AI/document features are used |
| `.env.obd` | local secret file | runtime secrets and service credentials |

Back up `.env.obd` through a secret-management process. Do not commit it.

## 2. PostgreSQL Logical Backup

```powershell
Set-Location F:\OBD
New-Item -ItemType Directory -Force -Path .\backups | Out-Null
docker compose exec -T postgres pg_dump -U obd_user -d obd_db > .\backups\obd_db.sql
```

If the PostgreSQL password or database name changed, use the values from
`.env.obd` and `docker-compose.yml`.

## 3. ClickHouse Backup Strategy

No ClickHouse backup service is configured in the baseline compose stack.
Use one of these strategies:

- preferred for server deployments: storage-level snapshot of `clickhouse-data`
  while ClickHouse is stopped or quiesced
- acceptable for small datasets: table exports planned per table and verified
  with row counts before and after restore

Always preserve `server/data/obd/.import_state.json` with the ClickHouse data it
corresponds to. Restoring ClickHouse without the matching import state can cause
reimport gaps or duplicate import attempts.

## 4. Filesystem Backup

Back up these project-local directories:

```text
F:\OBD\server\uploads
F:\OBD\server\data
F:\OBD\server\vector_db
```

For Linux server deployments, use the equivalent project root paths.

## 5. Restore Order

1. Stop the stack:

```powershell
Set-Location F:\OBD
docker compose down
```

2. Restore `.env.obd`.
3. Restore Docker volumes for PostgreSQL and ClickHouse.
4. Restore `server/uploads`, `server/data`, and `server/vector_db`.
5. Start the stack:

```powershell
docker compose up -d
```

6. Verify health and data:

```powershell
Invoke-WebRequest http://localhost:8081/api/health
docker compose exec clickhouse clickhouse-client --password obd_clickhouse_2026 --query "SELECT count() FROM obd_data.obd_clean_data"
```

Use the configured ClickHouse password if it differs from the template.

## 6. PostgreSQL Logical Restore

Use logical restore only into an intentionally prepared database. For a local
test restore:

```powershell
Set-Location F:\OBD
docker compose up -d postgres
Get-Content .\backups\obd_db.sql | docker compose exec -T postgres psql -U obd_user -d obd_db
```

The init SQL only runs when the PostgreSQL data directory is empty. It is not a
substitute for restore.

## 7. Full Local Reset

This deletes PostgreSQL, Redis, and ClickHouse named volumes:

```powershell
Set-Location F:\OBD
docker compose down -v
```

Only use this when losing local runtime data is intentional. If you want a clean
import test, decide separately whether to remove
`server/data/obd/.import_state.json`.
