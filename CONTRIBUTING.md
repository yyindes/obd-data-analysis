# Contributing

## Development Setup

```powershell
Copy-Item .env.obd.example .env.obd -Force
docker compose up -d --build
```

Default local endpoints:

- Web: `http://localhost:8081`
- API health: `http://localhost:8081/api/health`
- ClickHouse HTTP: `http://localhost:8123`
- PostgreSQL: `localhost:5433`

For frontend-only work:

```powershell
Set-Location client
npm install
npm run dev
```

For backend-only checks:

```powershell
Set-Location server
npm install
node --check index.js
```

## Pull Request Checklist

- Keep OBD independent from OA, INFRA, CASDOOR, and OPENCLAW startup chains.
- Update `.env.obd.example` and `doc/reference/01_ENVIRONMENT_VARIABLES.md`
  when adding or changing environment variables.
- Update API, schema, deployment, or import docs when the corresponding
  behavior changes.
- Do not include local data, uploads, backups, logs, secrets, or build outputs.
- Run the smallest relevant validation before opening a pull request.

## Documentation

Start with [README.md](README.md), then [doc/INDEX.md](doc/INDEX.md). The
project documentation is part of the deliverable, not a separate afterthought.
