# OBD Auth And Integrations

> Version: v1.0  
> Updated: 2026-05-21  
> Scope: authentication, permissions, and optional integration boundaries.

## 1. Baseline Auth

The baseline OBD deployment uses local authentication:

- user records live in local PostgreSQL table `users`
- refresh tokens live in `refresh_tokens`
- JWTs are signed with `JWT_SECRET`
- cookies and session helpers use `COOKIE_SECRET`

Authenticated API requests use:

```http
Authorization: Bearer <access_token>
```

## 2. Bootstrap

The standalone PostgreSQL init script seeds:

- `superadmin`, `admin`, and `user` roles
- default `dept-obd` department
- `enable_registration=true`

For production deployment:

1. Start with changed secrets in `.env.obd`.
2. Register the initial administrator through the local registration path.
3. Confirm the user has administrator permissions.
4. Disable open registration if public self-registration is not intended.

On the X production sidecar, open registration is disabled and local login pages
are not the user entry. X validates the x-obd user through Casdoor, then calls
OBD's trusted internal endpoint `POST /api/auth/x-project-session` to create the
OBD local session. The endpoint requires `X_PROJECT_LOGIN_SHARED_SECRET` and must
only be exposed through loopback or an equivalent private network boundary.

## 3. Permissions

Permissions are stored as text permission strings. Seeded role permissions are:

| Role | Seed Permission |
| --- | --- |
| `superadmin` | `*` |
| `admin` | `*` |
| `user` | `obd:view,obd:query` |

The frontend OBD menu uses the OBD access permission in the shared layout, while
the full-screen OBD route is `/obd/dashboard`.

## 4. Secret Rotation

Changing `JWT_SECRET` invalidates existing access tokens. Changing
`COOKIE_SECRET` can invalidate cookie-backed helpers. Rotate them during a
planned maintenance window and expect users to log in again.

Database passwords are defined in two places:

- container startup values in [docker-compose.yml](F:/OBD/docker-compose.yml)
- application connection values in [.env.obd](F:/OBD/.env.obd.example)

Change both sides together, then restart the stack.

## 5. Optional Casdoor

Casdoor is optional. Empty `CASDOOR_CLIENT_ID` and `CASDOOR_CLIENT_SECRET` keep
the system on local username/password auth.

If Casdoor is enabled, document the external Casdoor service, app name, org
name, callback URL, and secret-owner process in this project. Do not inherit
Casdoor configuration from OA by default.

## 5.1 X Project Login Sidecar Mode

When OBD runs under X production:

- `VITE_USE_X_PROJECT_LOGIN=true`
- `VITE_X_PROJECT_LOGIN_PATH=/obd`
- `X_PROJECT_LOGIN_SHARED_SECRET` must match X API `OBD_PROJECT_SESSION_SECRET`

The browser first authenticates through X `/api/auth/project-login`. After X
validates x-obd in Casdoor, X API calls OBD `POST /api/auth/x-project-session`
on the sidecar loopback route. OBD creates or updates the local user mapping,
signs OBD-owned access and refresh tokens, and returns the existing OBD session
shape to X. The browser stores `obd_token`, `obd_refresh_token`, and `obd_user`
and enters `/obd/dashboard`.

In this mode `/login`, `/register`, and unauthenticated protected routes redirect
to X `/obd`. Do not record the shared bridge secret, user password, access token,
refresh token, or browser storage values in docs, logs, screenshots, or chat.

## 6. Optional AI / LLM

AI variables are optional and empty values must not block baseline startup:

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

When enabled, AI failures should degrade the diagnosis feature rather than stop
the OBD dashboard, import worker, or health check.

## 7. Optional WeCom And Map Services

WeCom and external map services are optional integrations. A missing WeCom or
map credential must not prevent:

- Docker compose startup
- local login
- OBD CSV import
- `/api/health`
- `/obd/dashboard` shell rendering

Document any future required map keys in [.env.obd.example](F:/OBD/.env.obd.example)
and in [01_ENVIRONMENT_VARIABLES.md](F:/OBD/doc/reference/01_ENVIRONMENT_VARIABLES.md).
