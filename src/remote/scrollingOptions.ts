import type dxDataGrid from 'devextreme/ui/data_grid';
import type { RaRecord } from 'react-admin';

/** Validate native options too, including JSX children and imperative changes. */
export function validateScrollingOptions<RecordType extends RaRecord>(
  grid: dxDataGrid<RecordType, RecordType['id']> | null,
  initial = false
): void {
  if (!grid || grid.option('scrolling.mode') !== 'infinite') return;
  const height = grid.option('height');
  if (
    (typeof height === 'number' && (!Number.isFinite(height) || height <= 0)) ||
    (typeof height !== 'number' &&
      (typeof height !== 'string' || !height.trim() || height.trim() === 'auto'))
  ) {
    throw new Error('DatagridDXRemote infinite scrolling requires a constrained height.');
  }
  if (grid.option('remoteOperations.groupPaging')) {
    throw new Error('DatagridDXRemote infinite scrolling does not support groupPaging.');
  }
  if (!grid.option('paging.enabled')) {
    throw new Error('DatagridDXRemote infinite scrolling requires paging to remain enabled.');
  }
  if (initial && (grid.option('paging.pageIndex') ?? 0) !== 0) {
    throw new Error('DatagridDXRemote infinite scrolling must start at pageIndex 0.');
  }
  if (grid.option('pager.visible') === true || grid.option('groupPanel.visible') === true) {
    throw new Error(
      'DatagridDXRemote infinite scrolling requires the pager and group panel hidden.'
    );
  }
  const inspectColumns = (columns: unknown): void => {
    if (!Array.isArray(columns)) return;
    for (const column of columns) {
      if (!column || typeof column !== 'object') continue;
      if (typeof column.groupIndex === 'number' && column.groupIndex >= 0) {
        throw new Error('DatagridDXRemote infinite scrolling does not support grouping.');
      }
      inspectColumns(column.columns);
    }
  };
  inspectColumns(grid.option('columns'));
}
