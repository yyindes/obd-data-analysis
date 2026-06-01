# Security Policy

## Supported Versions

The `main` branch is the only supported development line for public security
reports unless a maintainer publishes a separate release branch.

## Reporting a Vulnerability

Please do not open a public issue for a suspected vulnerability.

Send a private report to the project maintainer with:

- affected version or commit
- reproduction steps
- expected and observed behavior
- relevant logs with secrets removed
- impact assessment, if known

## Sensitive Data

Do not commit production `.env.obd` files, JWT secrets, database passwords,
CSV/T-BOX source data, uploaded files, vector databases, backups, or runtime
logs. Use `.env.obd.example` as the public configuration template.

Before publishing a fork or release archive, run the checklist in
[OPEN_SOURCE_RELEASE.md](OPEN_SOURCE_RELEASE.md).
