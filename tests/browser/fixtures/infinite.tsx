import { StrictMode, createRef } from 'react';
import { createRoot } from 'react-dom/client';
import {
  Admin,
  Resource,
  InfiniteList,
  useListContext,
  type DataProvider,
  type GetListParams,
  type RaRecord,
} from 'react-admin';
import { Column, type DataGridRef } from 'devextreme-react/data-grid';
import { DatagridDXInfinite } from '../../../src';
import 'devextreme/dist/css/dx.light.css';

interface Item extends RaRecord<number> {
  name: string;
}

const options = new URLSearchParams(location.search);
const count = Number(options.get('count') ?? 95);
const perPage = Number(options.get('perPage') ?? 10);
const records: Item[] = Array.from({ length: count }, (_, index) => ({
  id: index + 1,
  name: `Record ${String(index + 1).padStart(3, '0')}`,
}));
const gridRef = createRef<DataGridRef<Item, number>>();
const probe = {
  calls: [] as GetListParams[],
  failNext: false,
  grid: () => gridRef.current!.instance(),
};
declare global {
  interface Window {
    infiniteProbe: typeof probe;
  }
}
window.infiniteProbe = probe;

const dataProvider = {
  getList: async (_resource: string, params: GetListParams) => {
    probe.calls.push(params);
    await new Promise((resolve) => setTimeout(resolve, 50));
    if (probe.failNext) {
      probe.failNext = false;
      throw new Error('Deliberate next-page failure');
    }
    const filtered = records.filter((item) => !params.filter.five || item.id <= 5);
    const sorted = params.sort?.order === 'DESC' ? [...filtered].reverse() : filtered;
    const { page = 1, perPage = 10 } = params.pagination ?? {};
    const start = (page - 1) * perPage;
    const data = sorted.slice(start, start + perPage);
    return options.has('partial')
      ? { data, pageInfo: { hasNextPage: start + data.length < filtered.length } }
      : { data, total: filtered.length };
  },
} as DataProvider;

function Controls() {
  const { selectedIds, setSort, setFilters } = useListContext();
  return (
    <>
      <button onClick={() => setSort({ field: 'id', order: 'DESC' })}>Reverse sort</button>
      <button onClick={() => setFilters({ five: true }, {})}>Filter to five</button>
      <div data-testid="selected">{selectedIds.join(',')}</div>
    </>
  );
}

function ItemList() {
  return (
    <InfiniteList
      perPage={perPage}
      sort={{ field: 'id', order: 'ASC' }}
      pagination={false}
      exporter={false}
      queryOptions={{ retry: false }}
    >
      <Controls />
      <DatagridDXInfinite<Item>
        ref={gridRef}
        height={320}
        loadMoreThreshold={20}
        selection
        rowClick="edit"
        filtering
        showBorders
        scrolling={{ useNative: options.has('native') }}
      >
        <Column dataField="id" width={90} dataType="number" />
        <Column dataField="name" />
      </DatagridDXInfinite>
    </InfiniteList>
  );
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Admin dataProvider={dataProvider}>
      <Resource name="items" list={ItemList} edit={() => <div>Record editor</div>} />
    </Admin>
  </StrictMode>
);
