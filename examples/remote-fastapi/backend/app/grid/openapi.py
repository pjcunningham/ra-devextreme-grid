"""Documentation metadata for the existing DevExtreme JSON query contract."""

GRID_DESCRIPTION = """
Read-only custom JSON query API for DevExtreme load options. This endpoint is not
OData or the React-Admin Simple REST provider dialect. `getGrid()` reads response
metadata from JSON; no `X-Total-Count` or `Content-Range` header is required.

For flat results, apply filtering and deterministic sorting before `skip`/`take`.
Offsets are zero-based; page sizes are 1–100. The server adds `id ASC` as a unique
tie-breaker unless an explicit ID sort is supplied.

* `data`: the requested records, or native group nodes for grouped queries.
* `totalCount`: matching **records**, before paging, only when `requireTotalCount`
  is true. Otherwise the property is omitted, not null.
* `summary`: whole-filtered-result aggregates in the **same order** as the
  `totalSummary` descriptors. Independent of `requireTotalCount`; omitted when not
  requested. With lazy groups, global summaries use `groupPagingContext.filter`
  while the current request filter may additionally restrict a parent group.
* `groupCount`: number of groups at the requested grouping level in the current
  filter/parent scope, before group paging, when `requireGroupCount` is true.
  A group's own `count` is its record membership, not the number of groups.
* Group-node `summary` values follow `groupSummary` descriptor order.

DevExtreme infinite scrolling sends `requireTotalCount: false`. It can request
summaries on the initial load/query change and omit them on later batches, retaining
the previous values. A short batch ends the list; an exact page-size multiple can
require one final empty batch. Missing `totalCount` is not a missing-header error.

Dates are ISO calendar strings (`YYYY-MM-DD`); nullable record fields remain null.
Unsupported selectors, invalid filters and invalid load options produce HTTP 422
with a `detail` array. Semantic query errors include `type: grid_query_error`;
Pydantic validation errors also include their field locations.

The examples use one-record batches for readability and assume the fresh,
unfiltered 500-record demo dataset. The interactive infinite demo uses batches of 50.
Grouping and group paging are supported by the endpoint but are not supported by
the adapter's infinite-scrolling mode in this version.
"""

GRID_REQUEST_EXAMPLES = {
    "paginated": {
        "summary": "Paginated list with a requested record count",
        "value": {"loadOptions": {"skip": 0, "take": 1, "requireTotalCount": True}},
    },
    "infiniteInitial": {
        "summary": "Initial infinite batch with global summaries, without totalCount",
        "value": {
            "loadOptions": {
                "skip": 0,
                "take": 1,
                "requireTotalCount": False,
                "totalSummary": [
                    {"selector": "id", "summaryType": "count"},
                    {"selector": "age", "summaryType": "avg"},
                ],
            }
        },
    },
    "infiniteContinuation": {
        "summary": "Later infinite batch: records only",
        "value": {"loadOptions": {"skip": 1, "take": 1, "requireTotalCount": False}},
    },
}

_FIRST_CUSTOMER = {
    "id": 1,
    "name": "Alice Smith",
    "company": "Globex",
    "city": "Berlin",
    "country": "Germany",
    "active": False,
    "age": None,
    "joined_on": "2021-01-01",
}
_SECOND_CUSTOMER = {
    "id": 2,
    "name": "Bob Smith",
    "company": "Hooli",
    "city": "New York",
    "country": "USA",
    "active": True,
    "age": 27,
    "joined_on": "2021-01-15",
}

GRID_RESPONSE_EXAMPLES = {
    "paginated": {
        "summary": "Record page and optional totalCount",
        "value": {"data": [_FIRST_CUSTOMER], "totalCount": 500},
    },
    "infiniteInitial": {
        "summary": "Global count and average in descriptor order; no totalCount",
        "value": {
            "data": [_FIRST_CUSTOMER],
            "summary": [500, 41.88317757009346],
        },
    },
    "infiniteContinuation": {
        "summary": "Later records; summaries need not be repeated",
        "value": {"data": [_SECOND_CUSTOMER]},
    },
}
