import { Component, createRef, type PropsWithChildren } from 'react';
import { act, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { AdminContext, memoryStore, testDataProvider } from 'react-admin';
import { Column, Scrolling, type DataGridRef } from 'devextreme-react/data-grid';
import { DatagridDXRemote, type GetGridParams } from '../src';

interface Item {
  id: number;
  name: string;
}

class Boundary extends Component<PropsWithChildren, { error: string | null }> {
  state = { error: null };
  static getDerivedStateFromError(error: Error) {
    return { error: error.message };
  }
  render() {
    return this.state.error ? <div role="alert">{this.state.error}</div> : this.props.children;
  }
}

function provider() {
  return {
    ...testDataProvider(),
    getGrid: vi.fn(async (_resource: string, { loadOptions }: GetGridParams) => ({
      data: [{ id: (loadOptions.skip ?? 0) + 1, name: 'Alice' }],
      ...(loadOptions.requireTotalCount ? { totalCount: 1 } : {}),
    })),
  };
}

describe('remote infinite scrolling', () => {
  it('uses native infinite loading and preserves a stable store on unrelated renders', async () => {
    const dataProvider = provider();
    const ref = createRef<DataGridRef<Item, number>>();
    const contentReady = vi.fn();
    const storeContext = memoryStore();
    function View() {
      return (
        <AdminContext dataProvider={dataProvider} store={storeContext}>
          <DatagridDXRemote<Item>
            ref={ref}
            resource="items"
            height={400}
            scrolling={{ mode: 'infinite' }}
            paging={{ pageSize: 50 }}
            pager={{ visible: true }}
            onContentReady={contentReady}
          >
            <Column dataField="id" dataType="number" />
            <Column dataField="name" dataType="string" />
          </DatagridDXRemote>
        </AdminContext>
      );
    }
    const view = render(<View />);
    await waitFor(() => expect(dataProvider.getGrid).toHaveBeenCalledTimes(1));
    await screen.findByText('Alice');
    await act(() => new Promise((resolve) => setTimeout(resolve, 100)));
    const grid = ref.current!.instance();
    const store = grid.getDataSource().store();
    expect(grid.option('pager.visible')).toBe(false);
    expect(grid.option('groupPanel.visible')).toBe(false);
    expect(grid.option('selection.mode')).toBe('none');
    expect(dataProvider.getGrid.mock.calls[0]![1].loadOptions).toMatchObject({
      skip: 0,
      take: 50,
      requireTotalCount: false,
    });
    expect(contentReady).toHaveBeenCalled();
    view.rerender(<View />);
    await act(() => new Promise((resolve) => setTimeout(resolve, 50)));
    expect(grid.getDataSource().store()).toBe(store);
  });

  it.each([
    { height: undefined, message: 'constrained height' },
    { height: 'auto', message: 'constrained height' },
    { height: 0, message: 'constrained height' },
    { height: 400, groupPaging: true, grouping: { autoExpandAll: false }, message: 'groupPaging' },
    { height: 400, paging: { pageIndex: 1 }, message: 'pageIndex 0' },
  ])('rejects incompatible infinite options before fetching: %j', async ({ message, ...props }) => {
    const dataProvider = provider();
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      render(
        <AdminContext dataProvider={dataProvider}>
          <Boundary>
            <DatagridDXRemote resource="items" scrolling={{ mode: 'infinite' }} {...props} />
          </Boundary>
        </AdminContext>
      );
      expect(await screen.findByRole('alert')).toHaveTextContent(message);
      expect(dataProvider.getGrid).not.toHaveBeenCalled();
    } finally {
      log.mockRestore();
    }
  });

  it('rejects grouping configured through native JSX children', async () => {
    const dataProvider = provider();
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      render(
        <AdminContext dataProvider={dataProvider}>
          <Boundary>
            <DatagridDXRemote resource="items" height={400}>
              <Scrolling mode="infinite" />
              <Column dataField="name" groupIndex={0} />
            </DatagridDXRemote>
          </Boundary>
        </AdminContext>
      );
      expect(await screen.findByRole('alert')).toHaveTextContent('does not support grouping');
      expect(dataProvider.getGrid).not.toHaveBeenCalled();
    } finally {
      log.mockRestore();
    }
  });
});
