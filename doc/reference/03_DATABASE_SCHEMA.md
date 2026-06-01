# OBD Database Schema Reference

> Version: v1.0  
> Updated: 2026-04-28  
> Scope: quick schema reference and authoritative code locations.

## 1. Authoritative Files

| Store | Authoritative File |
| --- | --- |
| PostgreSQL | [server/db/init-obd-standalone.sql](F:/OBD/server/db/init-obd-standalone.sql) |
| ClickHouse | [server/services/clickhouse.js](F:/OBD/server/services/clickhouse.js) |
| Import columns | [server/services/obd-watcher/index.js](F:/OBD/server/services/obd-watcher/index.js) |

## 2. PostgreSQL Tables

| Table | Key Columns |
| --- | --- |
| `departments` | `id`, `name`, `parent_id`, `manager_id`, `sort_order` |
| `roles` | `id`, `name`, `description`, `permissions` |
| `users` | `id`, `username`, `email`, `password`, `role`, `permissions`, `status` |
| `refresh_tokens` | `id`, `user_id`, `token_hash`, `expires_at`, `is_revoked` |
| `supervisor_departments` | `id`, `user_id`, `department_id` |
| `system_config` | `id`, `key`, `value`, `category`, `description` |
| `system_logs` | `id`, `user_id`, `action`, `module`, `description` |

## 3. ClickHouse Raw Columns

Raw import fields:

- `vin`
- `collect_time`
- `engine_speed`
- `engine_torque`
- `friction_torque`
- `engine_flow_rate`
- `scr_nox_input`
- `scr_nox_output`
- `car_speed`
- `mileage`
- `scr_temper_input`
- `scr_temper_output`
- `dpf_pressure`
- `tank_liquid`
- `reaction_agent_allow`
- `air_inflow`
- `engine_coolant`
- `position_state`
- `lng`
- `lat`

## 4. ClickHouse Clean Columns

`obd_clean_data` includes the raw columns plus derived fields:

- `acceleration`
- `scr_efficiency`
- `engine_load`
- `urea_level`
- `is_driving`
- `is_valid_nox`
- `is_logic_conflict`
- `is_dewpoint`
- `is_motoring`
- `is_abnormal`
- `clean_timestamp`

## 5. Partitioning And Ordering

The core raw and clean ClickHouse tables are partitioned by
`toYYYYMM(collect_time)` and ordered by `(vin, collect_time)`.

Monthly partitioning means restore, retention, and large deletes should be
planned around calendar-month partitions where possible.

## 6. Schema Change Rules

When changing schema:

- update the authoritative code file
- update [02_DATA_MODEL.md](F:/OBD/doc/architecture/02_DATA_MODEL.md)
- update this reference
- update import docs if CSV column expectations change
- run backend syntax checks and compose schema initialization smoke when Docker
  is available
