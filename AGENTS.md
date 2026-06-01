# OBD Project Instructions

## Scope

`F:\OBD` is an independent heavy-duty diesel OBD data analysis project.
It is not part of the current OA production chain and must not inherit OA startup,
deployment, or environment assumptions unless a task explicitly requests an OA migration or comparison.

## Work Entry

- Work from `F:\OBD` for OBD-specific search, build, and edit tasks.
- Treat Git as the workspace root repository and scope commands with `-- OBD`.
- Read this file, then `F:\OBD\README.md`, then `F:\OBD\doc\INDEX.md`, then the matching topic document before code.

## Runtime

The default standalone runtime is:

- Node backend and built React frontend in one `obd` service
- Local PostgreSQL
- Local Redis
- Local ClickHouse
- OBD CSV importer watcher
- Local Nginx reverse proxy

Do not require `F:\INFRA`, `F:\CASDOOR`, `F:\OA`, or `F:\OPENCLAW` to start OBD.
Casdoor, OpenClaw, Ollama, and external map services are optional integrations.

## Documentation

If a change affects OBD startup, runtime dependencies, service boundaries, or developer workflow,
update this file, `F:\OBD\README.md`, or the matching document under `F:\OBD\doc` together with the code/config change.

Use these durable documentation targets:

- architecture and boundaries: `F:\OBD\doc\architecture`
- deployment, import, backup, monitoring, and troubleshooting: `F:\OBD\doc\operations`
- local development, validation, release, and code layout: `F:\OBD\doc\development`
- env vars, ports, endpoints, and schema reference: `F:\OBD\doc\reference`
- handoff-visible change history: `F:\OBD\doc\changelog\CHANGELOG.md`

When adding or changing env vars, update both `.env.obd.example` and
`F:\OBD\doc\reference\01_ENVIRONMENT_VARIABLES.md`.
When changing API routes, update `F:\OBD\doc\architecture\03_API_SURFACE.md`.
When changing PostgreSQL or ClickHouse schema, update
`F:\OBD\doc\architecture\02_DATA_MODEL.md` and
`F:\OBD\doc\reference\03_DATABASE_SCHEMA.md`.
