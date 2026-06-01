# OBD Code Layout And Workflows

> Version: v1.0  
> Updated: 2026-04-28  
> Scope: code navigation map for OBD maintainers.

## 1. Backend Entrypoints

| Path | Role |
| --- | --- |
| [server/index.js](F:/OBD/server/index.js) | Express app, service-mode routing, health checks, metrics, upload helpers |
| [server/routes/obd.js](F:/OBD/server/routes/obd.js) | OBD business API |
| [server/routes/auth.js](F:/OBD/server/routes/auth.js) | local auth, refresh tokens, optional Casdoor |
| [server/routes/settings.js](F:/OBD/server/routes/settings.js) | settings, users, roles, logs, backup APIs |
| [server/routes/organization.js](F:/OBD/server/routes/organization.js) | department, role, employee/user organization APIs |
| [server/services/clickhouse.js](F:/OBD/server/services/clickhouse.js) | ClickHouse client and schema initialization |
| [server/services/obd-watcher/index.js](F:/OBD/server/services/obd-watcher/index.js) | CSV import watcher |
| [server/services/obdWatcher.js](F:/OBD/server/services/obdWatcher.js) | clean-data scheduling / queue workflow |

## 2. Frontend Entrypoints

| Path | Role |
| --- | --- |
| [client/src/main.jsx](F:/OBD/client/src/main.jsx) | React mount point |
| [client/src/App.jsx](F:/OBD/client/src/App.jsx) | route definitions and protected route wrapper |
| [client/src/services/api.js](F:/OBD/client/src/services/api.js) | frontend API facade, base URL `/api` |
| [client/src/pages/admin/obd/OBDDashboard.jsx](F:/OBD/client/src/pages/admin/obd/OBDDashboard.jsx) | OBD full-screen dashboard shell |
| [client/src/pages/admin/obd/context/OBDContext.jsx](F:/OBD/client/src/pages/admin/obd/context/OBDContext.jsx) | OBD dashboard shared state |
| [client/src/pages/admin/obd/views](F:/OBD/client/src/pages/admin/obd/views) | dashboard views |
| [client/src/pages/admin/obd/components](F:/OBD/client/src/pages/admin/obd/components) | OBD dashboard components |

## 3. Frontend Route Model

The supported OBD UI entry is:

```text
/obd/dashboard
```

The root route redirects to `/obd/dashboard`. The OBD dashboard uses query
parameters for internal state instead of child routes:

| Query Parameter | Values |
| --- | --- |
| `tab` | `overview`, `map`, `ai_diagnosis`, `compliance`, `vehicle` |
| `vehicle_tab` | `data`, `ai`, `trace`, `engineering`, `compare` |
| `map_tab` | `heatmap`, `stations`, `exceedance` |
| `compliance_tab` | `compliance`, `anomalies`, `dpf`, `urea`, `engine` |

The React shell still contains inherited shared routes. They are not OBD
baseline deployment requirements unless a future task explicitly promotes them.

## 4. OBD Dashboard State

`OBDContext` owns:

- `vehicles`
- `selectedVin`
- `dateRange`
- `customDateRange`
- `config.analysisYear`
- `showBenchmark`
- `singleVehicleMode`
- `globalDateRange`

On mount, it calls `/api/obd/vehicles` to populate VIN options.

## 5. Durable Workflow

When changing behavior:

- code change plus matching doc update when startup, env, route, or data behavior changes
- update [.env.obd.example](F:/OBD/.env.obd.example) and
  [01_ENVIRONMENT_VARIABLES.md](F:/OBD/doc/reference/01_ENVIRONMENT_VARIABLES.md)
  together for new variables
- update [03_API_SURFACE.md](F:/OBD/doc/architecture/03_API_SURFACE.md) for route changes
- update [02_DATA_MODEL.md](F:/OBD/doc/architecture/02_DATA_MODEL.md) and
  [03_DATABASE_SCHEMA.md](F:/OBD/doc/reference/03_DATABASE_SCHEMA.md) for schema changes
- update [CHANGELOG.md](F:/OBD/doc/changelog/CHANGELOG.md) for handoff-relevant changes
