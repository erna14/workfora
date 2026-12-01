import { Button, Group, Select, Stack, Text, TextInput } from '@mantine/core'
import { notifications } from '@mantine/notifications'
import { Link, useNavigate } from 'react-router'
import { Plus, Search } from 'lucide-react'
import { useCallback, useMemo, useState } from 'react'
import { useAuth } from '../../app/providers/AuthProvider'
import { StatusBadge } from '../../components/shared/StatusBadge'
import { UserAvatar } from '../../components/shared/UserAvatar'
import { AppDrawer } from '../../components/ui/AppDrawer'
import { createDataTableHelper, DataTable } from '../../components/ui/DataTable'
import { PageHeader } from '../../components/ui/PageHeader'
import { QueryState } from '../../components/ui/QueryState'
import { TableBulkActions } from '../../components/ui/TableBulkActions'
import { TableFilterActions } from '../../components/ui/TableFilterActions'
import { TableRowActions } from '../../components/ui/TableRowActions'
import { TableToolbar } from '../../components/ui/TableToolbar'
import { useDrawerList } from '../../components/ui/useDrawerList'
import { useRowSelection } from '../../components/ui/useRowSelection'
import { useDebouncedValue } from '../../hooks/useDebouncedValue'
import { EMPLOYEE_STATUSES, type EmployeeListItem } from '../../types/employee'
import { errorMessage, formatDate, fullName } from '../../utils/format'
import { useDepartmentsQuery } from '../organization/hooks'
import { EmployeeBulkForm } from './EmployeeBulkForm'
import {
  useActivateEmployeeMutation,
  useBulkDeactivateEmployeesMutation,
  useBulkUpdateEmployeesMutation,
  useDeactivateEmployeeMutation,
  useEmployeesQuery,
} from './hooks'
import type { EmployeeBulkValues } from './schemas'
import {
  bulkOutcomeNotice,
  deactivateConfirmation,
  employeeBulkPatch,
  employeeLabel,
} from './structure'

const helper = createDataTableHelper<EmployeeListItem>()

