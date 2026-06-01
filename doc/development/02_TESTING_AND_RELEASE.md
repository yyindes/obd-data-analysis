# OBD Testing And Release

> Version: v1.0  
> Updated: 2026-04-28  
> Scope: validation checklist for OBD changes and releases.

## 1. Documentation-Only Changes

Run link/path sanity checks:

```powershell
Set-Location F:\OBD
Get-ChildItem .\doc -Recurse -File
rg -n "F:/OBD/doc|doc/" README.md AGENTS.md doc
```

If a document changes deployment, startup, or env behavior, update
[README.md](F:/OBD/README.md), [AGENTS.md](F:/OBD/AGENTS.md), and
[doc/INDEX.md](F:/OBD/doc/INDEX.md) together.

## 2. Backend Changes

Run targeted syntax checks for changed files. Common baseline checks:

```powershell
node --check F:\OBD\server\index.js
node --check F:\OBD\server\routes\auth.js
node --check F:\OBD\server\routes\obd.js
node --check F:\OBD\server\services\clickhouse.js
node --check F:\OBD\server\services\obd-watcher\index.js
```

Dependency install smoke:

```powershell
Set-Location F:\OBD\server
npm ci --legacy-peer-deps --ignore-scripts --dry-run
```

## 3. Frontend Changes

```powershell
Set-Location F:\OBD\client
npm install
npm run build
```

The current client build may emit bundle-size warnings. Treat build failure,
route errors, or missing OBD dashboard assets as blockers.

## 4. Compose Release Smoke

When Docker is available:

```powershell
Set-Location F:\OBD
docker compose config
docker compose up -d --build
docker compose ps
Invoke-WebRequest http://localhost:8081/api/health
Invoke-WebRequest http://localhost:8081/api/health/deep
```

Check logs:

```powershell
docker compose logs --tail=100 obd
docker compose logs --tail=100 obd-importer
```

## 5. Import Smoke

For import behavior changes:

1. place a small `.csv` file in `F:\OBD\server\data\obd`
2. watch `docker compose logs -f obd-importer`
3. verify ClickHouse row counts

```powershell
docker compose exec clickhouse clickhouse-client --password obd_clickhouse_2026 --query "SELECT count() FROM obd_data.obd_raw_data"
docker compose exec clickhouse clickhouse-client --password obd_clickhouse_2026 --query "SELECT count() FROM obd_data.obd_clean_data"
```

## 6. Release Notes

Update [CHANGELOG.md](F:/OBD/doc/changelog/CHANGELOG.md) when a change affects:

- startup or deployment
- runtime dependencies
- data import behavior
- database schema
- auth or integration behavior
- API surface
- recovery or operational procedures
