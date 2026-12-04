# Public demo deployment

This guide deploys the existing read-only FastAPI reference application as a same-origin public demo. Replace every example hostname, user, and path for your server. A hostname such as `ra-devextreme-grid-demo.borsuk.co.uk` may be chosen by the operator, but no real host details are required by the repository.

## Prerequisites and layout

Install Node.js 22, pnpm 10.20, Python 3.13, UV, Nginx, and a supported method of obtaining TLS certificates. A simple layout is:

```text
/opt/ra-devextreme-grid-demo/
    backend/
/var/www/ra-devextreme-grid-demo/
    frontend/
/var/lib/ra-devextreme-grid-demo/
    demo.db
```

Run the API as an unprivileged service account that can read `/opt/.../backend` and write only its `/var/lib/...` database directory. Nginx reads the static frontend. Do not copy `.env`, a development database, `.venv`, test output, or repository credentials.

## Build the frontend

DevExtreme is commercial software. Supply the private DevExpress build licence through the secure environment or CI secret expected by DevExpress tooling. For example, source `${DEVEXPRESS_LICENSE}` from your secret manager and expose it to the build as `DevExpress_License`; never store its value in Git, an example file, shell history, or the deployment artifact.

```sh
pnpm install --frozen-lockfile
DevExpress_License="${DEVEXPRESS_LICENSE}" pnpm build:remote-fastapi
```

The output is `dist-remote-fastapi/`. Copy its contents to `/var/www/ra-devextreme-grid-demo/frontend/`. The normal production build needs no API environment variable and uses same-origin `/api`. `VITE_GRID_API_URL` remains an optional compile-time override for unusual deployments.

Generated browser-visible licence metadata may be present only as allowed by DevExpress's build tooling and licence terms. The private build credential remains secret regardless of what the tooling emits.

## Install and run the backend

Copy `examples/remote-fastapi/backend/app/`, `pyproject.toml`, `uv.lock`, and `.python-version` to `/opt/ra-devextreme-grid-demo/backend/`, then install locked dependencies on the server:

```sh
uv sync --locked --directory /opt/ra-devextreme-grid-demo/backend
```

Create the writable database directory and assign it to the service account. The generic runtime command is:

```sh
GRID_DATABASE_URL=sqlite:////var/lib/ra-devextreme-grid-demo/demo.db \
GRID_SEED_COUNT=500 \
uv run --directory /opt/ra-devextreme-grid-demo/backend --locked \
    uvicorn app.main:app --host 127.0.0.1 --port 8001
```

Keep Uvicorn on localhost behind Nginx. One process is sufficient for this small SQLite demo. Startup creates the schema and seeds **500 deterministic synthetic customers** when the database is empty. `GRID_SEED_COUNT` configures the seed size (1–100000); its application default and the example service setting are 500. The API exposes no create, update, or delete route.

Seeding happens only for an empty database. Updating the application, changing
`GRID_SEED_COUNT`, or restarting the service does not expand an existing 100-record
database. Use the database-switch procedure below when upgrading an older deployment.

Install the example systemd unit as a starting point, adapt its placeholder user and paths, then run `systemctl daemon-reload`, enable, and start it. `ProtectSystem=strict` and `ReadWritePaths` leave only the demo data directory writable. Keep `/docs`, `/openapi.json`, and `/api/health` proxied for developer documentation and monitoring. Do not enable FastAPI debug mode.

## Configure Nginx and HTTPS

Adapt `nginx.example.conf` inside the Nginx `http` context. The `/api/` location deliberately uses:

```nginx
location /api/ {
    proxy_pass http://127.0.0.1:8001;
}
```

Because `proxy_pass` has no URI and no trailing slash, Nginx forwards `/api/customers/grid` unchanged. Adding a slash after the upstream would strip `/api/` and break the backend route.

The example serves the Vite files with an SPA fallback, passes ordinary proxy headers, limits request bodies to 256 KiB, and uses 3-second connect plus 15-second send/read timeouts. The body limit is comfortably above normal grid JSON while stopping unbounded bodies before FastAPI parses them. The timeouts suit an interactive demo and avoid tying up connections for unusually slow requests.

The per-IP zone allows 10 requests per second with a burst of 30, which accommodates rapid filtering and group expansion while limiting simple abuse. Tune it from observed legitimate traffic and server capacity. This is coarse demo protection rather than an application quota.

Run `nginx -t` after installing the adapted configuration. Terminate TLS with existing Nginx/Certbot infrastructure or another trusted HTTPS layer. Certificate issuance and DNS changes are server operations outside this repository.

