# OBD Service Ports And Endpoints

> Version: v1.1  
> Updated: 2026-05-20  
> Scope: service, port, endpoint, and exposure reference.

## 1. Compose Services

| Service | Container | Internal Port | Host Port | Public Exposure |
| --- | --- | --- | --- | --- |
| `nginx` | `obd-nginx` | `80` | `127.0.0.1:8081` | intended web/API entry behind local or upstream Nginx |
| `obd` | `obd-app` | `3001` | none | internal only |
| `postgres` | `obd-postgres` | `5432` | `127.0.0.1:5433` | diagnostics/admin only |
| `redis` | `obd-redis` | `6379` | `127.0.0.1:6380` | diagnostics/admin only |
| `clickhouse` | `obd-clickhouse` | `8123`, `9000` | `127.0.0.1:8123`, `127.0.0.1:9000` | diagnostics/admin only |
| `obd-importer` | `obd-importer` | none | none | worker only |

The default compose mapping binds all service ports to loopback. On an upstream
server such as X production, host Nginx should be the public boundary.
Database, Redis, and ClickHouse ports should stay loopback-only unless a
documented admin-network exception exists.

## 2. User-Facing Endpoints

| URL | Purpose |
| --- | --- |
| `http://localhost:8081` | web entry |
| `http://localhost:8081/obd/dashboard` | OBD dashboard |
| `http://localhost:8081/login` | login page |
| `http://localhost:8081/register` | registration page, if enabled |
| `http://192.168.12.88/obd/` | X production sidecar entry |
| `http://192.168.12.88/obd/dashboard` | X production OBD dashboard route |

## 3. Health And Diagnostics

| URL | Purpose |
| --- | --- |
| `http://localhost:8081/health` | Nginx health alias |
| `http://localhost:8081/api/health` | app health |
| `http://localhost:8081/api/health/deep` | app dependency health |
| `http://localhost:8081/api/metrics` | Prometheus-style metrics |
| `http://localhost:8123/ping` | ClickHouse ping |
| `http://192.168.12.88/obd-api/health` | X production OBD health proxy |

## 4. Internal Service Names

Do not change these names unless all dependent env vars and docs are updated:

- `postgres`
- `redis`
- `clickhouse`
- `obd`

The default `.env.obd` values use compose service names, not hostnames such as
`localhost`, because app containers connect over the `obd-network` bridge.

## 5. Upload Limits

[nginx-obd.conf](F:/OBD/nginx-obd.conf) sets:

```nginx
client_max_body_size 500m;
```

If upload size changes, update Nginx config, backend upload expectations, and
deployment documentation together.
