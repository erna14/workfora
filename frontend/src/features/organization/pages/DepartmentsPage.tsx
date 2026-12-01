import { Button, Group, Select, Stack, Text, TextInput } from '@mantine/core'
import { notifications } from '@mantine/notifications'
import { Plus, Search } from 'lucide-react'
import { useCallback, useMemo, useState } from 'react'
import { useAuth } from '@/app/providers/AuthProvider'
import {
  BulkEditDrawer,
  ConfirmBulkDrawer,
  createDataTableHelper,
  DataTable,
  TableBulkActions,
  TableFilterActions,
  TableRowActions,
  TableToolbar,
  useDrawerList,
  useEditorDrawer,
  usePagedListState,
  useRowSelection,
} from '@/components/list'
import { StatusBadge } from '@/components/shared/StatusBadge'
import { AppDrawer } from '@/components/ui/AppDrawer'
import { PageHeader } from '@/components/ui/PageHeader'
import { QueryState } from '@/components/ui/QueryState'
import { errorMessage, formatDateTime } from '@/utils/format'
import { DepartmentBulkForm } from '../components/DepartmentBulkForm'
import { DepartmentForm } from '../components/DepartmentForm'
import {
  useBulkDeleteDepartmentsMutation,
  useBulkUpdateDepartmentsMutation,
  useCreateDepartmentMutation,
  useDepartmentListQuery,
  useDepartmentStatusMutation,
  useUpdateDepartmentMutation,
} from '../hooks'
import type { DepartmentBulkValues, DepartmentFormValues } from '../schemas'
import {
  bulkDeleteConfirmation,
  bulkOutcomeNotice,
  departmentBulkPatch,
  departmentSortOptions,
  departmentWriteFromBulk,
  orgUnitStatusOptions,
  parseOrgUnitStatus,
} from '../structure'
import type { Department, OrgUnitStatus } from '../types'

const helper = createDataTableHelper<Department>()

