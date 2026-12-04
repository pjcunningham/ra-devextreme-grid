# FastAPI Reference Backend & Browser Example for `ra-devextreme-grid`

This **FastAPI + SQLModel**, **UV**-managed reference implementation and dedicated **React-Admin + Vite** frontend demonstrate real end-to-end browser integration for `DatagridDXRemote` / `dataProvider.getGrid()`.

It demonstrates flat paging, native infinite scrolling, ordered multi-column sorting, secure filtering, complete remote group trees, lazy remote group paging, group/total summaries, current-scope group counts, date-only transport, HTTP 422 display, and native loading panels over real HTTP with development CORS.

The same source is also deployment-ready as the public live demo. Its production Vite build uses same-origin `/api`, while local Vite development continues to call `http://127.0.0.1:8000/api`. See the [generic Nginx/systemd deployment guide](./deploy/README.md). No Vite development server is used in production.

Every page identifies the running grid as a real `DatagridDXRemote` instance and visibly states that all demo data is synthetic. Project, source, npm, and Sponsors links are included above the grid. A collapsed request inspector shows the latest browser-generated `getGrid()` load options without credentials, headers, or server data.

See the [Phase 7B report](../../docs/phase-7b-report.md) for complete browser architecture, captured request payloads, and test results.

See the [Phase 8A report](../../docs/phase-8a-report.md) for current summary contracts, executed SQL, browser footer evidence and verification results.

See the [Phase 8B report](../../docs/phase-8b-report.md) for native grouping probes, SQL query-count evidence and the separately registered **Grouped Remote Customers** browser page at `/#/grouped-remote-customers`.

See the [Phase 8C report](../../docs/phase-8c-report.md) for lazy native requests, SQL efficiency, fresh-server evidence and **Group-Paged Remote Customers** at `/#/group-paged-remote-customers`.

### Frontend visual layout preferences

The flat page uses `layoutPreferenceKey="example.customers.remote.layout"`; the group-paged page uses the separate `example.customers.groupPaged.layout` key. Hide/show columns with Column Chooser; the flat page also supports native drag reordering, resizing, fixing and adaptive hiding. Reload to restore saved visual layout through the normal React-Admin Store.

