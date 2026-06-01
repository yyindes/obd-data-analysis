# OBD Monitoring And Logs

> Version: v1.0  
> Updated: 2026-04-28  
> Scope: runtime observability for the standalone OBD compose stack.

## 1. Health Endpoints

| Endpoint | Purpose |
| --- | --- |
| `http://localhost:8081/health` | Nginx alias to the app health check |
| `http://localhost:8081/api/health` | quick health check |
| `http://localhost:8081/api/health/deep` | detailed app dependency check |
| `http://localhost:8081/api/metrics` | Prometheus-style metrics |
| `http://localhost:8123/ping` | ClickHouse HTTP ping |

In `SERVICE_NAME=obd`, deep health checks include ClickHouse status.

## 2. Compose Logs

```powershell
Set-Location F:\OBD
docker compose logs --tail=200 obd
docker compose logs --tail=200 obd-importer
docker compose logs --tail=200 postgres
docker compose logs --tail=200 redis
docker compose logs --tail=200 clickhouse
docker compose logs --tail=200 nginx
```

Follow live logs during import:

```powershell
docker compose logs -f obd-importer
```

## 3. Runtime Metrics

`/api/metrics` exposes:

- total HTTP request count
- average request duration
- active connections
- Node heap, external memory, RSS
- process uptime

If these are scraped by an external system, scrape through the internal network
or a protected endpoint. Do not expose metrics publicly without access control.

## 4. Database Smoke Checks

```powershell
docker compose exec postgres pg_isready -U obd_user -d obd_db
docker compose exec redis redis-cli ping
docker compose exec clickhouse clickhouse-client --password obd_clickhouse_2026 --query "SHOW TABLES FROM obd_data"
```

Use changed credentials when `.env.obd` and compose passwords are changed.

## 5. Log Retention

The baseline stack uses Docker logs plus the `clickhouse-logs` named volume.
No external log retention policy is configured. Production deployments should
define:

- Docker log rotation
- ClickHouse log retention
- application log shipping if needed
- incident backup of `clickhouse-logs` when diagnosing data issues
