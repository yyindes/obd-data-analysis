# OBD Client - Standalone Frontend

> Version: v1.1  
> Updated: 2026-04-28  
> Role: `F:\OBD\client` is the frontend for the standalone OBD project.  
> Read order: [OBD README](F:/OBD/README.md), then this file.

## 1. Status

`F:\OBD\client` belongs to the standalone OBD project and is not part of the OA production frontend.

## 2. Boundary

- Do not use this frontend as truth for `F:\OA\client`.
- The OBD frontend calls this project's backend through `/api`.
- Production assets are built by the root Dockerfile.

## 3. Build

```powershell
Set-Location F:\OBD\client
npm install
npm run build
```