Filters, sort, paging, interactive grouping and expansion are **not** restored by Phase 9A. They start from application defaults after reload. Adaptive temporary hiding is not saved as user visibility. See the root [Visual Layout Persistence](../../README.md#visual-layout-persistence) documentation for custom Stores, compatible shared keys and `useRemoveFromStore` reset behavior. No backend/wire changes are involved.

## Running the Real Browser Example

Running the full browser example requires two terminal windows:

### Terminal 1: FastAPI Reference Backend

```sh
uv run --directory examples/remote-fastapi/backend \
    uvicorn app.main:app \
    --host 127.0.0.1 \
    --port 8000
```

The server listens at `http://127.0.0.1:8000`. First startup creates `backend/data/customers.db` and seeds **500 synthetic customer records** if the database is empty. `GRID_SEED_COUNT` overrides the count (1–100000). Existing databases are left unchanged.

### Infinite Remote Customers

Choose **Infinite Remote Customers** in the menu, or open
`http://127.0.0.1:5174/#/infinite-remote-customers`. The grid fills most of the browser
height and fetches batches of 50 as you scroll inside it. Filtering and multi-column
sorting reset the result set and scroll position. The footer count and average age
refer to the complete filtered dataset, not just fetched rows. The request inspector
shows advancing `skip` values and `requireTotalCount: false`. Native rendering is
virtualised, so the number of DOM rows is not the number of records fetched.

The page uses the same `/api/customers/grid` endpoint as the other examples, with
its own `example.customers.infiniteRemote.layout` preference key. Grouping is not
enabled. A next-batch failure keeps previously loaded rows available and displays
an explicit **Reload results** action. No new data-provider method is required.

If your existing database contains 100 records, create a separate fresh demo database
without replacing it. For example, in PowerShell before starting the backend:

```powershell
$env:GRID_DATABASE_URL = 'sqlite:///data/customers-infinite-demo.db'
$env:GRID_SEED_COUNT = '500'
uv run --directory examples/remote-fastapi/backend uvicorn app.main:app --host 127.0.0.1 --port 8000
```

Use a new filename if that database already exists; startup never tops up or resets
an existing dataset. Restart the backend to apply environment changes. The frontend
continues to use port 5174 and the normal API URL. The seed setting applies to the
shared customer dataset used by all four reference pages.

### Terminal 2: Dedicated React-Admin Frontend

```sh
pnpm dev:remote-fastapi
```

The frontend launches at `http://127.0.0.1:5174` (with `--strictPort`). Open your browser to:

```text
http://127.0.0.1:5174
```

> **Note on DevExtreme Trial / Evaluation**: DevExtreme will output standard evaluation/license warnings in the browser console if a commercial license key is not supplied. These are benign and do not impair functionality.

### Production frontend build

```sh
pnpm build:remote-fastapi
node scripts/verify-demo-build.mjs
```

The build is written to `dist-remote-fastapi/`. With no `VITE_GRID_API_URL` override, production requests use `/api/customers/grid` on the frontend origin. Development mode defaults to `http://127.0.0.1:8000/api/customers/grid`; an explicit `VITE_GRID_API_URL` replaces the API base in either mode.

The private DevExpress build licence must be supplied through secure environment or CI secrets according to DevExpress tooling. Do not commit it to this repository or an `.env` file. The deployment guide uses `${DEVEXPRESS_LICENSE}` only as a secret-manager placeholder.

## Running Automated End-to-End Tests

The conventional browser suite covers flat/total-summary regressions, complete-tree
grouping, group paging, and layout persistence with deterministic 100-record fixtures.
The remote infinite suite uses a separate disposable 500-record database.

```sh
# Install Chromium browser binaries (first-time only)
pnpm exec playwright install chromium

# Run the Playwright test suite
pnpm test:e2e

# Remote infinite scrolling, isolated FastAPI/Vite on ports 8002/5178:
pnpm test:e2e:remote-infinite

# Run with headed browser window
pnpm test:e2e:headed
```

Playwright coordinates the dual-server lifecycle (FastAPI on 8000 and Vite on 5174) and configures the browser in the `Asia/Tokyo` timezone to definitively verify date-only transport normalization.

## Development CORS Configuration

The reference backend configures FastAPI `CORSMiddleware` with strictly scoped origins:

- **Allowed Origins**: `http://127.0.0.1:5174`, `http://localhost:5174`
- **Allowed HTTP Methods**: `POST`, `OPTIONS`
- **Allowed Headers**: `Content-Type`
- **Credentials**: Disabled (`allow_credentials=False`)
- **Wildcards**: Strictly forbidden (`*` is not used)

> **Important**: This CORS policy is strictly designed for local development of this example. Production systems must configure CORS according to their own deployment topology, authentication mechanism, and security policies.

## Getting Started (Backend Development & Unit Tests)

Requires [UV](https://github.com/astral-sh/uv) (v0.5+) and Python 3.13+ (UV can provision Python).

```sh
cd examples/remote-fastapi/backend
uv sync --locked
uv run uvicorn app.main:app --reload
```

The server listens at `http://127.0.0.1:8000`; interactive OpenAPI documentation is at `/docs`. First startup creates `backend/data/customers.db` and seeds 500 customers if empty (configurable via `GRID_SEED_COUNT`). Tests use isolated SQLite engines with explicit fixture sizes and do not alter this database.

For a production-like localhost process behind Nginx:

```sh
GRID_DATABASE_URL=sqlite:////var/lib/ra-devextreme-grid-demo/demo.db \
uv run --directory examples/remote-fastapi/backend --locked \
    uvicorn app.main:app --host 127.0.0.1 --port 8001
```

`GET /api/health` returns only `{"status":"ok"}`. `/docs` and `/openapi.json` remain available for this developer demo. Production does not enable FastAPI debug mode and relies on ordinary Uvicorn/FastAPI and Nginx logging.

```sh
uv run pytest
uv run ruff check .
uv run ruff format --check .
```

## Query Pipeline and Wire Contract

```text
DevExtreme native filter (possibly containing Date objects)
  -> application getGrid transport normalizes known DATE operands
  -> JSON POST /api/customers/grid
  -> Pydantic GridRequest (extra="forbid")
  -> validate ordered sorts + compile filter once using shared field registry
  -> one SQLAlchemy WHERE expression
       -> filtered COUNT when requested
       -> Customer SELECT -> ORDER BY -> OFFSET -> LIMIT
  -> { data, totalCount?, summary?, groupCount? }
```

- Request envelope stays `{ "loadOptions": { ... } }`. Supported properties include `skip`, `take`, `requireTotalCount`, `sort`, `filter`, `totalSummary`, `group`, `groupSummary`, `requireGroupCount`, and optional `groupPagingContext`.
- TypeScript remains `filter?: unknown[] | null`; Python remains `filter: list[JsonValue] | None`. The generic adapter preserves native expressions; the backend performs semantic validation. No new endpoint or managed-filter suffix DSL.
- For **flat requests**, omitted/null `skip` defaults to 0 and omitted/null `take` to 20. `skip >= 0`, `1 <= take <= 100`; existing validation is unchanged. **Complete-tree grouped requests omit both paging fields**. Lazy group/leaf requests use strict explicit bounds and native omission rules described below.
- Sort descriptors are ordered `{ "selector": "company", "desc": false }` entries. Default order is `id ASC`; append `id ASC` when no explicit ID sort exists. Explicit `id DESC` remains respected.
- A separate `totalCount` query runs only for `requireTotalCount: true`. Otherwise `totalCount` is omitted, not null. A requested count summary still computes its aggregate even when `requireTotalCount` is false. Record nulls such as `age: null` remain present.
- Sorting and filtering validate before either query executes. The same compiled expression object is reused for count and data; no in-memory post-page filtering.

### API dialect and count metadata

`POST /api/customers/grid` implements a **custom JSON query API aligned with
DevExtreme load options**, exposed through the application's `getGrid()` provider.
It is not OData or the React-Admin Simple REST provider dialect. The provider reads
metadata from the JSON response; this endpoint does not depend on `X-Total-Count`
or `Content-Range` headers.

React-Admin's provider interface and an HTTP wire protocol are separate contracts.
If another application uses a standard REST provider, its endpoint shape, query
parameters and count/header conventions must match that provider. Adding a count
header alone does not make this grid endpoint compatible with that dialect.

| Response property    | Meaning                                                                              | Returned when                                  |
| -------------------- | ------------------------------------------------------------------------------------ | ---------------------------------------------- |
| `data`               | Requested records, or native group nodes for grouped queries                         | Always                                         |
| `totalCount`         | Matching record count before paging; includes current request filters/parent scope   | `requireTotalCount: true`                      |
| `summary`            | Aggregates for the complete filtered result, in `totalSummary` descriptor order      | `totalSummary` is requested                    |
| `groupCount`         | Group count at the requested grouping level/filter/parent scope, before group paging | `requireGroupCount: true` with an active group |
| Group node `count`   | Number of records belonging to that group                                            | Collapsed group-paging nodes                   |
| Group node `summary` | Aggregates for that group, in `groupSummary` descriptor order                        | Group summaries are requested                  |

With lazy group paging, `summary` uses the global user filter in
`groupPagingContext.filter`; the current request's filter can additionally restrict
a particular parent group. `totalCount` and `groupCount` follow that current scope.
The [group-paging contract](#remote-group-paging-phase-8c) below describes the wire details.

### Paginated and infinite request examples

The same endpoint supports these patterns:

**Paginated list** — request a matching-record count alongside the page:

```json
{ "loadOptions": { "skip": 0, "take": 50, "requireTotalCount": true } }
```

The response contains `data` and `totalCount`. For the unfiltered fresh demo,
`totalCount` is 500, regardless of how many rows are in that particular page.

**Initial infinite batch** — request global summaries without pagination totals:

```json
{
  "loadOptions": {
    "skip": 0,
    "take": 50,
    "requireTotalCount": false,
    "totalSummary": [
      { "selector": "id", "summaryType": "count" },
      { "selector": "age", "summaryType": "avg" }
    ]
  }
}
```

The response contains `data` and `summary`, for example
`summary: [500, 41.88317757009346]`. Entry zero is the customer count, entry one is
average age; their meaning comes from the requested descriptor order. There is no
`totalCount` property, even though the count summary is available for the footer.

**Subsequent infinite batch** — retrieve the next records without repeating summaries:

```json
{ "loadOptions": { "skip": 50, "take": 50, "requireTotalCount": false } }
```

The response contains only `data`. DevExtreme retains the previously fetched
summaries and requests updated ones when its query changes. It does not need an
exact total to fetch more rows. A short batch establishes the end of the list; an
exact page-size multiple can require one final empty batch. A missing `totalCount`
on these responses is expected, not an indication of a missing HTTP header.

All counts and summaries describe matching data before paging, rather than the
current page or the rows rendered in the browser. Dates use `YYYY-MM-DD`; invalid
selectors, filters and load options return HTTP 422 with a `detail` array.

### Interactive OpenAPI documentation

Open `http://127.0.0.1:8000/docs` and expand **Customer grid → Query customers with
DevExtreme load options**. The request and response example selectors include:

- `paginated`: records with a requested `totalCount`.
- `infiniteInitial`: records with ordered global summaries, without `totalCount`.
- `infiniteContinuation`: a later batch containing records only.

These complete examples use one-record batches for readability and assume the
fresh 500-record dataset. The generated schema at `/openapi.json` also describes
the individual count and summary properties. Restart the backend after updating
its source to refresh the interactive documentation.

## Supported Filter Grammar

```text
condition := [selector, value] | [selector, operator, value]
not       := ["!", expression]
group     := [expression]
           | [expression, "and", expression, ...]
           | [expression, "or", expression, ...]
           | [expression, expression, ...]
```

Top-level `null`, `[]`, or an absent filter means no WHERE clause. Nested empty arrays are invalid. Single-child wrappers are supported and count toward complexity limits.

Two-item conditions use native equality shorthand **by length**, not by inspecting the second item: `["country", "UK"]`, `["active", true]`, and `["age", null]` mean equality. `["country", "="]` means country equals the literal string `"="`; `["!", ["country", "="]]` is also valid. One-item conditions and extra operands reject.

Adjacent child expressions imply `and`. Explicit and implicit AND may coexist. Each group level must use only AND or only OR; nest different connectors explicitly. Flat `A and B or C` and `A B or C` reject, matching native DevExtreme `E4019`. Only exact lowercase `and`, `or`, and unary `!` are accepted. Leading/trailing/repeated connectors, scalar children, malformed NOT and custom structures reject.

### Operators by Type

| Operator      | String | Integer | Boolean | Date |
| ------------- | ------ | ------- | ------- | ---- |
| `=`           | Yes    | Yes     | Yes     | Yes  |
| `<>`          | Yes    | Yes     | Yes     | Yes  |
| `>`           | No     | Yes     | No      | Yes  |
| `>=`          | No     | Yes     | No      | Yes  |
| `<`           | No     | Yes     | No      | Yes  |
| `<=`          | No     | Yes     | No      | Yes  |
| `contains`    | Yes    | No      | No      | No   |
| `notcontains` | Yes    | No      | No      | No   |
| `startswith`  | Yes    | No      | No      | No   |
| `endswith`    | Yes    | No      | No      | No   |

No direct `between`: DevExtreme 26.1.4 numeric Filter Row ranges arrive as `>= lower AND <= upper`; date ranges arrive with an exclusive next-day upper bound. These native comparisons are supported without changing their boundaries. `anyof`, `noneof`, `LIKE`, `ILIKE`, `REGEXP`, `IN`, `EXEC`, `contains_raw`, and all unknown/custom operators reject.

### Shared Field Registry and Values

`app/grid/fields.py` defines immutable `GridField(expression, value_type, sortable, filterable, nullable)` metadata. Both sort and filter use this explicit registry; all eight current fields are sortable and filterable.

| Fields                               | Type    | Nullable                   |
| ------------------------------------ | ------- | -------------------------- |
| `id`                                 | INTEGER | No (persisted primary key) |
| `name`, `company`, `city`, `country` | STRING  | No                         |
| `active`                             | BOOLEAN | No                         |
| `age`                                | INTEGER | Yes                        |
| `joined_on`                          | DATE    | No                         |

- Strings must be actual JSON strings; no stringification of objects or numbers.
- Integers must be actual JSON integers in `[-2^63, 2^63-1]`. Booleans, floats (including `30.0`), and numeric strings reject.
- Booleans must be actual JSON `true`/`false`, not `0`, `1`, or strings. Native numeric/Boolean Filter Row values already have these types.
- Dates must be exact ASCII `YYYY-MM-DD` and valid calendar dates (years 0001–9999). They are parsed to Python `date` before SQL construction. Timestamps, offsets, non-padded dates, whitespace and impossible dates reject.
- Null is allowed only with `=` / `<>` on nullable fields. `["age", "=", null]` compiles to `IS NULL`; `["age", "<>", null]` to `IS NOT NULL`. Other null operations and null on non-nullable fields reject.

Selectors determine SQL structure and therefore come **only** from registered expressions. Unknown, dotted, dunder, SQL-looking and managed suffix selectors such as `name_q` / `age_gte` reject rather than being sanitized or traversed.

### NULL and NOT: Deliberate Restrictions

Ordinary nullable comparisons use SQL semantics. In particular, `age <> 30` **excludes NULL**, whereas DevExtreme's local ArrayStore includes it. This is an intentional difference, not a parity guarantee.

Unary NOT works over non-nullable fields and nested groups. However, the compiler conservatively rejects NOT over **any subtree referencing nullable `age`**, including null checks, double negation and apparently guarded cases. DevExtreme negates two-valued JavaScript results; SQL can produce UNKNOWN. For ages `[null, 30, 40, 20]`, native `NOT(age > 30)` includes the null row; ordinary SQL would not. The compiler does not attempt null-complement rewrites or logical proofs, even for special cases that could be safe.

### String Case, Binding and Literal Wildcards

All six string operators are intentionally case-insensitive. Equality/inequality compare `lower(column)` against `lower(bound_value)`; searches use SQLAlchemy `icontains`, `istartswith`, and `iendswith` with `autoescape=True`. `notcontains` negates escaped contains.

User text `%`, `_`, and the escape character `/` are literal search data, not wildcard syntax. Quotes and SQL-looking values are bound parameters and cannot choose SQL structure. There is no client-built SQL text, dynamic `.op()`, model traversal, `eval`, or `exec`.

Native ArrayStore and SQLite agree for the tested ASCII examples. **SQLite `lower()` is not full Unicode case folding.** Production applications should select appropriate collations, PostgreSQL `citext`, provider-specific operators and matching indexes. `lower(column)` can reduce ordinary-index usefulness; this example adds no database-specific optimization.

### Limits and Errors

| Limit                      | Value | Accounting                                            |
| -------------------------- | ----- | ----------------------------------------------------- |
| `MAX_FILTER_DEPTH`         | 16    | Root depth 1; each nested expression array increments |
| `MAX_FILTER_NODES`         | 200   | Every condition, NOT and group/wrapper counts once    |
| `MAX_FILTER_STRING_LENGTH` | 1024  | Characters per individual string value                |

Connectors and scalar operands are not separate nodes. Budgets are checked before compiling the next node, not by catching `RecursionError`. The bounds accommodate ordinary admin filters while limiting generated clauses/binds. **These are compiler limits, not an HTTP body-size guarantee**: JSON/Pydantic parsing happens first. Deployments need upstream body-size limits, request/query timeouts and appropriate access controls.

Deliberate semantic validation failures use the existing HTTP 422 envelope, for example:

```json
{
  "detail": [
    {
      "msg": "Unary NOT is not supported for nullable field 'age' because DevExtreme and SQL NULL semantics differ.",
      "type": "grid_query_error"
    }
  ]
}
```

Other examples: `Unknown filter selector: 'password_hash'`, invalid date (expected `YYYY-MM-DD`), unsupported operator/type, trailing connector or exceeded budget. Errors do not expose compiled SQL, connections or stack traces. Pydantic structural errors retain their normal 422 shape; unexpected database/programming exceptions are not blanket-converted to validation errors.

## Successful Curl Examples

The following POSIX-shell examples use seeded values (in PowerShell, use `Invoke-RestMethod` with `ConvertTo-Json -Depth 30`, or adapt quoting for `curl.exe`). Results below were verified against isolated copies of the 100-row seed; a locally modified database can differ.

```sh
curl -X POST http://127.0.0.1:8000/api/customers/grid \
  -H 'Content-Type: application/json' \
  -d '{"loadOptions":{"skip":0,"take":5,"requireTotalCount":true,"filter":["country","=","UK"]}}'
```

Returns five Customer records with IDs `[8,18,28,38,48]` and **`totalCount: 10`**, not 100 or 5.

```sh
curl -X POST http://127.0.0.1:8000/api/customers/grid \
  -H 'Content-Type: application/json' \
  -d '{"loadOptions":{"take":20,"requireTotalCount":true,"filter":[["active","=",true],"and",[["country","=","UK"],"or",["country","=","France"]]]}}'
```

Returns IDs `[7,8,18,27,28,38,47,48,58,67,68,78,87,88,98]`, **`totalCount: 15`**.

Combined filter, multi-sort and paging:

```json
{
  "loadOptions": {
    "skip": 5,
    "take": 5,
    "requireTotalCount": true,
    "filter": [["active", "=", true], "and", ["country", "=", "UK"]],
    "sort": [
      { "selector": "company", "desc": false },
      { "selector": "name", "desc": true }
    ]
  }
}
```

Returns IDs `[48,18,58,78,38]`, **`totalCount: 10`**, identically on repeated requests. Seeded UK customers share one company; additional automated fixtures vary both sort keys and include ties to prove sort precedence and ID tie-breaking.

## React-Admin DataProvider Integration

The dedicated `frontend/` example provides browser-to-FastAPI wiring and development CORS as described above; the basic example still uses its in-memory provider. The snippet below is application transport guidance. The non-grid methods in `baseDataProvider` must point at real application endpoints; this backend implements only the read-only grid endpoint.

Copy/use the example-local [date helper](./dateOnlyFilter.ts) alongside your provider (it is **not** an npm package export):

```typescript
import simpleRestProvider from 'ra-data-simple-rest';
import type { DatagridDXDataProvider, GetGridLoadOptions } from 'ra-devextreme-grid';
import { normalizeDateOnlyFilter } from './dateOnlyFilter';

const baseDataProvider = simpleRestProvider('http://127.0.0.1:8000/api');

export const dataProvider: DatagridDXDataProvider = {
  ...baseDataProvider,

  async getGrid(resource: string, { loadOptions }: { loadOptions: GetGridLoadOptions }) {
    const endpointMap: Record<string, string> = {
      customers: 'http://127.0.0.1:8000/api/customers/grid',
      'remote-customers': 'http://127.0.0.1:8000/api/customers/grid',
    };
    const targetUrl = endpointMap[resource];
    if (!targetUrl) throw new Error(`Unsupported grid resource: ${resource}`);

    const response = await fetch(targetUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        loadOptions: {
          ...loadOptions,
          filter: normalizeDateOnlyFilter(loadOptions.filter),
        },
      }),
    });
    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(
        errorData.detail?.[0]?.msg || `Grid request failed with status ${response.status}`
      );
    }
    return response.json();
  },
};
```

### Date Handling Boundary: Calendar Date, Not Instant

The installed DevExtreme **26.1.4** DataGrid sends **Date objects** for date Filter Row conditions. `normalizeLoadOptions()` preserves the filter reference, so the DataProvider sees those same objects. Ordinary `JSON.stringify(Date)` emits a **UTC timestamp**, not a date-only string. For example, Tokyo local midnight January 15 serializes as `2024-01-14T15:00:00.000Z`: truncating it would select the wrong date.

```text
DevExtreme Date
  -> application transport normalizes known joined_on DATE operands
  -> "YYYY-MM-DD"
  -> FastAPI parses Python date
  -> SQL DATE comparison
```

`normalizeDateOnlyFilter()` non-mutatingly traverses native expression arrays, converts only direct `joined_on` Date operands using **local** `getFullYear()`, `getMonth()`, `getDate()` components, and validates Date validity and years 0001–9999. Shorthand, groups and NOT retain their shape. Existing strings and unrelated fields are untouched; timestamp strings still reach backend rejection. Unsupported grammar is not rewritten into supported expressions.

Normalize **before** `JSON.stringify()`, not by truncating UTC timestamps or relying on a JSON replacer after `Date.toJSON()`. Never use `toISOString().slice(0, 10)` for this DATE contract. The application's intended calendar must match the local components of its Date values.

Native day comparisons for a January 15, 2024 Filter Row input are:

| Operation               | Native bounds (shown after date-only normalization) |
| ----------------------- | --------------------------------------------------- |
| `=`                     | `>= 2024-01-15 AND < 2024-01-16`                    |
| `<>`                    | `< 2024-01-15 OR >= 2024-01-16`                     |
| `>`                     | `>= 2024-01-16`                                     |
| `>=`                    | `>= 2024-01-15`                                     |
| `<`                     | `< 2024-01-15`                                      |
| `<=`                    | `< 2024-01-16`                                      |
| `between` January 15–17 | `>= 2024-01-15 AND < 2024-01-18`                    |

Preserve these operators and exclusive next-day bounds exactly. Do not expand dates again on the server. SQL DATE `joined_on` accepts only `YYYY-MM-DD`; **full timestamps reject** rather than being truncated or implicitly converted. Future DATETIME/timestamp fields require separate, explicit wire semantics. The generic npm package must not guess what a field means.

## Limitations and Next Phases

- No `anyof`/`noneof`, direct `between`, Header Filter distinct values, Search Panel, Filter Builder UI enablement, group intervals, sort-by-group-summary, relationships, editing or state persistence.
- No authentication/RBAC, arbitrary-resource framework or Python package extraction. CORS is local-development only; add deployment/access controls in your application.
- SQLite Unicode/collation limitations, ordinary nullable inequality differences, conservative nullable NOT, and application-local date semantics are intentional qualifications to native parity.
- **Phase 7B**, **Phase 8A**, **Phase 8B**, and **Phase 8C — Remote Group Paging** are implemented. Original Phase 8 advanced remote operations is complete within the documented scope; Phase 9 state persistence is next, not implemented.
- Large integer sums retain SQLite overflow and JavaScript numeric precision limits. No Decimal/bigint/stringified-number contract is introduced.

## Remote Total Summaries (Phase 8A)

Remote summary calculation supports built-in server summary types only. Use native components; formatting stays in the browser:

```tsx
import { Summary, TotalItem } from 'devextreme-react/data-grid';

<DatagridDXRemote resource="customers" cacheEnabled={false}>
  {/* Existing native columns */}
  <Summary>
    <TotalItem column="id" summaryType="count" displayFormat="Customers: {0}" />
    <TotalItem
      column="age"
      summaryType="avg"
      displayFormat="Average age: {0}"
      valueFormat={{ type: 'fixedPoint', precision: 2 }}
    />
    <TotalItem column="age" summaryType="min" displayFormat="Minimum age: {0}" />
    <TotalItem column="age" summaryType="max" displayFormat="Maximum age: {0}" />
  </Summary>
</DatagridDXRemote>;
```

The equivalent safe `summary={{ totalItems: [...] }}` prop is supported, as are group items in Phase 8B. Resolved native options are validated before initial loading, when summary options change, and before subsequent loads. `calculateCustomSummary`, custom/unknown types, editing recalculation, function selectors and `skipEmptyValues={false}` are unsupported; harmless `customizeText`/formatting callbacks remain allowed. Native JSX is broadly typed, so runtime validation is essential.

### Ordered wire contract

```json
{
  "loadOptions": {
    "take": 5,
    "requireTotalCount": true,
    "filter": ["country", "=", "UK"],
    "totalSummary": [
      { "selector": "id", "summaryType": "count" },
      { "selector": "age", "summaryType": "avg" },
      { "selector": "age", "summaryType": "min" },
      { "selector": "age", "summaryType": "max" }
    ]
  }
}
```

For the UK seed subset, the response contains five customer records, `totalCount: 10`, and `summary: [10, 41.375, 22, 62]`. These are totals for all ten matching rows, not the five visible rows. Sorting, page size, and page index do not affect them. Clearing the filter restores the complete dataset totals.

`summary[i]` corresponds to `totalSummary[i]`; duplicates retain separate positions. Do not return selector-keyed objects or formatted strings. The generic adapter permits JSON scalar strings/booleans/null and finite numbers, but this backend currently produces numeric/null aggregate values. It requires exact response length, rejects holes and non-JSON-safe values, and rejects unsolicited summaries.

Native grids emit descriptor arrays containing only `selector` and `summaryType`. The adapter also normalizes the public native single-object form to an array before transport. The HTTP model accepts arrays only. `count` may omit `selector` (e.g. a native item with only `showInColumn`); never invent a selector. Supplied selectors must be nonblank strings even for count. Extra fields, missing/custom/unknown types and explicit null selectors reject. Inactive absent/null/empty collections omit the response `summary` property.

Both sides enforce `MAX_SUMMARY_ITEMS = 32`, a modest expression-cost bound above the example's four items; duplicates consume slots. Valid selector text is not sanitized: unknown, dotted, dunder and SQL-looking names fail closed through the shared registry. Normal caching may omit `totalSummary` on page loads and retain prior footers. This example uses `cacheEnabled={false}`, so paging/sorting request summaries again.

### Capabilities and NULL semantics

| Field type | Fields                               | count | sum | avg | min | max |
| ---------- | ------------------------------------ | ----- | --- | --- | --- | --- |
| INTEGER    | `id`, `age`                          | Yes   | Yes | Yes | Yes | Yes |
| STRING     | `name`, `company`, `city`, `country` | Yes   | No  | No  | No  | No  |
| BOOLEAN    | `active`                             | Yes   | No  | No  | No  | No  |
| DATE       | `joined_on`                          | Yes   | No  | No  | No  | No  |

Count means **row count**, including NULLs in the selected column, as observed in DevExtreme 26.1.4. Other numeric aggregates skip NULLs; zero and duplicates participate. For ages `[null, 0, 20, 30, 30, 40]`, count/sum/avg/min/max are `[6, 120, 24, 0, 40]`.

| Input                 | count | sum | avg  | min  | max  |
| --------------------- | ----- | --- | ---- | ---- | ---- |
| One all-NULL row      | 1     | 0   | null | null | null |
| Empty filtered result | 0     | 0   | null | null | null |

Undefined average/minimum/maximum are JSON `null`, not `NaN`. Native remote footers show blank values beside their labels; native local `NaN` items disappear instead. This is an intentional display difference. The example empty footer shows `Customers: 0`, `Average age:`, `Minimum age:`, `Maximum age:`. Average precision is retained in JSON (UK `41.375`); client formatting displays `41.38`.

### SQL and count independence

The immutable shared `GridField` registry is the sole selector/capability trust boundary. `summaries.py` is a pure expression builder; it has no session or execution API. `query.py` compiles the filter once, validates sorting and all summaries, then executes the optional count, one summary SELECT, and the records SELECT. No SQL runs for invalid query structure.

```sql
SELECT COUNT(*), COALESCE(SUM(customer.age), 0),
       AVG(customer.age), MIN(customer.age), MAX(customer.age)
FROM customer
WHERE <shared bound filter predicate>
```

All descriptors use one aggregate SELECT, not one per item, with explicit Customer FROM even for selector-less count and no ORDER BY/OFFSET/LIMIT. Fixed SQLAlchemy dispatch prevents client-controlled SQL functions; no raw SQL or Python aggregation over records is used. A row-returning execution path preserves a one-element list for a single descriptor.

`totalCount` is independently requested by `requireTotalCount: true`, and remains a separate filtered COUNT query. A count summary is returned only at its requested summary position. Summaries work with `requireTotalCount` false/omitted, and `totalCount` stays absent. Summary plus records executes two SELECTs, or three with `totalCount`; inactive summaries add none. See the report and execution-listener tests for actual SQL evidence.

## Remote Grouping (Phase 8B)

The separate **Grouped Remote Customers** resource uses the same backend endpoint without changing the original flat resource. It initially groups `country → company`, shows the native Group Panel, enables native context-menu grouping, and shows customer count/average age for each group alongside whole-filter total summaries. DevExtreme owns grouping layout; no duplicate React grouping state is maintained.

```tsx
<DatagridDXRemote<Customer>
  grouping={{ autoExpandAll: true, contextMenuEnabled: true }}
  groupPanel={{ visible: true }}
>
  <Column dataField="country" groupIndex={0} />
  <Column dataField="company" groupIndex={1} />
  <Column dataField="id" />
  <Column dataField="age" />
  <Summary>
    <GroupItem column="id" summaryType="count" displayFormat="Customers: {0}" />
    <GroupItem column="age" summaryType="avg" displayFormat="Average age: {0}" />
    <TotalItem column="id" summaryType="count" displayFormat="Total customers: {0}" />
  </Summary>
</DatagridDXRemote>
```

### Native requests and the final expansion flag

Actual normalized one-level DataGrid request:

```json
{ "loadOptions": { "group": [{ "selector": "country", "desc": false, "isExpanded": false }] } }
```

Actual two-level shape with summaries (column names depend on the configured example):

```json
{
  "loadOptions": {
    "group": [
      { "selector": "country", "desc": false, "isExpanded": true },
      { "selector": "company", "desc": false, "isExpanded": false }
    ],
    "groupSummary": [
      { "selector": "id", "summaryType": "count" },
      { "selector": "age", "summaryType": "avg" }
    ],
    "totalSummary": [{ "selector": "id", "summaryType": "count" }]
  }
}
```

**In DevExtreme 26.1.4, `isExpanded: false` on the final grouping descriptor does not by itself mean that the server should return collapsed groups. Phase 8B preserves this native request shape while always returning complete expanded group contents. `items:null` requires the explicit Phase 8C capability described below.**

Parents (descriptors 0 through n−2) must have `isExpanded:true`; the final descriptor may be true or false. For example true/false and true/true/false are valid; false/false and true/false/false reject. Both flags and nonblank string selectors are explicit; function selectors, extra keys and `groupInterval` reject. At most four levels are supported, limiting recursion and per-depth SQL work, not the number of returned records.

Native `calculateGroupValue="country"` may select a registered field; executable calculations cannot cross the wire. In complete-tree mode, `autoExpandAll=false` and `column.autoExpandGroup=false` reject through focused resolved-option guards. Summary presentation options such as `showInGroupFooter`, `alignByColumn`, display/value formats and `customizeText` stay native.

### Complete responses and counts

An illustrative two-level response (record fields abbreviated here only):

```json
{
  "data": [
    {
      "key": "UK",
      "summary": [2, 25],
      "items": [
        {
          "key": "Acme",
          "summary": [2, 25],
          "items": [
            { "id": 1, "country": "UK", "company": "Acme", "age": 20 },
            { "id": 2, "country": "UK", "company": "Acme", "age": 30 }
          ]
        }
      ]
    }
  ],
  "summary": [2],
  "totalCount": 2,
  "groupCount": 1
}
```

The optional counts in that example require explicit `requireTotalCount:true` and `requireGroupCount:true`; normal non-group-paged DataGrid requests do **not** send either. Do not manufacture them in the adapter. `totalCount` counts matching records; `groupCount` counts groups at the top level of the current load. For Phase 8B this is the complete filtered root; for Phase 8C child requests it is the requested parent scope. Count fields are omitted otherwise. A nullable age group contributes one, even though COUNT(DISTINCT age) would omit it.

Expanded nodes require no `count` field. Runtime validation follows the requested group depth, requires dense arrays at every level, validates canonical leaf IDs, and rejects `items:null`, malformed nesting/keys and missing or unsolicited positional summaries. Each group's summary has the exact descriptor count and order, including duplicates, at every depth. Requested groupCount must be a finite non-negative integer; unsolicited non-undefined groupCount rejects.

`groupSummary` reuses count/sum/avg/min/max and the 32-item bound. The same registry capabilities and NULL rules apply as for total summaries: all-NULL age groups yield count=row count, sum=0 and avg/min/max=null. Whole-filter top-level `summary` and per-group `summary` are independent. Active group summaries and true group counts without grouping reject.

### Group keys, order and SQL

All eight Customer fields are explicitly groupable in the existing field registry. Unknown selectors (including `password_hash`, `__dict__`, `customer.country`, or SQL-looking strings) reject before SQL. No model traversal or client-controlled SQL is used.

- Strings group by exact values using explicit binary identity: `UK` and `uk` are separate groups. Primary order is lowercase ascending/descending, with a fixed binary ascending tie-break for case-equivalent strings. Native uses encounter-order ties, so **tie order can differ**. SQLite lower is ASCII-limited; no arbitrary Unicode/locale collation parity is claimed. Group identity is case-sensitive even though Phase 7 string filtering is case-insensitive.
- Integers are numeric keys/order; Booleans remain JSON Booleans (`false` before `true` ascending).
- SQL DATE keys are chronological **YYYY-MM-DD** strings, not timestamp truncations or interval buckets. Native local Date objects themselves serialize as timestamps; this reference backend explicitly uses date-only wire semantics.
- NULL forms its own group: first ascending, last descending, and counted in groupCount.
- Group descriptor order/direction takes precedence over duplicate ordinary sorts. Within final groups, other requested sorts apply, then deterministic ID order. No database-default record ordering is assumed.

The filter compiler runs once. Its identical predicate is reused for the optional row count, total aggregates, top-level group count, per-depth group aggregates and records query. All selectors/summary semantics validate before any statement executes. `query.py` owns execution; `grouping.py` contains pure compilation/tree assembly helpers.

There is one SQL aggregate query per requested grouping depth, not per group: `GROUP BY country`, then `GROUP BY country, company`. Summary rows are indexed by the **entire path tuple**, so repeated child keys under different parents cannot collide. Group count uses a grouped subquery including NULL. One ordered records query retrieves the complete filtered set. Python assembles the tree and attaches SQL summaries; it does not calculate aggregates.

For N levels, both counts plus total/group summaries execute N+4 SELECTs (five for one level, six for two), independent of whether 5 or 100 groups result. Unrequested operations add no statements. See the completion report for instrumented counts.

### Paging, collapse and Phase 8C

With remote grouping enabled and groupPaging=false, normal complete-tree DataGrid loads omit **skip/take and both count flags**. The backend rejects explicitly supplied skip/take on grouped requests, including skip=0; it never pages raw rows before grouping. Flat paging remains unchanged.

Native caching (the grouped example's default) lets pages, page sizes and already-loaded collapse/expand operate locally without another HTTP request. Disabling cache repeats complete-tree loads for these actions; it does not enable group paging. Group headers and continuation headers consume page slots. Avoid page sizes too small for the grouping depth: native probes at two levels/pageSize=2 showed empty/repeated-header irregularities, whereas pageSize=5 and the larger example defaults are covered.

**Fully expanded grouping can transfer many records and consume substantial browser/server memory.** Four-level/32-summary limits do not cap leaf cardinality. Production deployments need access/body/query/time/resource controls. Use the separate Phase 8C resource below for lazy loading. Header Filter, group intervals, summary-based group sorting, Search Panel, Filter Builder, editing and state persistence remain out of scope.

## Remote Group Paging (Phase 8C)

The **Group-Paged Remote Customers** resource initially groups country/company, collapsed, with page sizes 3/5/8. Eight deterministic countries therefore demonstrate three real root pages without changing the 100-customer seed. Compare it directly with **Grouped Remote Customers**, which still downloads complete trees.

| Behavior                 | Complete-tree grouping      | Remote group paging                |
| ------------------------ | --------------------------- | ---------------------------------- |
| Adapter prop             | `groupPaging` omitted/false | `groupPaging` true                 |
| `grouping.autoExpandAll` | true                        | false                              |
| Grouped columns          | default expansion           | `autoExpandGroup:false` required   |
| Initial contents         | all groups and records      | a SQL page of collapsed groups     |
| Returned items           | complete arrays             | `null` plus required `count`       |
| Expansion                | native cached tree          | native scoped HTTP loads           |
| Group paging             | unsupported                 | SQL OFFSET/LIMIT per current scope |
| Group state owner        | DevExtreme                  | DevExtreme                         |

```tsx
<DatagridDXRemote<Customer>
  groupPaging
  grouping={{ autoExpandAll: false, contextMenuEnabled: true }}
  paging={{ pageSize: 3 }}
>
  <Column dataField="country" groupIndex={0} autoExpandGroup={false} />
  <Column dataField="company" groupIndex={1} autoExpandGroup={false} />
  <Column dataField="id" autoExpandGroup={false} />
  <Summary>
    <GroupItem column="id" summaryType="count" />
    <TotalItem column="id" summaryType="count" />
  </Summary>
</DatagridDXRemote>
```

All six operations are remote. Every column a user can group must set `autoExpandGroup=false`. **`expandAll()` must not be used with `groupPaging`**: DevExtreme disables its group-paging semantics; detected expanded load descriptors are rejected rather than monkeypatched. `DatagridDXRemoteGroupingOptions.autoExpandAll` is Boolean for usability, with mode-dependent runtime validation. Switching the capability recreates the CustomStore; unrelated React rerenders do not.

### Request lifecycle and count meanings

DevExtreme 26.1.4 initially sends just the country descriptor, even with two configured levels, `skip:0,take:3`, both count flags and both summary arrays. The response is:

```json
{
  "data": [
    { "key": "Australia", "items": null, "count": 10, "summary": [10, 40.333333333333336] },
    { "key": "Brazil", "items": null, "count": 10, "summary": [10, 43.875] },
    { "key": "Canada", "items": null, "count": 10, "summary": [10, 39.77777777777778] }
  ],
  "totalCount": 100,
  "groupCount": 8,
  "summary": [100, 41.76470588235294]
}
```

- `skip/take` count groups in the current grouped load, or records in an independent leaf load. They are not rendered-row offsets. Native pager slots also include group/continuation headers, so one UI page can generate several scope requests.
- Expanding Australia first sends a company count probe (`skip:0,take:1,requireGroupCount:true,requireTotalCount:false,filter:[country,=,Australia]`). The returned `groupCount:1` counts companies within Australia. Native then reloads needed root headers and requests the company page; its `take` can be omitted when the remaining children fit.
- Expanding its Massive Dynamic subgroup sends an independent record request, no active group, an exact country/company filter path, native parent sort descriptors (including `isExpanded:false`), and `take:1` at pageSize 3. The next record page uses `skip:1,take:1` because two repeated headers consume the other slots. Native may omit initial `skip` (zero).
- Group `count` always describes complete matching record cardinality. A non-final group's immediate child count is obtained separately via `requireGroupCount`. Null items require strict nonnegative integer count; expanded arrays may omit count and remain depth-validated. Complete-tree requests still reject null items.
- `totalCount` is matching record count for the current native request scope: global on root loads, parent-scoped on native leaf count refreshes. `groupCount` is likewise current-scope and null-inclusive. Neither is page length; neither is automatically returned when absent/false.
- All explicit page values remain strict, skip >=0 and take 1–100. Native omitted child/leaf take uses a bounded SQL limit 100; no unlimited tree query is introduced.
- Collapse/re-expand sends fresh native scope requests in the tested scenarios; already expanded rows and cached pages can cause no load. Cached totals may be omitted. Previously fetched group slices can even satisfy a resized page. Do not impose an adapter cache or assume one request per click.

### Why the optional context exists

`getGrid()` preserves native filter, group, paging and count fields and adds typed `groupPagingContext:{group,filter}` only while this mode has active groups. It contains the **full configured grouping** and **original user filter**, not a parent key/path or expansion state. Flat and complete-tree requests have no context. No separate `groupPaging:true` wire marker is added.

Native count refreshes can be identical for country grouping with a user company filter, versus country/company grouping with an exact company path. A public-API conformance test proves the first needs six records but the second five for case-distinct company keys. The context disambiguates these queries without changing Phase 7 case-insensitive filtering or Phase 8B exact group identity. The backend removes known user-filter conjuncts from a copy of the native expression, validates the remaining prefix/rank predicates against configured whitelisted group fields, and compiles the original user filter once. Parent values stay bound parameters; NULL becomes IS NULL; date operands remain validated YYYY-MM-DD. Date-only transport normalizes both filter copies.

Filtering/sorting expanded groups can also produce native group-position count probes (`country < key OR country = null`, or descending `country > key`). These are validated only in the group-count scope and use existing lowercase/BINARY-tie grouping order. They do not expand the ordinary user-filter grammar.

### SQL and summaries

One grouped SELECT returns page keys, COUNT(*) and every requested group summary together. SQL orders and pages that SELECT; it never fetches Customer entities for a group page. A NULL-inclusive grouped subquery supplies requested groupCount. Leaf SELECTs apply exact parent predicates plus the user filter, native record sort and deterministic id tie-break, OFFSET/LIMIT. No Python tree slicing or one-query-per-group pattern.

Group summaries cover each whole matching group, not loaded children. Total summaries cover the entire **original filtered dataset**, even when native copies totalSummary onto a leaf request. They execute only when requested; the global footer remains 100 / 41.76 while a single group's records load, and 75 / 40.75 after active=true.

Measured per-request budgets: root with both counts and summaries **4 SELECTs**, child with groupCount and all group summaries **2**, leaf with totalCount and global summary **3**. Wider fixtures (3 versus 125 groups) retain the same budgets. Matching count/sum-summary responses for the normal seed: complete tree **14,918 bytes, 100 records**; three collapsed root groups **246 bytes, zero records**. See [the report](../../docs/phase-8c-report.md) for exact evidence and limitations. Production performance needs suitable indexes on filter/group/sort keys; no database-specific production indexes are added to this portable example.

### Fresh browser isolation

Use `pnpm test:e2e` (or `pnpm test:e2e:headed tests/e2e/group-paging.spec.ts`). The Node runner checks ports 8000/5174 before touching the disposable database, fails clearly on conflicts, strictly removes stale E2E DB/journal/WAL/SHM files **before** Playwright starts Uvicorn/Vite, and disables server reuse. Global setup verifies the newly created database and deterministic 100-row HTTP result. After Playwright stops both server process trees, the runner performs best-effort cleanup with explicit warnings/results. No unrelated process is killed. Direct `playwright test` bypasses the outer cleanup guarantee; use the package scripts for isolation evidence. CI uses the same script, but local fresh runs are not evidence of a GitHub Actions run.