export default function DepartmentsPage() {
  const { user, hasPermission } = useAuth()
  const organizationId = user?.organizationId ?? null
  const canCreate = hasPermission('department:create')
  const canUpdate = hasPermission('department:update')
  const canDelete = hasPermission('department:delete')

  const list = usePagedListState<OrgUnitStatus>({ initialSort: 'name,asc' })
  const { mode, selected, open, close } = useEditorDrawer<Department>()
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
  } = useDrawerList<Department>()

  const query = useDepartmentListQuery({
    page: list.page,
    size: list.pageSize,
    search: list.debouncedSearch || undefined,
    status: list.status ?? undefined,
    sort: list.sort,
  })

  const createMutation = useCreateDepartmentMutation()
  const updateMutation = useUpdateDepartmentMutation()
  const statusMutation = useDepartmentStatusMutation()
  const bulkDelete = useBulkDeleteDepartmentsMutation()
  const bulkUpdate = useBulkUpdateDepartmentsMutation()
  const busy = bulkDelete.isPending || bulkUpdate.isPending
  const rows = query.data?.data
  const selection = useRowSelection(rows)

  const { mutate: changeDepartmentStatus } = statusMutation
  const changeStatus = useCallback(
    (department: Department, next: OrgUnitStatus) => {
      changeDepartmentStatus(
        { id: department.id, status: next },
        {
          onSuccess: () => {
            notifications.show({
              color: 'green',
              message: next === 'ACTIVE' ? 'Department reactivated' : 'Department deactivated',
            })
          },
        },
      )
    },
    [changeDepartmentStatus],
  )

  const columns = useMemo(
    () =>
      helper.columns([
        helper.accessor('name', { header: 'Name' }),
        helper.accessor('code', { header: 'Code' }),
        helper.accessor((row) => row.managerName ?? '—', { id: 'head', header: 'Department head' }),
        helper.accessor('employeeCount', { header: 'Employees' }),
        helper.accessor('positionCount', { header: 'Positions' }),
        helper.accessor('status', {
          header: 'Status',
          cell: ({ getValue }) => <StatusBadge status={getValue()} />,
        }),
        helper.display({
          id: 'actions',
          header: '',
          cell: ({ row }) => (
            <TableRowActions
              onView={() => open('view', row.original)}
              onEdit={canUpdate ? () => open('edit', row.original) : undefined}
              onToggleActive={
                canUpdate
                  ? () => void changeStatus(row.original, row.original.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE')
                  : undefined
              }
              active={row.original.status === 'ACTIVE'}
              onDelete={canDelete ? () => askDelete([row.original]) : undefined}
            />
          ),
        }),
      ]),
    [askDelete, canDelete, canUpdate, changeStatus, open],
  )

  async function save(values: DepartmentFormValues) {
    const payload = {
      name: values.name.trim(),
      code: values.code.trim(),
      description: values.description.trim() || null,
      managerEmployeeId: values.managerEmployeeId || null,
      parentId: selected?.parentId ?? null,
      status: values.status,
    }
    try {
      if (mode === 'edit' && selected) {
        await updateMutation.mutateAsync({ id: selected.id, payload })
        notifications.show({ color: 'green', message: 'Department updated' })
      } else {
        await createMutation.mutateAsync(payload)
        notifications.show({ color: 'green', message: 'Department created' })
      }
      close()
    } catch (error) {
      notifications.show({ color: 'red', message: errorMessage(error) })
    }
  }

  async function confirmDelete() {
    if (pendingDelete.length === 0 || busy) return
    setDeleteErrors([])
    try {
      const result = await bulkDelete.mutateAsync(
        pendingDelete.map((department) => ({ id: department.id, label: department.name })),
      )
      if (result.succeededIds.length > 0) selection.remove(result.succeededIds)
      const succeeded = new Set(result.succeededIds)
      const remaining = pendingDelete.filter((department) => !succeeded.has(department.id))
      setDeleteErrors(result.failures)
      if (remaining.length === 0) setDeleteVisible(false)
      else setPendingDelete(remaining)
      notifications.show(bulkOutcomeNotice('deleted', 'Department', 'departments', result))
    } catch (error) {
      notifications.show({ color: 'red', message: errorMessage(error) })
    }
  }

  async function applyBulkEdit(values: DepartmentBulkValues) {
    const patch = departmentBulkPatch(values)
    const targets = selection.selectedRows
    if (!patch || targets.length === 0 || busy) return
    try {
      const result = await bulkUpdate.mutateAsync(
        targets.map((department) => ({
          id: department.id,
          label: department.name,
          payload: departmentWriteFromBulk(department, patch),
        })),
      )
      if (result.succeededIds.length > 0) selection.remove(result.succeededIds)
      setBulkErrors(result.failures)
      if (result.failures.length === 0) setBulkEdit(false)
      notifications.show(bulkOutcomeNotice('updated', 'Department', 'departments', result))
    } catch (error) {
      notifications.show({ color: 'red', message: errorMessage(error) })
    }
  }

  const confirmation = bulkDeleteConfirmation(
    'department',
    pendingDelete.map((department) => department.name),
  )
  const tableRows = rows ?? []
  const canSelect = canUpdate || canDelete

  return (
    <>
      <PageHeader
        title="Departments"
        description="Departments in the current organization"
        actions={
          canCreate ? (
            <Button leftSection={<Plus size={16} />} onClick={() => open('create', null)}>
              Create department
            </Button>
          ) : null
        }
      />
      <TableToolbar
        filtersActive={list.filtersDirty}
        filters={
          <>
            <TextInput
              placeholder="Search name or code"
              leftSection={<Search size={16} />}
              value={list.search}
              onChange={(event) => list.setSearch(event.currentTarget.value)}
            />
            <Select
              placeholder="Status"
              clearable
              data={orgUnitStatusOptions}
              value={list.status}
              onChange={(value) => list.setStatus(parseOrgUnitStatus(value))}
            />
            <Select
              aria-label="Sort"
              data={departmentSortOptions}
              value={list.sort}
              allowDeselect={false}
              onChange={(value) => {
                if (!value) return
                list.setSort(value)
              }}
            />
          </>
        }
        actions={
          <>
            <TableFilterActions
              dirty={list.filtersDirty}
              refreshing={query.isFetching}
              onRefresh={() => void query.refetch()}
              onClear={list.clearFilters}
            />
            {canSelect ? (
              <TableBulkActions
                count={selection.selectedIds.length}
                singular="department"
                plural="departments"
                onEdit={
                  canUpdate
                    ? () => {
                        setBulkErrors([])
                        setBulkEdit(true)
                      }
                    : undefined
                }
                onDelete={canDelete ? () => askDelete(selection.selectedRows) : undefined}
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
        emptyTitle="No departments yet"
        emptyDescription={
          organizationId
            ? 'Create a department for this organization, or adjust the filters.'
            : 'Select an organization to manage departments.'
        }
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
          onRowClick={(row) => open('view', row)}
          sorting={{
            value: list.sort,
            columns: ['name', 'code', 'status'],
            onChange: (next) => list.setSort(next),
          }}
          selection={
            canSelect
              ? {
                  selectedIds: selection.selectedIds,
                  onSelectedIdsChange: selection.onSelectedIdsChange,
                  getRowLabel: (row) => row.name,
                }
              : undefined
          }
        />
      </QueryState>

      <AppDrawer
        opened={mode === 'create' || mode === 'edit'}
        onClose={close}
        title={mode === 'edit' ? 'Edit department' : 'Create department'}
      >
        <DepartmentForm
          department={mode === 'edit' ? selected : null}
          submitLabel={mode === 'edit' ? 'Save changes' : 'Create department'}
          onCancel={close}
          onSubmit={save}
        />
      </AppDrawer>

      <AppDrawer opened={mode === 'view' && selected != null} onClose={close} title={selected?.name ?? 'Department'}>
        {selected ? (
          <Stack gap="xs">
            <Text size="sm">Code: {selected.code}</Text>
            <Text size="sm">Head: {selected.managerName ?? '—'}</Text>
            <Text size="sm">Employees: {selected.employeeCount}</Text>
            <Text size="sm">Positions: {selected.positionCount}</Text>
            <Group gap="xs">
              <Text size="sm">Status:</Text>
              <StatusBadge status={selected.status} />
            </Group>
            <Text size="sm">{selected.description || 'No description'}</Text>
            <Text size="sm" c="dimmed">
              Updated {formatDateTime(selected.updatedAt)}
            </Text>
            {canUpdate ? (
              <Group justify="flex-end">
                <Button variant="default" onClick={() => open('edit', selected)}>
                  Edit
                </Button>
              </Group>
            ) : null}
          </Stack>
        ) : null}
      </AppDrawer>

      <BulkEditDrawer
        opened={bulkEdit}
        busy={busy}
        errors={bulkErrors}
        title={`Edit ${selection.selectedRows.length} ${selection.selectedRows.length === 1 ? 'department' : 'departments'}`}
        onClose={() => setBulkEdit(false)}
      >
        <DepartmentBulkForm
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
          pendingDelete.length === 1 ? 'Delete department' : `Delete ${pendingDelete.length} departments`
        }
        onClose={() => setDeleteVisible(false)}
        onConfirm={() => void confirmDelete()}
        onExitTransitionEnd={clearDeleteAfterClose}
      />
    </>
  )
}
