# Open Source Release Checklist

Use this checklist before uploading this project to GitHub.

## 1. Public Files To Keep

- Source code under `client/`, `server/`, `docker/`, and root config files
- `README.md`, `AGENTS.md`, `doc/`, `CONTRIBUTING.md`, `SECURITY.md`
- `.env.obd.example`
- `Dockerfile`, `docker-compose.yml`, `nginx-obd.conf`
- `package-lock.json` files, so installs are reproducible

## 2. Files To Exclude

Do not publish:

- `.env.obd` or any other real `.env*` file
- `server/token.txt`
- `server/data/`, `server/uploads/`, `server/backups/`, `server/logs/`,
  `server/tmp/`, or `server/vector_db/`
- `client/dist/`, `node_modules/`, `test-results/`, `output/`, and logs
- production CSV/T-BOX data, uploaded documents, database dumps, or vector data

The root `.gitignore` is configured for these exclusions.

## 3. Local Verification

```powershell
docker compose config

Set-Location client
npm install
npm run build

Set-Location ..\server
npm install
node --check index.js
```

If Docker is available, also smoke test:

```powershell
Set-Location F:\OBD
Copy-Item .env.obd.example .env.obd -Force
docker compose up -d --build
Invoke-WebRequest http://localhost:8081/api/health
```

## 4. GitHub Upload

From a clean copy of this directory:

```powershell
git init
git add .
git status --short
git commit -m "Initial open source release"
git branch -M main
git remote add origin https://github.com/<owner>/<repo>.git
git push -u origin main
```

Inspect `git status --short` before committing. If any real data, secret, log,
or build output appears, stop and update `.gitignore` before publishing.
