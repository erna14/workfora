import { Button, Text } from '@mantine/core'
import { notifications } from '@mantine/notifications'
import { Plus } from 'lucide-react'
import { useMemo, useState } from 'react'
import { createDataTableHelper, DataTable, TableRowActions, usePagedListState } from '@/components/list'
import { AppDrawer } from '@/components/ui/AppDrawer'
import { QueryState } from '@/components/ui/QueryState'
import { StatusBadge } from '@/components/shared/StatusBadge'
import { errorMessage } from '@/utils/format'
import { PayrollFrame } from '../components/PayrollFrame'
import { SalaryStructureDetails } from '../components/SalaryStructureDetails'
import { SalaryStructureForm } from '../components/SalaryStructureForm'
import { useCreateSalaryStructureMutation, usePayrollAccess, useSalaryStructuresQuery } from '../hooks'
import type { SalaryStructureFormValues } from '../schemas'
import type { SalaryStructure } from '../types'
import { useCurrentOrganizationQuery } from '@/features/organization/hooks'

const helper = createDataTableHelper<SalaryStructure>()

export default function SalaryStructuresPage() {
  const { canWrite } = usePayrollAccess()
  const organization = useCurrentOrganizationQuery()
  const list = usePagedListState({ initialPageSize: 20 })
  const query = useSalaryStructuresQuery(list.page, list.pageSize)
  const create = useCreateSalaryStructureMutation()
  const [creating, setCreating] = useState(false)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [fallback, setFallback] = useState<SalaryStructure | null>(null)
  const rows = query.data?.data ?? []
  const selected = rows.find((structure) => structure.id === selectedId) ?? (fallback?.id === selectedId ? fallback : null)

  const columns = useMemo(
    () =>
      helper.columns([
        helper.accessor('name', { header: 'Name' }),
        helper.accessor('currency', { header: 'Currency' }),
        helper.accessor((row) => row.components.length, { id: 'components', header: 'Components' }),
        helper.accessor('active', {
          header: 'Status',
          cell: ({ getValue }) => <StatusBadge status={getValue() ? 'ACTIVE' : 'INACTIVE'} />,
        }),
        helper.accessor((row) => row.description || '—', { id: 'description', header: 'Description' }),
        helper.display({
          id: 'actions',
          header: '',
          cell: ({ row }) => <TableRowActions onView={() => setSelectedId(row.original.id)} />,
        }),
      ]),
    [],
  )

  async function save(values: SalaryStructureFormValues) {
    try {
      const created = await create.mutateAsync({
        name: values.name.trim(),
        currency: values.currency,
        description: values.description.trim() || null,
      })
      notifications.show({ color: 'green', message: 'Salary structure created' })
      setCreating(false)
      setFallback(created)
      setSelectedId(created.id)
    } catch (error) {
      notifications.show({ color: 'red', message: errorMessage(error) })
    }
  }

  return (
    <PayrollFrame
      title="Salary structures"
      description="Templates that define currency and the earnings or deductions applied to basic salary."
      actions={
        canWrite ? (
          <Button leftSection={<Plus size={16} />} onClick={() => setCreating(true)}>
            Create structure
          </Button>
        ) : null
      }
    >
      <QueryState
        isLoading={query.isLoading}
        isError={query.isError}
        error={query.error}
        onRetry={() => void query.refetch()}
        isEmpty={!query.isLoading && !query.isError && rows.length === 0}
        emptyTitle="No salary structures"
        emptyDescription="Create a structure before assigning salaries."
      >
        <DataTable
          data={rows}
          columns={columns}
          page={query.data?.meta.page ?? list.page}
          pageSize={query.data?.meta.size ?? list.pageSize}
          totalPages={query.data?.meta.totalPages ?? 0}
          totalElements={query.data?.meta.totalElements ?? 0}
          onPageChange={list.setPage}
          onPageSizeChange={list.setPageSize}
          getRowId={(row) => row.id}
          onRowClick={(row) => setSelectedId(row.id)}
        />
      </QueryState>
      <Text size="xs" c="dimmed" mt="sm">
        Structures and components cannot be edited or deleted.
      </Text>

      <AppDrawer opened={creating} onClose={() => setCreating(false)} title="Create salary structure">
        {creating ? (
          <SalaryStructureForm
            defaultCurrency={organization.data?.defaultCurrency ?? 'USD'}
            onCancel={() => setCreating(false)}
            onSubmit={save}
          />
        ) : null}
      </AppDrawer>

      <AppDrawer opened={selected != null} onClose={() => setSelectedId(null)} title={selected?.name ?? 'Salary structure'} size={480}>
        {selected ? <SalaryStructureDetails structure={selected} canWrite={canWrite} /> : null}
      </AppDrawer>
    </PayrollFrame>
  )
}
