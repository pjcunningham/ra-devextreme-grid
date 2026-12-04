import { useCallback, useRef, useState } from 'react';
import { Column, Summary, TotalItem, type DataGridRef } from 'devextreme-react/data-grid';
import { DatagridDXRemote } from '../../../../src';
import type { Customer } from './App';
import { DemoIntro } from './DemoIntro';

export function InfiniteRemoteCustomerList() {
  const gridRef = useRef<DataGridRef<Customer, number>>(null);
  const [error, setError] = useState<string | null>(null);
  const handleError = useCallback((event: { error?: unknown }) => {
    setError(event.error instanceof Error ? event.error.message : 'Could not load records.');
  }, []);
  const reload = useCallback(async () => {
    try {
      await gridRef.current?.instance().refresh();
      setError(null);
    } catch (error) {
      handleError({ error });
    }
  }, [handleError]);

  return (
    <div className="demo-page">
      <DemoIntro />
      <h2 className="demo-page-title">Infinite Remote Customers</h2>
      <p>Scroll inside the grid to fetch more customers, in batches of 50.</p>
      {error && (
        <div role="alert" className="app-error-alert">
          {error}{' '}
          <button type="button" onClick={() => void reload()}>
            Reload results
          </button>
        </div>
      )}
      <DatagridDXRemote<Customer>
        ref={gridRef}
        height="max(320px, calc(100dvh - 380px))"
        scrolling={{ mode: 'infinite', preloadEnabled: false }}
        paging={{ pageSize: 50 }}
        sorting={{ mode: 'multiple' }}
        filterRow={{ visible: true }}
        onDataErrorOccurred={handleError}
        layoutPreferenceKey="example.customers.infiniteRemote.layout"
        showBorders
        showRowLines
        columnAutoWidth
        allowColumnReordering
        allowColumnResizing
        columnChooser={{ enabled: true, mode: 'select' }}
      >
        <Column dataField="id" caption="ID" dataType="number" width={80} />
        <Column dataField="name" caption="Name" dataType="string" />
        <Column dataField="company" caption="Company" dataType="string" />
        <Column dataField="city" caption="City" dataType="string" />
        <Column dataField="country" caption="Country" dataType="string" />
        <Column dataField="active" caption="Active" dataType="boolean" />
        <Column dataField="age" caption="Age" dataType="number" />
        <Column dataField="joined_on" caption="Joined On" dataType="date" format="yyyy-MM-dd" />
        <Summary>
          <TotalItem
            column="id"
            summaryType="count"
            showInColumn="name"
            displayFormat="Customers: {0}"
          />
          <TotalItem
            column="age"
            summaryType="avg"
            displayFormat="Average age: {0}"
            valueFormat={{ type: 'fixedPoint', precision: 2 }}
          />
        </Summary>
      </DatagridDXRemote>
    </div>
  );
}
