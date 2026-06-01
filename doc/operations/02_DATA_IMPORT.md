# OBD Data Import Workflow

> Version: v1.1  
> Updated: 2026-04-28  
> Scope: CSV/T-BOX import behavior for the independent `F:\OBD` project.

## 1. Import Entry

The compose stack starts an `obd-importer` service.
It runs:

```text
node services/obd-watcher/index.js
```

The watcher reads from:

- host path: `F:\OBD\server\data\obd`
- container path: `/app/data/obd`
- env var: `OBD_WATCH_DIR=/app/data/obd`

The import state file is:

- host path: `F:\OBD\server\data\obd\.import_state.json`
- container path: `/app/data/obd/.import_state.json`
- env var: `OBD_IMPORT_STATE_FILE=/app/data/obd/.import_state.json`

## 2. Basic Import Procedure

1. Start the stack:

```powershell
Set-Location F:\OBD
docker compose up -d --build
```

2. Place `.csv` files under:

```text
F:\OBD\server\data\obd
```

3. Watch importer logs:

```powershell
docker compose logs -f obd-importer
```

4. Check ClickHouse row counts:

```powershell
docker compose exec clickhouse clickhouse-client --password obd_clickhouse_2026 --query "SELECT count() FROM obd_data.obd_raw_data"
docker compose exec clickhouse clickhouse-client --password obd_clickhouse_2026 --query "SELECT count() FROM obd_data.obd_clean_data"
```

Use the configured `CLICKHOUSE_PASSWORD` if it differs from the template.
`obd_raw_buffer` uses the ClickHouse `Null` engine and is an insert buffer, so
row counts should be checked on `obd_raw_data` and `obd_clean_data`.

## 3. ClickHouse Tables

Baseline tables and views are created by the OBD backend ClickHouse service:

- `obd_data.obd_raw_buffer`
- `obd_data.obd_raw_data`
- `obd_data.obd_clean_data`
- `obd_data.daily_overview_agg`

The exact schema lives in code under [server/services/clickhouse.js](F:/OBD/server/services/clickhouse.js).
For a human-readable schema reference, read
[03_DATABASE_SCHEMA.md](F:/OBD/doc/reference/03_DATABASE_SCHEMA.md).

## 4. Reimport Behavior

The importer uses `.import_state.json` to remember imported files.
If a file needs to be imported again, use one of these approaches:

- rename the file and place it again under `server/data/obd`
- stop the stack, edit or remove `.import_state.json`, then restart the importer

Do not delete ClickHouse data unless the task explicitly calls for a full data reset.

## 5. Troubleshooting

| Symptom | Check |
| --- | --- |
| File is not imported | Confirm the file is under `F:\OBD\server\data\obd` and has a `.csv` extension |
| Importer exits | Run `docker compose logs --tail=200 obd-importer` |
| ClickHouse insert fails | Check `CLICKHOUSE_HOST`, `CLICKHOUSE_USER`, `CLICKHOUSE_PASSWORD`, and `CLICKHOUSE_DB` in `.env.obd` |
| Dashboard has no data | Confirm rows exist in `obd_clean_data`, not only `obd_raw_buffer` |
| Duplicate imports | Check or reset `.import_state.json` intentionally |

## 6. Data Boundary

OBD data belongs to the OBD project.
Do not import OBD CSV/T-BOX data through OA scripts or OA services.
Do not use OA production databases as OBD import targets.

## 7. Related Operations

- [03_BACKUP_AND_RESTORE.md](F:/OBD/doc/operations/03_BACKUP_AND_RESTORE.md): preserve `server/data` and `.import_state.json`
- [04_TROUBLESHOOTING.md](F:/OBD/doc/operations/04_TROUBLESHOOTING.md): importer and dashboard no-data triage
- [05_MONITORING_AND_LOGS.md](F:/OBD/doc/operations/05_MONITORING_AND_LOGS.md): log and health checks
