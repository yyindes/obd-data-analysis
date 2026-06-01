# OBD Local Development

> Version: v1.0  
> Updated: 2026-04-28  
> Scope: local development workflow for `F:\OBD`.

## 1. Entry Rules

Work from the OBD root for OBD tasks:

```powershell
Set-Location F:\OBD
```

Read order:

1. [AGENTS.md](F:/OBD/AGENTS.md)
2. [README.md](F:/OBD/README.md)
3. [doc/INDEX.md](F:/OBD/doc/INDEX.md)
4. the topic document for the change

## 2. Full Stack

```powershell
Set-Location F:\OBD
Copy-Item .env.obd.example .env.obd -Force
docker compose up -d --build
```

Default entry:

- web: `http://localhost:8081`
- OBD page: `http://localhost:8081/obd/dashboard`
- API health: `http://localhost:8081/api/health`

## 3. Frontend Development

```powershell
Set-Location F:\OBD\client
npm install
npm run dev
```

The production compose image does not use the Vite dev server. Production assets
are built by the root [Dockerfile](F:/OBD/Dockerfile).

Run a production build before handing off frontend changes:

```powershell
npm run build
```

## 4. Backend Development

The standalone backend mode is:

```powershell
Set-Location F:\OBD\server
npm install --legacy-peer-deps
npm run start:obd
```

The backend expects PostgreSQL, Redis, and ClickHouse to be reachable. For most
local work, start the compose dependencies rather than pointing at OA services.

## 5. Import Development

CSV watcher entry:

```powershell
Set-Location F:\OBD\server
node services\obd-watcher\index.js
```

The compose service `obd-importer` runs the same watcher with
`OBD_WATCH_DIR=/app/data/obd`.

## 6. Git Scope

Git resolves to the workspace root. Scope commands to OBD:

```powershell
git -C F:\ status -- OBD
git -C F:\ diff -- OBD
```

Do not run broad workspace Git operations for OBD-only documentation or code
changes.
