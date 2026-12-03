# Trial infinite lists in another React-Admin project

This feature is currently a local development build. The package version remains
`0.1.0`; it has not been published to npm.

## Install the local package

After building and packing this repository, install its tarball in the frontend
project. For example, with pnpm on this PC:

```powershell
pnpm add "D:/github/ra-devextreme-grid/artifacts/ra-devextreme-grid-0.1.0.tgz"
```

Use the equivalent `npm install` command if that project uses npm. Keep its existing
React-Admin and DevExtreme dependencies, theme import, and licence configuration.

## Change one list for the trial

```tsx
import { InfiniteList } from 'react-admin';
import { Column } from 'devextreme-react/data-grid';
import { DatagridDXInfinite } from 'ra-devextreme-grid';

export const CustomerList = () => (
  <InfiniteList perPage={50} pagination={false} sort={{ field: 'id', order: 'ASC' }}>
    <DatagridDXInfinite height={600} filtering selection rowClick="edit">
      <Column dataField="id" dataType="number" width={80} />
      <Column dataField="name" dataType="string" />
    </DatagridDXInfinite>
  </InfiniteList>
);
```

Use the real resource's fields and keep its existing React-Admin filters. Remove
the conventional pagination component from this list. Do not enable grouping.

## Check the existing provider and FastAPI endpoint

The component calls the standard React-Admin `getList()` method. The data provider
should translate `{ pagination: { page, perPage }, sort, filter }` into whatever
request parameters the FastAPI endpoint already accepts. There is no new required
endpoint or grid-specific protocol.

The provider must return one of these React-Admin result shapes:

```ts
{ data: records, total: matchingRecordCount }
// or, if the endpoint avoids a total-count query:
{ data: records, pageInfo: { hasNextPage: moreRecordsExist } }
```

Every record needs a stable, unique `id`. The backend should apply filtering and
sorting before pagination, with a unique tie-breaker such as `id` for repeatable
ordering across pages.

## Acceptance checks

- Scroll through several batches and confirm earlier records remain available.
- Confirm the network requests advance through pages without duplicates.
- Change sorting and filters; check that results restart and scrolling returns to the top.
- Select records, load another batch, and check that selection remains intact.
- Check row navigation and any configured column-layout preferences.
- Reach the final batch and confirm that fetching stops.
- Simulate a failed next-page request; confirm that existing rows remain available
  and Retry resumes loading.

Trial changes belong in the other project's own chat and checkout. Note its
previous dependency specification so it can be restored after the trial if needed.
