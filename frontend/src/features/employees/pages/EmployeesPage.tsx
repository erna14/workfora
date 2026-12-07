import { Button, Group, Select, TextInput } from '@mantine/core'
import { notifications } from '@mantine/notifications'
import { useNavigate } from 'react-router'
import { Plus, Search } from 'lucide-react'
import { useCallback, useMemo, useState } from 'react'
import { useAuth } from '@/app/providers/AuthProvider'
import { BulkEditDrawer, ConfirmBulkDrawer, createDataTableHelper, DataTable, TableBulkActions, TableFilterActions, TableRowActions, TableToolbar, useDrawerList, usePagedListState, useRowSelection } from '@/components/list'
import { StatusBadge } from '@/components/shared/StatusBadge'
import { UserAvatar } from '@/components/shared/UserAvatar'
import { AppDrawer } from '@/components/ui/AppDrawer'
import { PageHeader } from '@/components/ui/PageHeader'
import { QueryState } from '@/components/ui/QueryState'
import { errorMessage, formatDate, fullName } from '@/utils/format'
import { useDepartmentsQuery } from '@/features/organization/hooks'
import { EmployeeBulkForm } from '../components/EmployeeBulkForm'
import { EmployeeForm } from '../components/EmployeeForm'
import { useActivateEmployeeMutation, useBulkDeactivateEmployeesMutation, useBulkUpdateEmployeesMutation, useCreateEmployeeMutation, useDeactivateEmployeeMutation, useEmployeesQuery } from '../hooks'
import type { EmployeeBulkValues, EmployeeFormValues } from '../schemas'
import { bulkOutcomeNotice, deactivateConfirmation, employeeBulkPatch, employeeLabel } from '../structure'
import { EMPLOYEE_STATUSES, type EmployeeListItem } from '../types'

const helper = createDataTableHelper<EmployeeListItem>()

export default function EmployeesPage() {
  const navigate = useNavigate()
  const { hasPermission } = useAuth()
  const canWrite = hasPermission('employee:write')

  const list = usePagedListState()
  const [departmentId, setDepartmentId] = useState<string | null>(null)
  const [creating, setCreating] = useState(false)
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
    page: list.page,
    size: list.pageSize,
    search: list.debouncedSearch || undefined,
    status: (list.status as EmployeeListItem['status'] | null) || undefined,
    departmentId: departmentId || undefined,
  })

  const createMutation = useCreateEmployeeMutation()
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
              <UserAvatar
                id={row.original.id}
                firstName={row.original.firstName}
                lastName={row.original.lastName}
              />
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
  const filtersDirty = list.filtersDirty || departmentId !== null
  const selectableForDeactivate = selection.selectedRows.filter((employee) => employee.status === 'ACTIVE')

  return (
    <>
      <PageHeader
        title="Employees"
        description="Directory of people across the organization"
        actions={
          canWrite ? (
            <Button leftSection={<Plus size={16} />} onClick={() => setCreating(true)}>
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
              value={list.search}
              onChange={(event) => list.setSearch(event.currentTarget.value)}
            />
            <Select
              placeholder="Status"
              clearable
              data={[...EMPLOYEE_STATUSES]}
              value={list.status}
              onChange={(value) => list.setStatus(value)}
            />
            <Select
              placeholder="Department"
              clearable
              searchable
              data={departmentOptions}
              value={departmentId}
              onChange={(value) => {
                setDepartmentId(value)
                list.setPage(0)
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
                list.clearFilters()
                setDepartmentId(null)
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
          page={query.data?.meta.page ?? list.page}
          pageSize={query.data?.meta.size ?? list.pageSize}
          totalPages={query.data?.meta.totalPages ?? 0}
          totalElements={query.data?.meta.totalElements ?? 0}
          onPageChange={list.setPage}
          onPageSizeChange={list.setPageSize}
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

      <AppDrawer opened={creating} onClose={() => setCreating(false)} title="Add employee" size={550}>
        {creating ? (
          <EmployeeForm
            submitLabel="Create employee"
            onCancel={() => setCreating(false)}
            onSubmit={async (values: EmployeeFormValues) => {
              const created = await createMutation.mutateAsync({
                ...values,
                personalEmail: values.personalEmail || null,
                phone: values.phone || null,
                hireDate: values.hireDate || null,
                dateOfBirth: values.dateOfBirth || null,
                departmentId: values.departmentId || null,
                positionId: values.positionId || null,
                teamId: values.teamId || null,
                managerId: values.managerId || null,
                locationId: values.locationId || null,
                jobTitle: values.jobTitle || null,
              })
              setCreating(false)
              void navigate(`/employees/${created.id}`)
            }}
          />
        ) : null}
      </AppDrawer>

      <BulkEditDrawer
        opened={bulkEdit}
        busy={busy}
        errors={bulkErrors}
        title={`Edit ${selection.selectedRows.length} ${selection.selectedRows.length === 1 ? 'employee' : 'employees'}`}
        onClose={() => setBulkEdit(false)}
      >
        <EmployeeBulkForm
          count={selection.selectedRows.length}
          onCancel={() => setBulkEdit(false)}
          onSubmit={applyBulkEdit}
        />
      </BulkEditDrawer>

      <ConfirmBulkDrawer
        opened={deleteOpened}
        title={confirmation.title}
        body={confirmation.body}
        errors={deleteErrors}
        busy={busy}
        confirmLabel={
          pendingDelete.length === 1
            ? 'Deactivate employee'
            : `Deactivate ${pendingDelete.length} employees`
        }
        onClose={() => setDeleteVisible(false)}
        onConfirm={() => void confirmDeactivate()}
        onExitTransitionEnd={clearDeleteAfterClose}
      />
    </>
  )
}
