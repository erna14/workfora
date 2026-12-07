import { useMemo } from 'react'
import { createDataTableHelper, DataTable } from '@/components/list'
import { QueryState } from '@/components/ui/QueryState'
import { useLeaveTypesQuery } from '../hooks'
import type { LeaveType } from '../types'

const helper = createDataTableHelper<LeaveType>()

export function LeaveTypesPanel() {
  const query = useLeaveTypesQuery()
  const rows = query.data ?? []
  const columns = useMemo(
    () =>
      helper.columns([
        helper.accessor('name', { header: 'Name' }),
        helper.accessor('code', { header: 'Code' }),
        helper.accessor('paid', { header: 'Pay', cell: ({ getValue }) => (getValue() ? 'Paid' : 'Unpaid') }),
        helper.accessor('maxDaysPerYear', {
          header: 'Annual allowance',
          cell: ({ getValue }) => (getValue() == null ? 'No cap' : `${getValue()} days`),
        }),
        helper.accessor((row) => row.description ?? '—', { id: 'description', header: 'Description' }),
      ]),
    [],
  )

  return (
    <QueryState
      isLoading={query.isLoading}
      isError={query.isError}
      error={query.error}
      onRetry={() => void query.refetch()}
      isEmpty={!query.isLoading && !query.isError && rows.length === 0}
      emptyTitle="No leave types"
      emptyDescription="New organizations receive Annual, Sick, and Unpaid leave when they are created."
    >
      <DataTable
        data={rows}
        columns={columns}
        page={0}
        pageSize={Math.max(rows.length, 1)}
        totalPages={1}
        totalElements={rows.length}
        onPageChange={() => undefined}
        getRowId={(row) => row.id}
      />
    </QueryState>
  )
}
