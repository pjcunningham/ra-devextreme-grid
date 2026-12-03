import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  useState,
  type ForwardedRef,
  type ReactElement,
} from 'react';
import type { DataGridRef } from 'devextreme-react/data-grid';
import type dxDataGrid from 'devextreme/ui/data_grid';
import {
  ListContext,
  useInfinitePaginationContext,
  useListContext,
  useTranslate,
  type RaRecord,
} from 'react-admin';
import { DatagridDX } from './DatagridDX';
import type { DatagridDXInfiniteProps } from './types';

type Scrollable = ReturnType<dxDataGrid['getScrollable']>;

function assertUngrouped(columns: unknown): void {
  if (!Array.isArray(columns)) return;
  for (const column of columns) {
    if (!column || typeof column !== 'object') continue;
    if (typeof column.groupIndex === 'number' && column.groupIndex >= 0) {
      throw new Error('DatagridDXInfinite does not support grouping.');
    }
    assertUngrouped(column.columns);
  }
}

/** Fixed-height, ungrouped grid for InfiniteList / InfiniteListBase. */
export const DatagridDXInfinite = forwardRef(function DatagridDXInfinite<
  RecordType extends RaRecord = RaRecord,
>(
  {
    height,
    loadMoreThreshold = 100,
    onContentReady,
    onOptionChanged,
    onDisposing,
    scrolling,
    ...props
  }: DatagridDXInfiniteProps<RecordType>,
  ref: ForwardedRef<DataGridRef<RecordType, RecordType['id']>>
) {
  const list = useListContext<RecordType>();
  const pagination = useInfinitePaginationContext();
  const translate = useTranslate();
  const gridRef = useRef<DataGridRef<RecordType, RecordType['id']> | null>(null);
  const hostRef = useRef<HTMLDivElement>(null);
  const scrollableRef = useRef<Scrollable | null>(null);
  const frameRef = useRef<number | null>(null);
  const mountedRef = useRef(false);
  const flightRef = useRef<object | null>(null);
  const renderedDataRef = useRef<RecordType[] | undefined>(undefined);
  const requestedRef = useRef<{ key: string; data: RecordType[] | undefined } | null>(null);
  const [failure, setFailure] = useState<{ key: string } | null>(null);

  // InfiniteList keeps old rows as placeholder data while a new query starts.
  // Do not append pages from that old query during the transition.
  const queryKey = JSON.stringify([
    list.resource,
    list.sort,
    list.filterValues,
    list.filter,
    list.perPage,
  ]);
  const latestRef = useRef({ list, pagination, queryKey, failure, loadMoreThreshold });
  useLayoutEffect(() => {
    latestRef.current = { list, pagination, queryKey, failure, loadMoreThreshold };
  });

  useImperativeHandle(ref, () => gridRef.current as DataGridRef<RecordType, RecordType['id']>);

  const loadNext = useCallback(async (retry = false) => {
    const current = latestRef.current;
    if (
      !mountedRef.current ||
      flightRef.current ||
      !current.pagination.hasNextPage ||
      current.pagination.isFetchingNextPage ||
      current.list.isFetching ||
      current.list.isPending ||
      current.list.isPlaceholderData ||
      (!retry &&
        requestedRef.current?.key === current.queryKey &&
        requestedRef.current.data === current.list.data) ||
      (!retry && current.failure?.key === current.queryKey)
    ) {
      return;
    }
    const flight = {};
    flightRef.current = flight;
    requestedRef.current = { key: current.queryKey, data: current.list.data };
    if (retry) setFailure(null);
    try {
      // TanStack Query normally resolves failed fetches with an error result.
      const result = await current.pagination.fetchNextPage({ cancelRefetch: false });
      if (result.isError) throw result.error;
    } catch {
      if (mountedRef.current && flightRef.current === flight) {
        setFailure({ key: current.queryKey });
      }
    } finally {
      if (flightRef.current === flight) flightRef.current = null;
    }
  }, []);

  const checkViewport = useCallback(() => {
    if (frameRef.current !== null) return;
    frameRef.current = requestAnimationFrame(() => {
      frameRef.current = null;
      const scrollable = scrollableRef.current;
      if (!scrollable || !mountedRef.current) return;
      if (renderedDataRef.current !== latestRef.current.list.data) return;
      const viewport = scrollable.clientHeight();
      // Hidden grids and jsdom have no measurable viewport.
      if (viewport <= 0) return;
      const remaining = scrollable.scrollHeight() - viewport - scrollable.scrollTop();
      if (remaining <= latestRef.current.loadMoreThreshold) void loadNext();
    });
  }, [loadNext]);

  const detach = useCallback(() => {
    scrollableRef.current?.off('scroll', checkViewport);
    scrollableRef.current = null;
    if (frameRef.current !== null) cancelAnimationFrame(frameRef.current);
    frameRef.current = null;
  }, [checkViewport]);

  useEffect(() => {
    mountedRef.current = true;
    const scrollable = gridRef.current?.instance().getScrollable();
    if (scrollable && scrollableRef.current !== scrollable) {
      detach();
      scrollableRef.current = scrollable;
      scrollable.on('scroll', checkViewport);
    }
    const observer = new ResizeObserver(checkViewport);
    if (hostRef.current) observer.observe(hostRef.current);
    checkViewport();
    return () => {
      mountedRef.current = false;
      observer.disconnect();
      detach();
    };
  }, [checkViewport, detach]);

  useLayoutEffect(() => {
    flightRef.current = null;
    requestedRef.current = null;
    setFailure(null);
    scrollableRef.current?.scrollTo({ top: 0 });
    checkViewport();
  }, [queryKey, checkViewport]);

  useEffect(() => {
    checkViewport();
  }, [list.data, list.isFetching, pagination.isFetchingNextPage, checkViewport]);

  if (
    (typeof height === 'number' && (!Number.isFinite(height) || height <= 0)) ||
    (typeof height !== 'number' && (!height?.trim() || height.trim() === 'auto'))
  ) {
    throw new Error('DatagridDXInfinite requires a positive height or a constrained CSS height.');
  }
  if (!Number.isFinite(loadMoreThreshold) || loadMoreThreshold < 0) {
    throw new Error('DatagridDXInfinite loadMoreThreshold must be a non-negative number.');
  }
  if (!('fetchNextPage' in list) || typeof list.fetchNextPage !== 'function') {
    throw new Error('DatagridDXInfinite must be used inside InfiniteList or InfiniteListBase.');
  }

  return (
    <>
      <div ref={hostRef} style={{ height }}>
        <ListContext.Provider
          value={{ ...list, isFetching: list.isFetching && !pagination.isFetchingNextPage }}
        >
          <DatagridDX<RecordType>
            {...props}
            ref={gridRef}
            height="100%"
            scrolling={{ ...scrolling, mode: 'standard' }}
            groupPanel={{ visible: false }}
            grouping={{ contextMenuEnabled: false }}
            onContentReady={(event) => {
              assertUngrouped(event.component.option('columns'));
              renderedDataRef.current = list.data;
              const scrollable = event.component.getScrollable();
              if (scrollableRef.current !== scrollable) {
                detach();
                scrollableRef.current = scrollable;
                scrollable?.on('scroll', checkViewport);
              }
              checkViewport();
              onContentReady?.(event);
            }}
            onOptionChanged={(event) => {
              if (event.name === 'columns') assertUngrouped(event.component.option('columns'));
              onOptionChanged?.(event);
            }}
            onDisposing={(event) => {
              detach();
              onDisposing?.(event);
            }}
          />
        </ListContext.Provider>
      </div>
      {pagination.isFetchingNextPage && (
        <div role="status">
          {translate('ra-devextreme-grid.infinite.loading', { _: 'Loading more records…' })}
        </div>
      )}
      {failure?.key === queryKey && (
        <div role="alert">
          {translate('ra-devextreme-grid.infinite.error', { _: 'Could not load more records.' })}{' '}
          <button type="button" onClick={() => void loadNext(true)}>
            {translate('ra.action.retry', { _: 'Retry' })}
          </button>
        </div>
      )}
    </>
  );
}) as <RecordType extends RaRecord = RaRecord>(
  props: DatagridDXInfiniteProps<RecordType> & {
    ref?: ForwardedRef<DataGridRef<RecordType, RecordType['id']>>;
  }
) => ReactElement | null;
