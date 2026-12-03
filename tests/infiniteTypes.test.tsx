import { createRef } from 'react';
import { describe, expect, expectTypeOf, it } from 'vitest';
import { Column, type DataGridRef } from 'devextreme-react/data-grid';
import type { RaRecord } from 'react-admin';
import { DatagridDXInfinite, type DatagridDXInfiniteProps } from '../src';

interface Customer extends RaRecord<string> {
  name: string;
}

describe('infinite grid public types', () => {
  it('preserves record, key, ref, and native event types', () => {
    const element = (
      <DatagridDXInfinite<Customer>
        ref={createRef<DataGridRef<Customer, string>>()}
        height={500}
        loadMoreThreshold={80}
        selection
        filtering
        rowClick="edit"
        scrolling={{ useNative: true, rowRenderingMode: 'virtual' }}
        onRowClick={(event) => {
          expectTypeOf(event.data).toEqualTypeOf<Customer>();
          expectTypeOf(event.key).toEqualTypeOf<string>();
        }}
      >
        <Column dataField="name" />
      </DatagridDXInfinite>
    );
    expect(element).toBeDefined();
  });

  it('requires height and excludes competing paging and grouping options', () => {
    // @ts-expect-error A constrained viewport is required.
    const missingHeight: DatagridDXInfiniteProps = {};
    const paging: DatagridDXInfiniteProps = {
      height: 500,
      // @ts-expect-error React-Admin owns paging.
      paging: { enabled: true },
    };
    const grouping: DatagridDXInfiniteProps = {
      height: 500,
      // @ts-expect-error Grouping is outside the initial infinite-grid scope.
      grouping: { autoExpandAll: true },
    };
    const nativeInfinite: DatagridDXInfiniteProps = {
      height: 500,
      // @ts-expect-error Native data paging must not compete with React-Admin.
      scrolling: { mode: 'infinite' },
    };
    expect([missingHeight, paging, grouping, nativeInfinite]).toHaveLength(4);
  });
});
