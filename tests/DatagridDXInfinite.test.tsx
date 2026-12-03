import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { InfinitePaginationContext, ListContext, type ListControllerResult } from 'react-admin';
import { DatagridDXInfinite } from '../src/DatagridDXInfinite';

const mock = vi.hoisted(() => {
  const handlers = new Set<() => void>();
  const scrollable = {
    clientHeight: vi.fn(() => 100),
    scrollHeight: vi.fn(() => 300),
    scrollTop: vi.fn(() => 200),
    scrollTo: vi.fn(),
    on: vi.fn((_event: string, callback: () => void) => handlers.add(callback)),
    off: vi.fn((_event: string, callback: () => void) => handlers.delete(callback)),
  };
  return {
    handlers,
    scrollable,
    grid: { getScrollable: () => scrollable, option: vi.fn((): unknown => []) },
  };
});

// Isolate scroll scheduling/lifecycle here; browser tests use the real DevExtreme grid.
vi.mock('../src/DatagridDX', async () => {
  const React = await import('react');
  const { useListContext } = await import('react-admin');
  return {
    DatagridDX: React.forwardRef(function MockGrid(
      props: { onContentReady: (event: unknown) => void },
      ref
    ) {
      React.useImperativeHandle(ref, () => ({ instance: () => mock.grid }));
      React.useEffect(() => {
        props.onContentReady({ component: mock.grid });
      }, [props]);
      const list = useListContext();
      return <div data-testid="grid">{list.isFetching ? 'blocking' : 'usable'}</div>;
    }),
  };
});

const fetchNextPage = vi.fn();
const baseList = {
  data: [{ id: 1 }],
  resource: 'items',
  perPage: 10,
  sort: { field: 'id', order: 'ASC' },
  filterValues: {},
  isPending: false,
  isFetching: false,
  isPlaceholderData: false,
  fetchNextPage,
} as unknown as ListControllerResult;

function View({
  list = {},
  hasNextPage = true,
  isFetchingNextPage = false,
}: {
  list?: Partial<ListControllerResult>;
  hasNextPage?: boolean;
  isFetchingNextPage?: boolean;
}) {
  return (
    <ListContext.Provider value={{ ...baseList, ...list } as ListControllerResult}>
      <InfinitePaginationContext.Provider
        value={{
          fetchNextPage,
          hasNextPage,
          isFetchingNextPage,
          fetchPreviousPage: vi.fn(),
          hasPreviousPage: false,
          isFetchingPreviousPage: false,
        }}
      >
        <DatagridDXInfinite height={300} loadMoreThreshold={0} />
      </InfinitePaginationContext.Provider>
    </ListContext.Provider>
  );
}

async function scroll() {
  act(() => mock.handlers.forEach((callback) => callback()));
  await act(() => new Promise((resolve) => setTimeout(resolve, 40)));
}

beforeEach(() => {
  vi.clearAllMocks();
  mock.handlers.clear();
  mock.scrollable.clientHeight.mockReturnValue(100);
  mock.scrollable.scrollHeight.mockReturnValue(300);
  mock.scrollable.scrollTop.mockReturnValue(200);
  mock.grid.option.mockReturnValue([]);
  fetchNextPage.mockResolvedValue({ isError: false });
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) =>
    window.setTimeout(() => callback(0), 0)
  );
  vi.stubGlobal('cancelAnimationFrame', (id: number) => window.clearTimeout(id));
});

describe('DatagridDXInfinite scroll lifecycle', () => {
  it('prevents duplicate requests before React-Admin publishes its fetching state', async () => {
    let finish!: (result: { isError: boolean }) => void;
    fetchNextPage.mockReturnValue(new Promise((resolve) => (finish = resolve)));
    render(<View />);
    await waitFor(() => expect(fetchNextPage).toHaveBeenCalledTimes(1));
    await scroll();
    await scroll();
    expect(fetchNextPage).toHaveBeenCalledTimes(1);
    await act(async () => finish({ isError: false }));
  });

  it.each([
    { hasNextPage: false },
    { isFetchingNextPage: true },
    { list: { isFetching: true } },
    { list: { isPlaceholderData: true } },
    { list: { isPending: true } },
  ])('does not request a page when the list cannot advance: %j', async (props) => {
    render(<View {...props} />);
    await scroll();
    expect(fetchNextPage).not.toHaveBeenCalled();
  });

  it('keeps rows usable while the next page loads', () => {
    render(<View isFetchingNextPage list={{ isFetching: true }} />);
    expect(screen.getByTestId('grid')).toHaveTextContent('usable');
    expect(screen.getByRole('status')).toHaveTextContent('Loading more records');
  });

  it.each(['resolved', 'rejected'])(
    'pauses after a %s error until explicit retry',
    async (kind) => {
      if (kind === 'resolved')
        fetchNextPage.mockResolvedValueOnce({ isError: true, error: new Error() });
      else fetchNextPage.mockRejectedValueOnce(new Error());
      render(<View />);
      await screen.findByRole('alert');
      await scroll();
      expect(fetchNextPage).toHaveBeenCalledTimes(1);
      fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
      await waitFor(() => expect(fetchNextPage).toHaveBeenCalledTimes(2));
      await waitFor(() => expect(screen.queryByRole('alert')).not.toBeInTheDocument());
    }
  );

  it('resets scroll for a changed query but not an appended data batch', () => {
    const { rerender } = render(<View hasNextPage={false} />);
    mock.scrollable.scrollTo.mockClear();
    rerender(<View hasNextPage={false} list={{ data: [{ id: 1 }, { id: 2 }] }} />);
    expect(mock.scrollable.scrollTo).not.toHaveBeenCalled();
    rerender(<View hasNextPage={false} list={{ filterValues: { name: 'Alice' } }} />);
    expect(mock.scrollable.scrollTo).toHaveBeenCalledWith({ top: 0 });
  });

  it('ignores failures from an obsolete query', async () => {
    let finish!: (result: { isError: boolean }) => void;
    fetchNextPage.mockReturnValue(new Promise((resolve) => (finish = resolve)));
    const { rerender } = render(<View />);
    await waitFor(() => expect(fetchNextPage).toHaveBeenCalledTimes(1));
    rerender(<View hasNextPage={false} list={{ resource: 'other' }} />);
    await act(async () => finish({ isError: true }));
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('detaches the listener and cancels scheduled checks on unmount', async () => {
    const { unmount } = render(<View />);
    unmount();
    await scroll();
    expect(mock.handlers.size).toBe(0);
    expect(fetchNextPage).not.toHaveBeenCalled();
  });

  it('ignores hidden grids with no viewport', async () => {
    mock.scrollable.clientHeight.mockReturnValue(0);
    render(<View />);
    await scroll();
    expect(fetchNextPage).not.toHaveBeenCalled();
  });

  it('rejects grouping configured through native columns', () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      mock.grid.option.mockReturnValue([{ dataField: 'name', groupIndex: 0 }]);
      expect(() => render(<View />)).toThrow('does not support grouping');
    } finally {
      consoleError.mockRestore();
    }
  });

  it('rejects use outside an infinite list instead of silently displaying only one page', () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      const list = { ...baseList };
      Reflect.deleteProperty(list, 'fetchNextPage');
      expect(() =>
        render(
          <ListContext.Provider value={list}>
            <DatagridDXInfinite height={300} />
          </ListContext.Provider>
        )
      ).toThrow('must be used inside InfiniteList');
    } finally {
      consoleError.mockRestore();
    }
  });
});