Production requests are same-origin, so no production CORS setting is needed. The application retains only its narrow localhost CORS policy for the separate Vite development server.

## Verify

After startup, check:

```sh
curl --fail https://demo.example.com/api/health
curl --fail https://demo.example.com/openapi.json
curl --fail -X POST https://demo.example.com/api/customers/grid \
    -H 'Content-Type: application/json' \
    --data '{"loadOptions":{"skip":0,"take":1,"requireTotalCount":true}}'
```

The health response is `{"status":"ok"}` and a fresh default database reports
`totalCount: 500`. Open the site and confirm paging, filtering, grouping, summaries,
the request inspector, project links, and SPA route reloads. Select **Infinite Remote
Customers** and scroll through its 50-record batches. Its footer shows the customer
count under Name. Infinite scrolling normally omits `totalCount`; the verification
request above explicitly requests it. Inspect the browser network panel to confirm
`/api/customers/grid` uses the page origin. `/docs` provides the documented request
and response examples.

Use ordinary Uvicorn/FastAPI and Nginx access/error logs. Retain or rotate them under the server operator's normal policy. The application does not intentionally log complete request bodies.

## Update an existing deployment to 500 records

An older deployment can still show 100 customers after its backend and frontend
have been updated, because startup preserves the existing database. Switch the
service to a fresh database file to seed 500 records while retaining the original
database and its SQLite sidecars.

The commands below use the example service and data directory from this guide.
Substitute your deployed service name and paths if different.

1. Check the installed unit and any existing overrides:

   ```sh
   sudo systemctl cat ra-devextreme-grid-demo
   ```

   Note the current `GRID_DATABASE_URL` for rollback. The new database must remain
   inside the service's writable data directory (`ReadWritePaths` in the example).

2. Choose a fresh filename, such as `demo-500.db`. If that file already exists,
   choose another name; an existing non-empty database will not be reseeded.
   Open a persistent systemd override:

   ```sh
   sudo systemctl edit ra-devextreme-grid-demo
   ```

   Add or update these settings in the override, preserving unrelated settings:

   ```ini
   [Service]
   Environment="GRID_DATABASE_URL=sqlite:////var/lib/ra-devextreme-grid-demo/demo-500.db"
   Environment="GRID_SEED_COUNT=500"
   ```

   Save and close the editor. The service account must have permission to create
   the new file in that directory.

3. Apply the override and restart the API:

   ```sh
   sudo systemctl daemon-reload
   sudo systemctl restart ra-devextreme-grid-demo
   sudo systemctl status ra-devextreme-grid-demo --no-pager
   ```

4. Verify the count, using your actual public hostname:

   ```sh
   curl --fail https://demo.example.com/api/customers/grid \
       -H 'Content-Type: application/json' \
       --data '{"loadOptions":{"skip":0,"take":1,"requireTotalCount":true}}'
   ```

   The response should include `"totalCount":500`. Refresh the browser; all four
   reference pages use the same customer dataset. No frontend rebuild or Nginx
   reload is required solely to switch databases.

If the count remains 100, check the effective environment and service logs:

```sh
sudo systemctl show ra-devextreme-grid-demo --property=Environment
sudo journalctl -u ra-devextreme-grid-demo -n 50 --no-pager
```

Confirm that the updated backend is installed, the service uses the new database
path and `GRID_SEED_COUNT=500`, and the chosen database was empty before startup.

To return to the original dataset, edit the override to restore the previous
`GRID_DATABASE_URL`, then run `daemon-reload` and restart the service again. Existing
records remain unchanged even if the seed count setting is still 500.

## Reset the deterministic database

For a fresh synthetic dataset later, repeat the database-switch procedure with
another unused filename. Keep the currently active database until the replacement
has been verified. Do not delete or recreate the database on ordinary restarts.

## Update, rollback, and artifacts

The manual GitHub Actions workflow packages `demo-artifact/frontend` and `demo-artifact/backend` without a database, virtual environment, tests, or secrets. Download and inspect it, back up the currently deployed frontend/backend directories, stop the API, install the new locked backend dependencies, replace the static files and backend source, start the API, and run the verification checks. Application updates preserve the configured database and its record count; use the separate database-switch procedure above to move an older dataset to 500 records. Reload Nginx only when its configuration changed.

To roll back, restore the previous frontend/backend files, run `uv sync --locked` for that backend lockfile, and restart the service. The schema is currently simple and seeded read-only; review future schema changes before reusing a newer database with older code.
