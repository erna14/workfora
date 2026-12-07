import { Button, Stack, Text, TextInput } from '@mantine/core'
import { notifications } from '@mantine/notifications'
import { useForm } from '@tanstack/react-form'
import { Plus } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { createDataTableHelper, DataTable, usePagedListState } from '@/components/list'
import { StatusBadge } from '@/components/shared/StatusBadge'
import { AppDrawer } from '@/components/ui/AppDrawer'
import { QueryState } from '@/components/ui/QueryState'
import { errorMessage, formatDate, formatDateTime } from '@/utils/format'
import { fieldError } from '@/utils/fieldError'
import { PayrollFrame } from '../components/PayrollFrame'
import { ProcessPayrollDialog } from '../components/ProcessPayrollDialog'
import {
  useAllEmployeeSalariesQuery,
  useAllPayrollPeriodsQuery,
  useCreatePayrollPeriodMutation,
  usePayrollAccess,
  usePayrollPeriodsQuery,
  useProcessPayrollMutation,
} from '../hooks'
import { payrollPeriodSchema, type PayrollPeriodFormValues } from '../schemas'
import type { PayrollPeriod } from '../types'
import { openSalaryEmployeeIds, overlappingPeriod } from '../utils'

const helper = createDataTableHelper<PayrollPeriod>()

export default function PayrollPeriodsPage() {
  const { canWrite } = usePayrollAccess()
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const list = usePagedListState({ initialPageSize: 20 })
  const query = usePayrollPeriodsQuery(list.page, list.pageSize)
  const allPeriods = useAllPayrollPeriodsQuery()
  const salaries = useAllEmployeeSalariesQuery()
  const create = useCreatePayrollPeriodMutation()
  const process = useProcessPayrollMutation()
  const [creating, setCreating] = useState(params.get('create') === '1')
  const [processing, setProcessing] = useState<PayrollPeriod | null>(null)
  const rows = query.data?.data ?? []

  const columns = useMemo(
    () =>
      helper.columns([
        helper.accessor('name', { header: 'Period' }),
        helper.accessor((row) => formatDate(row.startDate), { id: 'start', header: 'Start' }),
        helper.accessor((row) => formatDate(row.endDate), { id: 'end', header: 'End' }),
        helper.accessor('status', {
          header: 'Status',
          cell: ({ getValue }) => <StatusBadge status={getValue()} />,
        }),
        helper.accessor((row) => (row.processedAt ? formatDateTime(row.processedAt) : '—'), {
          id: 'processed',
          header: 'Processed',
        }),
        helper.display({
          id: 'actions',
          header: '',
          cell: ({ row }) => (
            <Stack gap={4} align="flex-end">
              {row.original.status === 'CLOSED' ? (
                <Button
                  component={Link}
                  to={`/payroll/payslips?period=${row.original.id}`}
                  size="compact-xs"
                  variant="subtle"
                >
                  Payslips
                </Button>
              ) : null}
              {canWrite && row.original.status === 'OPEN' ? (
                <Button size="compact-xs" variant="light" onClick={() => setProcessing(row.original)}>
                  Process
                </Button>
              ) : null}
              {row.original.status === 'PROCESSING' ? (
                <Text size="xs" c="dimmed">
                  Processing
                </Text>
              ) : null}
            </Stack>
          ),
        }),
      ]),
    [canWrite],
  )

  function closeCreate() {
    setCreating(false)
    if (params.get('create')) {
      const next = new URLSearchParams(params)
      next.delete('create')
      setParams(next, { replace: true })
    }
  }

  async function save(values: PayrollPeriodFormValues) {
    const periods = allPeriods.data?.items ?? []
    if (!allPeriods.data?.complete) {
      notifications.show({ color: 'red', message: 'All existing periods must load before a new period can be checked for overlap.' })
      return
    }
    const clash = overlappingPeriod(values.startDate, values.endDate, periods)
    if (clash) {
      notifications.show({ color: 'red', message: `Overlaps ${clash.name}.` })
      return
    }
    try {
      await create.mutateAsync(values)
      notifications.show({ color: 'green', message: 'Payroll period opened' })
      closeCreate()
    } catch (error) {
      notifications.show({ color: 'red', message: errorMessage(error) })
    }
  }

  async function confirmProcess() {
    if (!processing) return
    try {
      await process.mutateAsync(processing.id)
      const periodId = processing.id
      notifications.show({ color: 'green', message: 'Payroll processed and the period is closed' })
      setProcessing(null)
      navigate(`/payroll/payslips?period=${periodId}`)
    } catch (error) {
      notifications.show({ color: 'red', message: errorMessage(error) })
    }
  }

  return (
    <PayrollFrame
      title="Payroll periods"
      description="Open a date range, then process it once. Processing calculates payslips and closes the period."
      actions={
        canWrite ? (
          <Button leftSection={<Plus size={16} />} onClick={() => setCreating(true)}>
            Create period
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
        emptyTitle="No payroll periods"
        emptyDescription="Create a period when salaries are ready to be paid."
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
        />
      </QueryState>
      <Text size="xs" c="dimmed" mt="sm">
        Payslip counts are not stored on the period. Open Payslips after a period is closed. A closed period cannot be
        processed again.
      </Text>

      <AppDrawer opened={creating} onClose={closeCreate} title="Create payroll period">
        {creating ? <PeriodForm pending={create.isPending} onCancel={closeCreate} onSubmit={save} /> : null}
      </AppDrawer>
      <ProcessPayrollDialog
        period={processing}
        openAssignments={salaries.data ? openSalaryEmployeeIds(salaries.data.items).size : null}
        pending={process.isPending}
        onClose={() => {
          if (!process.isPending) setProcessing(null)
        }}
        onConfirm={() => void confirmProcess()}
      />
    </PayrollFrame>
  )
}

function PeriodForm({
  pending,
  onSubmit,
  onCancel,
}: {
  pending: boolean
  onSubmit: (values: PayrollPeriodFormValues) => Promise<void>
  onCancel: () => void
}) {
  const form = useForm({
    defaultValues: { name: '', startDate: '', endDate: '' },
    validators: { onSubmit: payrollPeriodSchema },
    onSubmit: async ({ value }) => {
      await onSubmit(payrollPeriodSchema.parse(value))
    },
  })

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault()
        void form.handleSubmit()
      }}
    >
      <Stack gap="md">
        <form.Field name="name">
          {(field) => (
            <TextInput
              label="Period name"
              required
              value={field.state.value}
              onBlur={field.handleBlur}
              onChange={(event) => field.handleChange(event.currentTarget.value)}
              error={fieldError(field.state.meta.errors)}
            />
          )}
        </form.Field>
        <form.Field name="startDate">
          {(field) => (
            <TextInput
              type="date"
              label="Start date"
              required
              value={field.state.value}
              onBlur={field.handleBlur}
              onChange={(event) => field.handleChange(event.currentTarget.value)}
              error={fieldError(field.state.meta.errors)}
            />
          )}
        </form.Field>
        <form.Field name="endDate">
          {(field) => (
            <TextInput
              type="date"
              label="End date"
              required
              value={field.state.value}
              onBlur={field.handleBlur}
              onChange={(event) => field.handleChange(event.currentTarget.value)}
              error={fieldError(field.state.meta.errors)}
            />
          )}
        </form.Field>
        <Text size="xs" c="dimmed">
          New periods start as Open. The dates cannot overlap an existing period.
        </Text>
        <Button type="submit" loading={pending}>
          Create period
        </Button>
        <Button variant="default" onClick={onCancel}>
          Cancel
        </Button>
      </Stack>
    </form>
  )
}
