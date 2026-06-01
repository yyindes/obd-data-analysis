# OBD Deployment Runbook

> Version: v1.2  
> Updated: 2026-05-20  
> Scope: deployment and smoke checklist for the independent `F:\OBD` project.

## 1. Preflight

Run deployment commands from the OBD project root:

```powershell
Set-Location F:\OBD
```

Confirm these files exist:

- [docker-compose.yml](F:/OBD/docker-compose.yml)
- [Dockerfile](F:/OBD/Dockerfile)
- [nginx-obd.conf](F:/OBD/nginx-obd.conf)
- [.env.obd.example](F:/OBD/.env.obd.example)
- [server/db/init-obd-standalone.sql](F:/OBD/server/db/init-obd-standalone.sql)

## 2. Environment

Create the runtime env file:

```powershell
Copy-Item .env.obd.example .env.obd -Force
```

For any non-local deployment, change at least:

- `JWT_SECRET`
- `COOKIE_SECRET`
- `POSTGRES_PASSWORD`
- `CLICKHOUSE_PASSWORD`

Do not copy values from `F:\OA\.env`.

For path-mounted deployments behind another Nginx instance, set:

```powershell
VITE_PUBLIC_BASE_PATH=/obd
VITE_API_BASE_URL=/obd-api
```

The compose defaults bind OBD ports to `127.0.0.1`. Keep those bindings for
server deployments unless a documented admin-network exception is approved.

For the full environment reference, read
[01_ENVIRONMENT_VARIABLES.md](F:/OBD/doc/reference/01_ENVIRONMENT_VARIABLES.md).

## 3. Local Docker Startup

```powershell
Set-Location F:\OBD
docker compose up -d --build
```

Expected local endpoints:

- Web: `http://localhost:8081`
- API health: `http://localhost:8081/api/health`
- ClickHouse HTTP: `http://localhost:8123`
- PostgreSQL: `localhost:5433`
- Redis: `localhost:6380`

## 4. Server Deployment Shape

On another server, copy or clone only the OBD project content needed to run this stack.
The baseline deployment does not require OA, INFRA, CASDOOR, or OPENCLAW.

Minimum runtime inputs:

- project files from `F:\OBD`
- `.env.obd`
- Docker and Docker Compose
- enough disk capacity for ClickHouse data
- inbound access to the chosen web port

Production exposure rule:

- expose `8081` or an upstream reverse proxy only to intended users
- restrict `5433`, `6380`, `8123`, and `9000` to trusted admin networks
- terminate TLS at the upstream load balancer, ingress, or reverse proxy unless
  `nginx-obd.conf` is explicitly extended for TLS

For the port matrix, read
[02_SERVICE_PORTS_AND_ENDPOINTS.md](F:/OBD/doc/reference/02_SERVICE_PORTS_AND_ENDPOINTS.md).

### X Production Sidecar Shape

The 2026-05-20 X production deployment runs OBD as a sidecar under
`/opt/x/obd-sidecar/current` on `192.168.12.88`.

Ingress:

- host Nginx `/obd/` -> sidecar `127.0.0.1:8081/`
- host Nginx `/obd-api/*` -> sidecar `127.0.0.1:8081/api/*`

Production `.env.obd` stays on the host and is not tracked. The production host
could not reach Docker Hub directly during deployment, so approved mirrored
image names were used through the `OBD_*_IMAGE` variables.

## 5. Startup Verification

```powershell
docker compose ps
docker compose logs --tail=100 obd
docker compose logs --tail=100 obd-importer
```

Health checks:

```powershell
Invoke-WebRequest http://localhost:8081/api/health
Invoke-WebRequest http://localhost:8123/ping
```

For X production sidecar verification, use:

```powershell
Invoke-WebRequest http://192.168.12.88/obd-api/health
Invoke-WebRequest http://192.168.12.88/obd/dashboard
```

ClickHouse smoke:

```powershell
docker compose exec clickhouse clickhouse-client --password obd_clickhouse_2026 --query "SHOW DATABASES"
docker compose exec clickhouse clickhouse-client --password obd_clickhouse_2026 --query "SHOW TABLES FROM obd_data"
```

If the ClickHouse password is changed in `.env.obd`, use the changed value.

## 6. Frontend Build Check

When frontend code changes:

```powershell
Set-Location F:\OBD\client
npm install
npm run build
```

The production compose build runs the root [Dockerfile](F:/OBD/Dockerfile), so frontend assets are built into the application image.

## 7. Backend Syntax Check

When backend JavaScript changes, run targeted syntax checks:

```powershell
node --check F:\OBD\server\index.js
node --check F:\OBD\server\routes\auth.js
node --check F:\OBD\server\routes\obd.js
node --check F:\OBD\server\services\clickhouse.js
node --check F:\OBD\server\services\obd-watcher\index.js
```

## 8. Rollback

For local rollback, stop containers without deleting data:

```powershell
docker compose down
```

To fully reset local data, remove named volumes intentionally:

```powershell
docker compose down -v
```

Use `down -v` only when losing PostgreSQL, Redis, and ClickHouse data is acceptable.

For backup and restore, read
[03_BACKUP_AND_RESTORE.md](F:/OBD/doc/operations/03_BACKUP_AND_RESTORE.md)
before running destructive reset commands.

For incident triage, read
[04_TROUBLESHOOTING.md](F:/OBD/doc/operations/04_TROUBLESHOOTING.md) and
[05_MONITORING_AND_LOGS.md](F:/OBD/doc/operations/05_MONITORING_AND_LOGS.md).
