# OBD Environment Variables

> Version: v1.1  
> Updated: 2026-05-21  
> Scope: human-readable reference for `.env.obd`.

## 1. Source Files

- template: [.env.obd.example](F:/OBD/.env.obd.example)
- runtime file: `F:\OBD\.env.obd`
- compose defaults: [docker-compose.yml](F:/OBD/docker-compose.yml)

Do not copy OA `.env` files into OBD.

## 2. Runtime

| Variable | Required | Default | Notes |
| --- | --- | --- | --- |
| `NODE_ENV` | yes | `production` | compose runtime default |
| `PORT` | yes | `3001` | internal app port |
| `SERVICE_NAME` | yes | `obd` | must be `obd` for standalone baseline |
| `NODE_OPTIONS` | compose | `--max-old-space-size=8192` | set in compose for app container |
| `UV_THREADPOOL_SIZE` | compose | `16` | set in compose for app container |

## 2.1 Deployment Shape

| Variable | Required | Default | Notes |
| --- | --- | --- | --- |
| `VITE_PUBLIC_BASE_PATH` | no | `/` | frontend asset/router base; use `/obd` when mounted under X production Nginx |
| `VITE_API_BASE_URL` | no | `/api` | frontend API base; use `/obd-api` when mounted behind X production Nginx |
| `VITE_USE_X_PROJECT_LOGIN` | no | `false` | set `true` only when X owns the project-login entry for OBD |
| `VITE_X_PROJECT_LOGIN_PATH` | no | `/` | X project-login route; use `/obd` on X production |
| `OBD_NGINX_PUBLISH` | compose | `127.0.0.1:8081:80` | sidecar web/API entry; loopback by default |
| `OBD_POSTGRES_PUBLISH` | compose | `127.0.0.1:5433:5432` | diagnostics only; loopback by default |
| `OBD_REDIS_PUBLISH` | compose | `127.0.0.1:6380:6379` | diagnostics only; loopback by default |
| `OBD_CLICKHOUSE_HTTP_PUBLISH` | compose | `127.0.0.1:8123:8123` | diagnostics only; loopback by default |
| `OBD_CLICKHOUSE_NATIVE_PUBLISH` | compose | `127.0.0.1:9000:9000` | diagnostics only; loopback by default |
| `OBD_NODE_BASE_IMAGE` | compose build | `node:18-alpine` | may be changed to an approved registry mirror on hosts that cannot reach Docker Hub |
| `OBD_APP_IMAGE` | compose build | `obd-app:local` | shared image name for app and importer |
| `OBD_POSTGRES_IMAGE` | compose | `pgvector/pgvector:pg16` | may be changed to an approved registry mirror |
| `OBD_REDIS_IMAGE` | compose | `redis:7-alpine` | may be changed to an approved registry mirror |
| `OBD_CLICKHOUSE_IMAGE` | compose | `clickhouse/clickhouse-server:24.8` | may be changed to an approved registry mirror |
| `OBD_NGINX_IMAGE` | compose | `nginx:alpine` | may be changed to an approved registry mirror |

## 3. Security

| Variable | Required | Sensitive | Notes |
| --- | --- | --- | --- |
| `JWT_SECRET` | yes | yes | change before non-local deployment |
| `COOKIE_SECRET` | yes | yes | change before non-local deployment |
| `X_PROJECT_LOGIN_SHARED_SECRET` | X sidecar only | yes | shared with X API `OBD_PROJECT_SESSION_SECRET`; required by `POST /api/auth/x-project-session` |

Rotating these values forces users to authenticate again.

## 4. PostgreSQL

| Variable | Required | Default | Notes |
| --- | --- | --- | --- |
| `DATABASE_URL` | yes | `postgres://obd_user:obd_password_2026@postgres:5432/obd_db` | app connection string |
| `POSTGRES_USER` | yes | `obd_user` | must match compose if changed |
| `POSTGRES_PASSWORD` | yes | `obd_password_2026` | must match compose if changed |
| `POSTGRES_DB` | yes | `obd_db` | must match compose if changed |
| `POSTGRES_HOST` | yes | `postgres` | compose service name |
| `POSTGRES_PORT` | yes | `5432` | container port |

If `POSTGRES_PASSWORD` is changed, also update `DATABASE_URL`; compose reads the
same `.env.obd` values for the PostgreSQL container.

## 5. Redis

| Variable | Required | Default | Notes |
| --- | --- | --- | --- |
| `REDIS_HOST` | yes | `redis` | compose service name |
| `REDIS_PORT` | yes | `6379` | container port |

Redis has no password in the baseline compose file. Restrict host exposure in
production.

## 6. ClickHouse

| Variable | Required | Default | Notes |
| --- | --- | --- | --- |
| `CLICKHOUSE_HOST` | yes | `http://clickhouse:8123` | HTTP endpoint from app/importer containers |
| `CLICKHOUSE_USER` | yes | `default` | must match compose if changed |
| `CLICKHOUSE_PASSWORD` | yes | `obd_clickhouse_2026` | must match compose if changed |
| `CLICKHOUSE_DB` | yes | `obd_data` | database initialized by backend |
| `OBD_WATCH_DIR` | yes | `/app/data/obd` | CSV watcher directory |
| `OBD_IMPORT_STATE_FILE` | yes | `/app/data/obd/.import_state.json` | watcher state file |

Compose reads the same `.env.obd` value for the ClickHouse container.

## 7. Optional Casdoor

| Variable | Required | Default | Notes |
| --- | --- | --- | --- |
| `CASDOOR_ENDPOINT` | no | `http://casdoor:8000` | only used when Casdoor is enabled |
| `CASDOOR_CLIENT_ID` | no | empty | empty means local auth |
| `CASDOOR_CLIENT_SECRET` | no | empty | empty means local auth |
| `CASDOOR_ORG_NAME` | no | `obd` | optional Casdoor org |
| `CASDOOR_APP_NAME` | no | `obd` | optional Casdoor app |

## 8. Optional AI

These variables are optional and may remain empty for baseline startup:

- `OLLAMA_HOST`
- `AI_MODEL`
- `ROUTER_MODEL`
- `CODER_MODEL`
- `EMBEDDING_MODEL`
- `GEMINI_API_KEY`
- `DASHSCOPE_API_KEY`
- `LOCAL_LLM_BASE_URL`
- `LOCAL_LLM_MODEL`
- `LOCAL_LLM_API_KEY`
- `MOLTBOT_ENABLED`
- `MOLTBOT_GATEWAY_TOKEN`

## 9. Optional WeCom

These variables are optional:

- `WECOM_CORP_ID`
- `WECOM_AGENT_ID`
- `WECOM_SECRET`
- `WECOM_TOKEN`
- `WECOM_AES_KEY`

## 10. Production Rules

- change all default secrets and database passwords
- keep `.env.obd` out of Git
- keep `X_PROJECT_LOGIN_SHARED_SECRET` out of Git, docs, logs, screenshots, and chat
- keep database, Redis, and ClickHouse host ports bound to loopback unless a documented admin-network exception exists
- keep `SERVICE_NAME=obd` unless running an explicit development task
- document every new variable in this file and `.env.obd.example`
