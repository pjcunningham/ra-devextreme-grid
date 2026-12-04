import {
  forwardRef,
  useMemo,
  useRef,
  useCallback,
  type ForwardedRef,
  type ReactElement,
} from 'react';
import DataGrid, { type DataGridRef } from 'devextreme-react/data-grid';
import type dxDataGrid from 'devextreme/ui/data_grid';
import { useDataProvider, useResourceContext, type RaRecord } from 'react-admin';
import { createGridStore } from './remote/createGridStore';
import { validateSummaryOptions } from './remote/summaryOptions';
import { readGroupPagingContext, validateGroupingOptions } from './remote/groupingOptions';
import { validateScrollingOptions } from './remote/scrollingOptions';
import type { DatagridDXDataProvider } from './remote/types';
import type { DatagridDXRemoteProps } from './types';
import { useGridLayoutPersistence } from './persistence/useGridLayoutPersistence';

const remoteOperations = {
  paging: true,
  sorting: true,
  filtering: true,
  grouping: true,
  summary: true,
  groupPaging: false,
};
const selection = { mode: 'none' } as const;
const hidden = { visible: false };
const editing = { allowAdding: false, allowUpdating: false, allowDeleting: false };
const stateStoring = { enabled: false };

/** A read-only resource page. Do not wrap in React-Admin List or ListBase. */
export const DatagridDXRemote = forwardRef(function DatagridDXRemote<
  RecordType extends RaRecord = RaRecord,
>(
  {
    resource: resourceProp,
    paging,
    sorting,
    scrolling,
    pager,
    grouping: groupingProp,
    groupPanel,
    groupPaging = false,
    onInitialized,
    onOptionChanged,
    onContentReady,
    onDisposing,
    layoutPreferenceKey,
    ...restProps
  }: DatagridDXRemoteProps<RecordType>,
  ref: ForwardedRef<DataGridRef<RecordType, RecordType['id']>>
) {
  const contextResource = useResourceContext({ resource: resourceProp });
  const resource = resourceProp === '' ? '' : contextResource;
  const dataProvider = useDataProvider<DatagridDXDataProvider>();
  const instance = useRef<dxDataGrid<RecordType, RecordType['id']> | null>(null);
  const { handleLayoutContentReady, handleLayoutOptionChanged, handleLayoutDisposing } =
    useGridLayoutPersistence<RecordType>(layoutPreferenceKey);
  const validateBeforeLoad = useCallback(() => {
    validateSummaryOptions(instance.current?.option('summary'));
    validateGroupingOptions(instance.current, groupPaging);
    validateScrollingOptions(instance.current);
  }, [groupPaging]);
  const getGroupPagingContext = useCallback(
    () => (groupPaging ? readGroupPagingContext(instance.current) : undefined),
    [groupPaging]
  );
  const handleInitialized = useCallback<
    NonNullable<DatagridDXRemoteProps<RecordType>['onInitialized']>
  >(
    (event) => {
      instance.current = event.component ?? null;
      validateScrollingOptions(instance.current, true);
      validateBeforeLoad();
      onInitialized?.(event);
    },
    [onInitialized, validateBeforeLoad]
  );
  const handleOptionChanged = useCallback<
    NonNullable<DatagridDXRemoteProps<RecordType>['onOptionChanged']>
  >(
    (event) => {
      if (
        event.component.option('scrolling.mode') === 'infinite' &&
        (event.name === 'filterValue' ||
          (event.name === 'columns' &&
            /\.(sortOrder|sortIndex|filterValue|filterValues)$/.test(event.fullName)))
      ) {
        // Native infinite mode can otherwise retain the old viewport's page after a query change.
        event.component.option('paging.pageIndex', 0);
        event.component.getScrollable()?.scrollTo({ top: 0 });
      }
      if (
        [
          'scrolling',
          'height',
          'paging',
          'pager',
          'groupPanel',
          'columns',
          'remoteOperations',
        ].includes(event.name)
      ) {
        validateScrollingOptions(event.component);
      }
      if (event.name === 'summary') validateSummaryOptions(event.component.option('summary'));
      if (
        [
          'grouping',
          'columns',
          'remoteOperations',
          'sortByGroupSummaryInfo',
          'headerFilter',
        ].includes(event.name)
      ) {
        validateGroupingOptions(event.component, groupPaging);
      }
      handleLayoutOptionChanged(event);
      onOptionChanged?.(event);
    },
    [onOptionChanged, groupPaging, handleLayoutOptionChanged]
  );
  const handleContentReady = useCallback<
    NonNullable<DatagridDXRemoteProps<RecordType>['onContentReady']>
  >(
    (event) => {
      handleLayoutContentReady(event);
      onContentReady?.(event);
    },
    [handleLayoutContentReady, onContentReady]
  );
  const handleDisposing = useCallback<
    NonNullable<DatagridDXRemoteProps<RecordType>['onDisposing']>
  >(
    (event) => {
      handleLayoutDisposing(event);
      instance.current = null;
      onDisposing?.(event);
    },
    [onDisposing, handleLayoutDisposing]
  );
  const { pageIndex, pageSize } = paging ?? {};
  const infinite = scrolling?.mode === 'infinite';
  const pagingOptions = useMemo(
    () => ({
      enabled: true,
      ...(pageIndex === undefined ? {} : { pageIndex }),
      ...(pageSize === undefined ? {} : { pageSize }),
    }),
    [pageIndex, pageSize]
  );
  const sortingOptions = useMemo(() => ({ mode: 'multiple' as const, ...sorting }), [sorting]);
  const operationOptions = useMemo(() => ({ ...remoteOperations, groupPaging }), [groupPaging]);
  const hiddenOptions = useMemo(
    () => ({ header: { ...hidden }, filter: { ...hidden }, search: { ...hidden } }),
    []
  );
  const store = useMemo(() => {
    if (!resource?.trim()) {
      throw new Error(
        'DatagridDXRemote requires a nonempty resource prop or React-Admin ResourceContext.'
      );
    }
    return createGridStore<RecordType>({
      resource,
      dataProvider,
      validateBeforeLoad,
      groupPaging,
      getGroupPagingContext,
    });
  }, [resource, dataProvider, validateBeforeLoad, groupPaging, getGroupPagingContext]);

  return (
    <DataGrid<RecordType, RecordType['id']>
      {...restProps}
      ref={ref}
      onInitialized={handleInitialized}
      onOptionChanged={handleOptionChanged}
      onContentReady={handleContentReady}
      onDisposing={handleDisposing}
      dataSource={store}
      defaultPaging={pagingOptions}
      {...(scrolling === undefined ? {} : { scrolling })}
      {...(infinite
        ? { pager: { ...pager, visible: false } }
        : pager === undefined
          ? {}
          : { pager })}
      sorting={sortingOptions}
      remoteOperations={operationOptions}
      selection={selection}
      syncLookupFilterValues={false}
      {...(infinite
        ? {
            grouping: { ...groupingProp, contextMenuEnabled: false },
            groupPanel: { ...groupPanel, visible: false },
          }
        : {
            ...(groupingProp === undefined ? {} : { grouping: groupingProp }),
            ...(groupPanel === undefined ? {} : { groupPanel }),
          })}
      headerFilter={hiddenOptions.header}
      filterPanel={hiddenOptions.filter}
      searchPanel={hiddenOptions.search}
      editing={editing}
      stateStoring={stateStoring}
    />
  );
}) as <RecordType extends RaRecord = RaRecord>(
  props: DatagridDXRemoteProps<RecordType> & {
    ref?: ForwardedRef<DataGridRef<RecordType, RecordType['id']>>;
  }
) => ReactElement | null;
