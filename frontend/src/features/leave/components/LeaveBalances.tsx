import { Select, TextInput } from '@mantine/core'
import { Search } from 'lucide-react'
import { useMemo, useState } from 'react'
import { createDataTableHelper, DataTable, TableFilterActions, TableToolbar, usePagedListState } from '@/components/list'
import { QueryState } from '@/components/ui/QueryState'
import { useDepartmentsQuery } from '@/features/organization/hooks'
import { formatDays } from '../dates'
import { useLeaveAccess, useLeaveBalancesQuery } from '../hooks'
import type { LeaveBalance } from '../types'
import classes from '../pages/LeavePage.module.css'

const helper = createDataTableHelper<LeaveBalance>()

export function LeaveBalances() {
  const { canSeeOthers } = useLeaveAccess()
  const list = usePagedListState()
  const [year, setYear] = useState(String(new Date().getFullYear()))
  const [departmentId, setDepartmentId] = useState<string | null>(null)
  const departments = useDepartmentsQuery({ activeOnly: true })
  const query = useLeaveBalancesQuery({
    page: list.page,
    size: list.pageSize,
    year: Number(year) || new Date().getFullYear(),
    search: canSeeOthers ? list.debouncedSearch || undefined : undefined,
    departmentId: canSeeOthers ? departmentId || undefined : undefined,
  })

  const columns = useMemo(
    () =>
      helper.columns([
        helper.accessor((row) => row.employeeName ?? '—', { id: 'employee', header: 'Employee' }),
        helper.accessor((row) => row.departmentName ?? '—', { id: 'department', header: 'Department' }),
        helper.accessor((row) => row.leaveTypeName ?? '—', { id: 'type', header: 'Type' }),
        helper.accessor('entitled', {
          header: 'Entitled',
          cell: ({ row }) => (row.original.unlimited ? 'No cap' : formatDays(row.original.entitled)),
        }),
        helper.accessor('used', { header: 'Used', cell: ({ getValue }) => formatDays(getValue()) }),
        helper.accessor('pending', { header: 'Pending', cell: ({ getValue }) => formatDays(getValue()) }),
        helper.accessor('available', {
          header: 'Available',
          cell: ({ row }) => {
            if (row.original.unlimited) return <span className={classes.available}>No cap</span>
            const available = row.original.available ?? 0
            return <span className={available <= 0 ? `${classes.available} ${classes.low}` : classes.available}>{formatDays(available)}</span>
          },
        }),
      ]),
    [],
  )

  const years = [0, 1, 2].map((offset) => {
    const value = String(new Date().getFullYear() + 1 - offset)
    return { value, label: value }
  })

  return (
    <>
      <TableToolbar
        filtersActive={Boolean(list.search || departmentId || year !== String(new Date().getFullYear()))}
        filters={
          <>
            {canSeeOthers ? (
              <TextInput
                placeholder="Search employee"
                leftSection={<Search size={16} />}
                value={list.search}
                onChange={(event) => list.setSearch(event.currentTarget.value)}
              />
            ) : null}
            <Select data={years} value={year} onChange={(value) => value && setYear(value)} aria-label="Year" />
            {canSeeOthers ? (
              <Select
                placeholder="Department"
                clearable
                searchable
                data={(departments.data?.data ?? []).map((department) => ({
                  value: department.id,
                  label: department.name,
                }))}
                value={departmentId}
                onChange={(value) => {
                  setDepartmentId(value)
                  list.setPage(0)
                }}
              />
            ) : null}
          </>
        }
        actions={
          <TableFilterActions
            dirty={Boolean(list.search || departmentId)}
            refreshing={query.isFetching}
            onRefresh={() => void query.refetch()}
            onClear={() => {
              list.clearFilters()
              setDepartmentId(null)
              setYear(String(new Date().getFullYear()))
            }}
          />
        }
      />
      <QueryState
        isLoading={query.isLoading}
        isError={query.isError}
        error={query.error}
        onRetry={() => void query.refetch()}
        isEmpty={!query.isLoading && !query.isError && (query.data?.data.length ?? 0) === 0}
        emptyTitle="No leave balances"
        emptyDescription="A balance is created the first time someone requests that leave type for the year."
      >
        <DataTable
          data={query.data?.data ?? []}
          columns={columns}
          page={query.data?.meta.page ?? list.page}
          pageSize={query.data?.meta.size ?? list.pageSize}
          totalPages={query.data?.meta.totalPages ?? 0}
          totalElements={query.data?.meta.totalElements ?? 0}
          onPageChange={list.setPage}
          onPageSizeChange={list.setPageSize}
          getRowId={(row) => row.id}
        />
      </QueryState>
    </>
  )
}
