import { Select, Stack, Text } from '@mantine/core'
import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router'
import { createDataTableHelper, DataTable, usePagedListState } from '@/components/list'
import { StatusBadge } from '@/components/shared/StatusBadge'
import { AppDrawer } from '@/components/ui/AppDrawer'
import { QueryState } from '@/components/ui/QueryState'
import { formatDate } from '@/utils/format'
import { PayslipDetails } from '../components/PayslipDetails'
import { PayrollFrame } from '../components/PayrollFrame'
import { useAllEmployeeSalariesQuery, useAllPayrollPeriodsQuery, usePayslipQuery, usePayslipsQuery } from '../hooks'
import type { Payslip } from '../types'
import { basicSalaryAmount, currencyByEmployee, formatPayrollAmount } from '../utils'

const helper = createDataTableHelper<Payslip>()

export default function PayslipsPage() {
  const [params, setParams] = useSearchParams()
  const periodId = params.get('period')
  const list = usePagedListState({ initialPageSize: 20 })
  const periods = useAllPayrollPeriodsQuery()
  const salaries = useAllEmployeeSalariesQuery()
  const query = usePayslipsQuery(periodId, list.page, list.pageSize)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const detail = usePayslipQuery(selectedId)
  const rows = query.data?.data ?? []
  const period = periods.data?.items.find((item) => item.id === periodId) ?? null
  const currencies = useMemo(() => currencyByEmployee(salaries.data?.items ?? []), [salaries.data])
  const periodOptions = (periods.data?.items ?? []).map((item) => ({
    value: item.id,
    label: `${item.name} · ${formatDate(item.startDate)} – ${formatDate(item.endDate)} · ${item.status}`,
  }))

  const columns = useMemo(
    () =>
      helper.columns([
        helper.accessor((row) => salaries.data?.items.find((salary) => salary.employeeId === row.employeeId)?.employeeName || 'Employee', {
          id: 'employee',
          header: 'Employee',
        }),
        helper.accessor(
          (row) => salaries.data?.items.find((salary) => salary.employeeId === row.employeeId)?.employeeNumber || '—',
          { id: 'number', header: 'Employee ID' },
        ),
        helper.accessor((row) => formatPayrollAmount(basicSalaryAmount(row), currencies.get(row.employeeId)), {
          id: 'basic',
          header: 'Basic salary',
        }),
        helper.accessor((row) => formatPayrollAmount(row.grossPay, currencies.get(row.employeeId)), {
          id: 'gross',
          header: 'Gross pay',
        }),
        helper.accessor((row) => formatPayrollAmount(row.totalDeductions, currencies.get(row.employeeId)), {
          id: 'deductions',
          header: 'Deductions',
        }),
        helper.accessor((row) => formatPayrollAmount(row.netPay, currencies.get(row.employeeId)), {
          id: 'net',
          header: 'Net pay',
        }),
        helper.accessor('status', {
          header: 'Status',
          cell: ({ getValue }) => <StatusBadge status={getValue()} />,
        }),
      ]),
    [currencies, salaries.data],
  )

  const selected = detail.data ?? rows.find((row) => row.id === selectedId) ?? null

  return (
    <PayrollFrame
      title="Payslips"
      description="Persisted results for a processed period. Totals come from the payroll calculation, not from this screen."
    >
      <Stack gap="sm" mb="md">
        <Select
          label="Payroll period"
          placeholder="Choose a period"
          data={periodOptions}
          value={periodId}
          onChange={(value) => {
            list.setPage(0)
            if (!value) {
              setParams({}, { replace: true })
              return
            }
            setParams({ period: value }, { replace: true })
          }}
          searchable
          clearable
        />
        {period ? (
          <Text size="sm" c="dimmed">
            {period.name} · {formatDate(period.startDate)} – {formatDate(period.endDate)} · {period.status}
          </Text>
        ) : (
          <Text size="sm" c="dimmed">
            Choose a period to load its payslips.
          </Text>
        )}
      </Stack>
      {periodId ? (
        <QueryState
          isLoading={query.isLoading}
          isError={query.isError}
          error={query.error}
          onRetry={() => void query.refetch()}
          isEmpty={!query.isLoading && !query.isError && rows.length === 0}
          emptyTitle="No payslips for this period"
          emptyDescription="Payslips appear after the period is processed."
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
      ) : null}

      <AppDrawer
        opened={selectedId != null}
        onClose={() => setSelectedId(null)}
        title="Payslip"
        size={520}
      >
        {selected ? (
          <PayslipDetails
            payslip={selected}
            period={period}
            currency={currencies.get(selected.employeeId) ?? null}
            employeeName={salaries.data?.items.find((salary) => salary.employeeId === selected.employeeId)?.employeeName}
            employeeNumber={salaries.data?.items.find((salary) => salary.employeeId === selected.employeeId)?.employeeNumber}
          />
        ) : detail.isLoading ? (
          <Text size="sm">Loading payslip…</Text>
        ) : (
          <Text size="sm">Payslip could not be loaded.</Text>
        )}
      </AppDrawer>
    </PayrollFrame>
  )
}