export default function EmployeesPage() {
  const navigate = useNavigate()
  const { hasPermission } = useAuth()
  const canWrite = hasPermission('employee:write')

  const [page, setPage] = useState(0)
  const [pageSize, setPageSize] = useState(20)
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState<string | null>(null)
  const [departmentId, setDepartmentId] = useState<string | null>(null)
  const [debouncedSearch] = useDebouncedValue(search, 300)
  const [bulkEdit, setBulkEdit] = useState(false)
  const [bulkErrors, setBulkErrors] = useState<string[]>([])
  const {
    opened: deleteOpened,
    items: pendingDelete,
    errors: deleteErrors,
    setErrors: setDeleteErrors,
    setItems: setPendingDelete,
    setVisible: setDeleteVisible,
    ask: askDelete,
    onExitTransitionEnd: clearDeleteAfterClose,
  } = useDrawerList<EmployeeListItem>()

  const departments = useDepartmentsQuery()
  const query = useEmployeesQuery({
    page,
    size: pageSize,
    search: debouncedSearch || undefined,
    status: (status as EmployeeListItem['status'] | null) || undefined,
    departmentId: departmentId || undefined,
  })

  const activateMutation = useActivateEmployeeMutation()
  const deactivateMutation = useDeactivateEmployeeMutation()
  const bulkDeactivate = useBulkDeactivateEmployeesMutation()
  const bulkUpdate = useBulkUpdateEmployeesMutation()
  const busy = bulkDeactivate.isPending || bulkUpdate.isPending

  const departmentNameById = useMemo(() => {
    const map = new Map<string, string>()
    for (const department of departments.data?.data ?? []) {
      map.set(department.id, department.name)
    }
    return map
  }, [departments.data])

  const tableRows = useMemo(
    () =>
      (query.data?.data ?? []).map((employee) => ({
        ...employee,
        departmentName:
          employee.departmentName ??
          (employee.departmentId ? departmentNameById.get(employee.departmentId) ?? null : null),
      })),
    [departmentNameById, query.data?.data],
  )
  const selection = useRowSelection(tableRows)

  const departmentOptions = useMemo(
    () =>
      (departments.data?.data ?? []).map((department) => ({
        value: department.id,
        label: department.name,
      })),
    [departments.data],
  )

  const openProfile = useCallback(
    (employee: EmployeeListItem, editing = false) => {
      void navigate(`/employees/${employee.id}`, editing ? { state: { editing: true } } : undefined)
    },
    [navigate],
  )

  const changeStatus = useCallback(
    (employee: EmployeeListItem) => {
      if (employee.status === 'ACTIVE') {
        void deactivateMutation.mutateAsync(employee.id)
        return
      }
      void activateMutation.mutateAsync(employee.id)
    },
    [activateMutation, deactivateMutation],
  )

  const columns = useMemo(
    () =>
      helper.columns([
        helper.accessor((row) => fullName(row.firstName, row.lastName), {
          id: 'name',
          header: 'Employee',
          cell: ({ row }) => (
            <Group gap="sm" wrap="nowrap">
              <UserAvatar firstName={row.original.firstName} lastName={row.original.lastName} />
              <div>
                <div style={{ fontWeight: 500 }}>
                  {fullName(row.original.firstName, row.original.lastName)}
                </div>
                <div style={{ fontSize: 12, color: 'var(--mantine-color-dimmed)' }}>
                  {row.original.workEmail}
                </div>
              </div>
            </Group>
          ),
        }),
        helper.accessor('employeeNumber', { header: 'ID' }),
        helper.accessor((row) => row.departmentName ?? '—', { id: 'department', header: 'Department' }),
        helper.accessor((row) => row.jobTitle ?? row.positionTitle ?? '—', {
          id: 'title',
          header: 'Title',
        }),
        helper.accessor('status', {
          header: 'Status',
          cell: ({ getValue }) => <StatusBadge status={getValue()} />,
        }),
        helper.accessor('hireDate', {
          header: 'Hire date',
          cell: ({ getValue }) => formatDate(getValue()),
        }),
        helper.display({
          id: 'actions',
          header: '',
          cell: ({ row }) => (
            <TableRowActions
              onView={() => openProfile(row.original)}
              onEdit={canWrite ? () => openProfile(row.original, true) : undefined}
              onToggleActive={canWrite ? () => changeStatus(row.original) : undefined}
              active={row.original.status === 'ACTIVE'}
              onDelete={
                canWrite && row.original.status === 'ACTIVE'
                  ? () => askDelete([row.original])
                  : undefined
              }
            />
          ),
        }),
      ]),
    [askDelete, canWrite, changeStatus, openProfile],
  )

  async function confirmDeactivate() {
    if (pendingDelete.length === 0 || busy) return
    setDeleteErrors([])
    try {
      const result = await bulkDeactivate.mutateAsync(
        pendingDelete.map((employee) => ({ id: employee.id, label: employeeLabel(employee) })),
      )
      if (result.succeededIds.length > 0) selection.remove(result.succeededIds)
      const succeeded = new Set(result.succeededIds)
      const remaining = pendingDelete.filter((employee) => !succeeded.has(employee.id))
      setDeleteErrors(result.failures)
      if (remaining.length === 0) setDeleteVisible(false)
      else setPendingDelete(remaining)
      notifications.show(bulkOutcomeNotice('deactivated', result))
    } catch (error) {
      notifications.show({ color: 'red', message: errorMessage(error) })
    }
  }

  async function applyBulkEdit(values: EmployeeBulkValues) {
    const patch = employeeBulkPatch(values)
    const targets = selection.selectedRows
    if (!patch || targets.length === 0 || busy) return
    try {
      const result = await bulkUpdate.mutateAsync(
        targets.map((employee) => ({
          id: employee.id,
          label: employeeLabel(employee),
          payload: patch,
        })),
      )
      if (result.succeededIds.length > 0) selection.remove(result.succeededIds)
      setBulkErrors(result.failures)
      if (result.failures.length === 0) setBulkEdit(false)
      notifications.show(bulkOutcomeNotice('updated', result))
    } catch (error) {
      notifications.show({ color: 'red', message: errorMessage(error) })
    }
  }

  const confirmation = deactivateConfirmation(pendingDelete.map((employee) => employeeLabel(employee)))
  const filtersDirty = search !== '' || status !== null || departmentId !== null
  const selectableForDeactivate = selection.selectedRows.filter((employee) => employee.status === 'ACTIVE')

  return (
    <>
      <PageHeader
        title="Employees"
        description="Directory of people across the organization"
        actions={
          canWrite ? (
            <Button component={Link} to="/employees/new" leftSection={<Plus size={16} />}>
              Add employee
            </Button>
          ) : null
        }
      />

      <TableToolbar
        filtersActive={filtersDirty}
        filters={
          <>
            <TextInput
              placeholder="Search by name, email, or ID"
              leftSection={<Search size={16} />}
              value={search}
              onChange={(event) => {
                setSearch(event.currentTarget.value)
                setPage(0)
              }}
            />
            <Select
              placeholder="Status"
              clearable
              data={[...EMPLOYEE_STATUSES]}
              value={status}
              onChange={(value) => {
                setStatus(value)
                setPage(0)
              }}
            />
            <Select
              placeholder="Department"
              clearable
              searchable
              data={departmentOptions}
              value={departmentId}
              onChange={(value) => {
                setDepartmentId(value)
                setPage(0)
              }}
            />
          </>
        }
        actions={
          <>
            <TableFilterActions
              dirty={filtersDirty}
              refreshing={query.isFetching}
              onRefresh={() => void query.refetch()}
              onClear={() => {
                setSearch('')
                setStatus(null)
                setDepartmentId(null)
                setPage(0)
              }}
            />
            {canWrite ? (
              <TableBulkActions
                count={selection.selectedIds.length}
                singular="employee"
                plural="employees"
                removeVerb="Deactivate"
                onEdit={() => {
                  setBulkErrors([])
                  setBulkEdit(true)
                }}
                onDelete={() => {
                  if (selectableForDeactivate.length === 0) {
                    notifications.show({
                      color: 'yellow',
                      message: 'Select at least one active employee to deactivate',
                    })
                    return
                  }
                  askDelete(selectableForDeactivate)
                }}
              />
            ) : null}
          </>
        }
      />

      <QueryState
        isLoading={query.isLoading}
        isError={query.isError}
        error={query.error}
        onRetry={() => void query.refetch()}
        isEmpty={!query.isLoading && !query.isError && tableRows.length === 0}
        emptyTitle="No employees found"
        emptyDescription="Create an employee or adjust your filters."
      >
        <DataTable
          data={tableRows}
          columns={columns}
          page={query.data?.meta.page ?? page}
          pageSize={query.data?.meta.size ?? pageSize}
          totalPages={query.data?.meta.totalPages ?? 0}
          totalElements={query.data?.meta.totalElements ?? 0}
          onPageChange={setPage}
          onPageSizeChange={(size) => {
            setPageSize(size)
            setPage(0)
          }}
          getRowId={(row) => row.id}
          onRowClick={(row) => openProfile(row)}
          selection={
            canWrite
              ? {
                  selectedIds: selection.selectedIds,
                  onSelectedIdsChange: selection.onSelectedIdsChange,
                  getRowLabel: (row) => employeeLabel(row),
                }
              : undefined
          }
        />
      </QueryState>

      <AppDrawer
        opened={bulkEdit}
        onClose={() => {
          if (!busy) setBulkEdit(false)
        }}
        title={`Edit ${selection.selectedRows.length} ${selection.selectedRows.length === 1 ? 'employee' : 'employees'}`}
      >
        {bulkErrors.length > 0 ? (
          <Stack gap={4} mb="md">
            {bulkErrors.map((line) => (
              <Text key={line} size="sm" c="red">
                {line}
              </Text>
            ))}
          </Stack>
        ) : null}
        {bulkEdit ? (
          <EmployeeBulkForm
            count={selection.selectedRows.length}
            onCancel={() => setBulkEdit(false)}
            onSubmit={applyBulkEdit}
          />
        ) : null}
      </AppDrawer>

      <AppDrawer
        opened={deleteOpened}
        onClose={() => {
          if (!busy) setDeleteVisible(false)
        }}
        onExitTransitionEnd={clearDeleteAfterClose}
        title={confirmation.title}
      >
        <Stack>
          <Text size="sm">{confirmation.body}</Text>
          {deleteErrors.map((line) => (
            <Text key={line} size="sm" c="red">
              {line}
            </Text>
          ))}
          <Group justify="flex-end">
            <Button variant="default" disabled={busy} onClick={() => setDeleteVisible(false)}>
              Cancel
            </Button>
            <Button color="red" loading={busy} onClick={() => void confirmDeactivate()}>
              {pendingDelete.length === 1 ? 'Deactivate employee' : `Deactivate ${pendingDelete.length} employees`}
            </Button>
          </Group>
        </Stack>
      </AppDrawer>
    </>
  )
}
