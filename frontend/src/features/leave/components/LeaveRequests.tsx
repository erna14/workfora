import { Group, Select, Text, TextInput } from '@mantine/core'
import { DatePickerInput } from '@mantine/dates'
import { Search } from 'lucide-react'
import { useMemo, useState } from 'react'
import { createDataTableHelper, DataTable, TableFilterActions, TableToolbar, usePagedListState } from '@/components/list'
import { StatusBadge } from '@/components/shared/StatusBadge'
import { UserAvatar } from '@/components/shared/UserAvatar'
import { QueryState } from '@/components/ui/QueryState'
import { useDepartmentsQuery } from '@/features/organization/hooks'
import { formatDays, formatIsoDate } from '../dates'
import { useLeaveAccess, useLeaveRequestsQuery, useLeaveTypesQuery } from '../hooks'
import type { LeaveRequest, LeaveStatus } from '../types'

const helper = createDataTableHelper<LeaveRequest>()

const STATUSES: Array<{ value: LeaveStatus; label: string }> = [
  { value: 'PENDING', label: 'Pending' },
  { value: 'APPROVED', label: 'Approved' },
  { value: 'REJECTED', label: 'Rejected' },
  { value: 'WITHDRAWN', label: 'Withdrawn' },
]

interface LeaveRequestsProps {
  onOpen: (request: LeaveRequest) => void
}

function toIsoDate(value: string | Date | null): string {
  if (!value) return ''
  if (typeof value === 'string') return value.slice(0, 10)
  const year = value.getFullYear()
  const month = String(value.getMonth() + 1).padStart(2, '0')
  const day = String(value.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export function LeaveRequests({ onOpen }: LeaveRequestsProps) {
  const { canSeeOthers } = useLeaveAccess()
  const list = usePagedListState<LeaveStatus>()
  const [departmentId, setDepartmentId] = useState<string | null>(null)
  const [leaveTypeId, setLeaveTypeId] = useState<string | null>(null)
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const types = useLeaveTypesQuery()
  const departments = useDepartmentsQuery({ activeOnly: true })
  const query = useLeaveRequestsQuery({
    page: list.page,
    size: list.pageSize,
    search: canSeeOthers ? list.debouncedSearch || undefined : undefined,
    status: list.status || undefined,
    departmentId: canSeeOthers ? departmentId || undefined : undefined,
    leaveTypeId: leaveTypeId || undefined,
    from: from || undefined,
    to: to || undefined,
  })

  const columns = useMemo(
    () =>
      helper.columns([
        helper.accessor((row) => row.employeeName ?? '—', {
          id: 'employee',
          header: 'Employee',
          cell: ({ row }) => (
            <Group gap="sm" wrap="nowrap">
              <UserAvatar id={row.original.employeeId} name={row.original.employeeName} />
              <Text size="sm" fw={500}>
                {row.original.employeeName ?? '—'}
              </Text>
            </Group>
          ),
        }),
        helper.accessor((row) => row.leaveTypeName ?? '—', { id: 'type', header: 'Type' }),
        helper.accessor((row) => row.departmentName ?? '—', { id: 'department', header: 'Department' }),
        helper.accessor('startDate', { header: 'Start', cell: ({ getValue }) => formatIsoDate(getValue()) }),
        helper.accessor('endDate', { header: 'End', cell: ({ getValue }) => formatIsoDate(getValue()) }),
        helper.accessor('days', { header: 'Days', cell: ({ getValue }) => formatDays(getValue()) }),
        helper.accessor('status', {
          header: 'Status',
          cell: ({ getValue }) => <StatusBadge status={getValue()} />,
        }),
      ]),
    [],
  )

  const filtersDirty = list.filtersDirty || Boolean(departmentId || leaveTypeId || from || to)

  return (
    <>
      <TableToolbar
        filtersActive={filtersDirty}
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
            <Select
              placeholder="Status"
              clearable
              data={STATUSES}
              value={list.status}
              onChange={(value) => list.setStatus(value as LeaveStatus | null)}
            />
            <Select
              placeholder="Leave type"
              clearable
              data={(types.data ?? []).map((type) => ({ value: type.id, label: type.name }))}
              value={leaveTypeId}
              onChange={(value) => {
                setLeaveTypeId(value)
                list.setPage(0)
              }}
            />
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
            <DatePickerInput
              placeholder="From"
              clearable
              value={from || null}
              valueFormat="MMM D, YYYY"
              onChange={(value) => {
                setFrom(toIsoDate(value))
                list.setPage(0)
              }}
            />
            <DatePickerInput
              placeholder="To"
              clearable
              value={to || null}
              valueFormat="MMM D, YYYY"
              onChange={(value) => {
                setTo(toIsoDate(value))
                list.setPage(0)
              }}
            />
          </>
        }
        actions={
          <TableFilterActions
            dirty={filtersDirty}
            refreshing={query.isFetching}
            onRefresh={() => void query.refetch()}
            onClear={() => {
              list.clearFilters()
              setDepartmentId(null)
              setLeaveTypeId(null)
              setFrom('')
              setTo('')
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
        emptyTitle="No leave requests"
        emptyDescription="Submit a request or change the filters."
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
          onRowClick={onOpen}
        />
      </QueryState>
    </>
  )
}
