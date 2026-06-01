# OBD API Surface

> Version: v1.0  
> Updated: 2026-04-28  
> Scope: API route inventory for the standalone OBD runtime.

## 1. Baseline Service Mode

The standalone compose stack sets `SERVICE_NAME=obd`. In this mode the backend
mounts the OBD baseline API:

- public diagnostics: `/api/health`, `/api/health/deep`, `/api/metrics`
- shared file utilities: `/api/upload`, `/api/upload/fetch-url`,
  `/api/upload/multiple`
- baseline application routes: `/api/auth/*`, `/api/settings/*`,
  `/api/organization/*`, `/api/obd/*`

Other service modes exist in [server/index.js](F:/OBD/server/index.js), but they
are not the standalone OBD baseline.

| `SERVICE_NAME` | Route Shape | OBD Baseline |
| --- | --- | --- |
| `obd` | auth, settings, organization, OBD APIs | yes |
| `admin` | OA-style shared admin modules | no |
| `website` | public website routes | no |
| `all` | combined development mode | development only |

## 2. Authentication

Most OBD business endpoints require a JWT in the `Authorization` header:

```http
Authorization: Bearer <access_token>
```

Public endpoints include health checks, metrics, public configuration, and some
upload/file helper endpoints. Treat write endpoints as authenticated unless a
route explicitly states otherwise.

## 3. Diagnostics

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/api/health` | quick health check, includes PostgreSQL status |
| `GET` | `/api/health/deep` | detailed health check; includes ClickHouse in `SERVICE_NAME=obd` |
| `GET` | `/api/metrics` | Prometheus-style process and HTTP counters |
| `GET` | `/health` | Nginx alias to `/api/health` |

## 4. Auth Routes

Base path: `/api/auth`

| Method | Path | Purpose |
| --- | --- | --- |
| `POST` | `/register` | local user registration |
| `POST` | `/login` | local username/password login |
| `POST` | `/refresh-token` | issue a new access token from a refresh token |
| `POST` | `/logout` | revoke refresh token / logout |
| `GET` | `/me` | current user profile |
| `PUT` | `/me` | update current user profile |
| `PUT` | `/password` | change current user password |
| `PUT` | `/menu-order` | update user menu order |
| `GET` | `/menu-order` | read user menu order |
| `GET` | `/casdoor/signin` | optional Casdoor signin redirect |
| `GET` | `/casdoor/callback` | optional Casdoor callback |
| `GET` | `/casdoor/status` | optional Casdoor config status |
| `POST` | `/casdoor/webhook` | optional Casdoor webhook |

## 5. OBD Business Routes

Base path: `/api/obd`

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/vehicles` | list available VINs / vehicles |
| `GET` | `/stats/:vin` | vehicle statistics by VIN |
| `GET` | `/analysis` | OBD analysis data |
| `GET` | `/overview/dashboard` | dashboard overview aggregates |
| `GET` | `/trajectory` | trajectory points |
| `GET` | `/heatmap` | heatmap data |
| `GET` | `/coverage` | coverage data |
| `GET` | `/monitoring/dashboard` | monitoring dashboard data |
| `GET` | `/compliance` | compliance summary |
| `GET` | `/stations` | station / map support data |
| `GET` | `/environmental/efficiency` | SCR / NOx efficiency view |
| `GET` | `/environmental/anomalies` | environmental anomaly view |
| `GET` | `/environmental/dpf` | DPF analysis view |
| `GET` | `/environmental/urea` | urea / reagent analysis view |
| `GET` | `/environmental/engine` | engine-related environmental view |
| `GET` | `/engineering/map` | engineering map data |
| `GET` | `/engineering/urea_ratio` | urea ratio analysis |
| `GET` | `/monitoring/profiles` | monitoring profiles |
| `GET` | `/ai/diagnosis` | AI diagnosis query data |
| `POST` | `/diagnose` | AI diagnosis request |

`coverage` and `monitoring/dashboard` currently have repeated route definitions
inside [obd.js](F:/OBD/server/routes/obd.js). Preserve existing behavior until a
separate cleanup task verifies route precedence and frontend usage.

## 6. Settings Routes

Base path: `/api/settings`

The settings router supports public config, roles, logs, config keys, users,
AI config, notification config, data stats, backups, backup restore, and AI
stats. This router contains inherited shared administration behavior; document
new OBD-specific settings here instead of relying on OA documentation.

Common paths:

- `/public-config`
- `/roles`, `/roles/:id`, `/roles/position-presets`
- `/logs`, `/logs/stats`, `/logs/export`
- `/config`, `/config/:key`
- `/info`
- `/users`, `/users/:id`, `/users/:id/status`,
  `/users/:id/reset-password`, `/users/:id/supervised-departments`
- `/ai-config`, `/ai-stats`
- `/notifications-config`
- `/data-stats`
- `/backups`, `/backups/:filename`, `/backups/restore`

`settings.js` currently includes repeated route blocks. Avoid treating the file
as a clean single-pass API design until it is refactored.

## 7. Organization Routes

Base path: `/api/organization`

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/tree` | organization tree |
| `GET` | `/departments` | department list |
| `POST` | `/departments` | create department |
| `PUT` | `/departments/:id` | update department |
| `DELETE` | `/departments/:id` | delete department |
| `GET` | `/roles` | role list |
| `POST` | `/roles` | create role |
| `GET` | `/employees` | employee/user list |
| `PUT` | `/employees/:id` | update employee/user |
| `GET` | `/users` | user options/list |

## 8. Non-Baseline Inherited Routes

The repository still contains website, documents, workflow, HR, finance,
equipment, WeCom, agent, and other shared modules. They are not OBD deployment
requirements when `SERVICE_NAME=obd`. Do not document them as OBD dependencies
unless a future task explicitly enables them for OBD.
