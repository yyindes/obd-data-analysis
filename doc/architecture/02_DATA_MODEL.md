# OBD Data Model

> Version: v1.0  
> Updated: 2026-04-28  
> Scope: data ownership and schema model for the independent `F:\OBD` project.

## 1. Data Ownership

OBD owns its runtime data. Do not use OA databases, OA import scripts, or OA
schema documents as the source of truth for this project.

| Store | Purpose | Baseline Location |
| --- | --- | --- |
| PostgreSQL | users, roles, departments, refresh tokens, settings, system logs | `postgres` container, database `obd_db` |
| Redis | cache, locks, queue support, temporary runtime state | `redis` container |
| ClickHouse | OBD raw telemetry, clean telemetry, aggregates, materialized views | `clickhouse` container, database `obd_data` |
| Filesystem | uploads, CSV import files, import state, vector data | `server/uploads`, `server/data`, `server/vector_db` |

## 2. PostgreSQL Model

PostgreSQL is the application metadata store. The initial standalone schema is
created by [init-obd-standalone.sql](F:/OBD/server/db/init-obd-standalone.sql).

| Table | Purpose |
| --- | --- |
| `departments` | local organization tree used by OBD auth and management screens |
| `roles` | role names and permission strings |
| `users` | local account records and profile data |
| `refresh_tokens` | refresh-token hashes and revocation state |
| `supervisor_departments` | user-to-department supervision mapping |
| `system_config` | runtime configuration such as registration and display names |
| `system_logs` | application audit and operation logs |

The seed data creates `superadmin`, `admin`, and `user` roles, a default
`dept-obd` department, and first-run settings. `enable_registration` is seeded
as `true` for bootstrap; production deployments should review whether it should
remain open after the first administrator exists.

## 3. ClickHouse Model

ClickHouse is the OBD time-series store. The exact schema is initialized from
[clickhouse.js](F:/OBD/server/services/clickhouse.js) when the backend starts.

| Table or View | Type | Purpose |
| --- | --- | --- |
| `obd_data.obd_raw_buffer` | `Null` table | import target used by the CSV watcher |
| `obd_data.mv_raw_to_bronze` | materialized view | moves rows from the buffer into raw storage |
| `obd_data.obd_raw_data` | `MergeTree` table | raw telemetry partitioned by month |
| `obd_data.obd_clean_data` | `MergeTree` table | normalized telemetry and derived flags |
| `obd_data.daily_overview_agg` | `AggregatingMergeTree` table | daily dashboard aggregates |
| `obd_data.daily_overview_mv` | materialized view | fills `daily_overview_agg` from clean data |
| `obd_data.hourly_stats_mv` | materialized view | per-VIN hourly aggregate states |
| `obd_data.daily_summary_mv` | materialized view | per-VIN daily aggregate states |
| `obd_data.fleet_daily_stats_mv` | materialized view | fleet-level daily aggregate states |

Core telemetry fields include `vin`, `collect_time`, `engine_speed`,
`engine_torque`, `friction_torque`, `engine_flow_rate`, `scr_nox_input`,
`scr_nox_output`, `car_speed`, `mileage`, SCR/DPF temperatures and pressure,
urea/tank values, coolant, position state, longitude, and latitude.

## 4. Import State

The import watcher stores file-level import state outside ClickHouse:

- host path: `F:\OBD\server\data\obd\.import_state.json`
- container path: `/app/data/obd/.import_state.json`
- env var: `OBD_IMPORT_STATE_FILE`

This file prevents repeated import of the same CSV file. Treat it as operational
state when backing up or restoring import environments.

## 5. Retention

No automatic data-retention or purge policy is currently defined in the compose
stack. Retention changes must be documented together with the ClickHouse schema,
backup plan, and dashboard query expectations.
