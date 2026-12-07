import { Badge, Button } from '@mantine/core'
import { notifications } from '@mantine/notifications'
import { useMemo, useState } from 'react'
import { createDataTableHelper, DataTable, usePagedListState } from '@/components/list'
import { AppDrawer } from '@/components/ui/AppDrawer'
import { QueryState } from '@/components/ui/QueryState'
import { useEmployeesQuery } from '@/features/employees/hooks'
import { errorMessage, formatDate } from '@/utils/format'
import { EmployeeSalaryForm } from '../components/EmployeeSalaryForm'
import { PayrollFrame } from '../components/PayrollFrame'
import {
  useAllEmployeeSalariesQuery,
  useAllSalaryStructuresQuery,
  useAssignEmployeeSalaryMutation,
  useEmployeeSalariesQuery,
  usePayrollAccess,
} from '../hooks'
import type { EmployeeSalaryFormValues } from '../schemas'
import type { EmployeeSalary } from '../types'
import { formatPayrollAmount, openSalaryEmployeeIds } from '../utils'
import classes from './EmployeeSalariesPage.module.css'

const helper = createDataTableHelper<EmployeeSalary>()

export default function EmployeeSalariesPage() {
  const { canWrite } = usePayrollAccess()
  const list = usePagedListState({ initialPageSize: 20 })
  const query = useEmployeeSalariesQuery(list.page, list.pageSize)
  const allSalaries = useAllEmployeeSalariesQuery()
  const structures = useAllSalaryStructuresQuery()
  const employees = useEmployeesQuery({ page: 0, size: 100, status: 'ACTIVE' })
  const assign = useAssignEmployeeSalaryMutation()
  const [open, setOpen] = useState(false)
  const [employeeId, setEmployeeId] = useState<string | null>(null)
  const rows = query.data?.data ?? []
  const openIds = useMemo(() => openSalaryEmployeeIds(allSalaries.data?.items ?? []), [allSalaries.data])

  const missing = useMemo(() => {
    const loaded = employees.data?.data ?? []
    return loaded.filter((employee) => !openIds.has(employee.id))
  }, [employees.data, openIds])
  const employeeListIncomplete = (employees.data?.meta.totalPages ?? 1) > 1 || allSalaries.data?.complete === false

  const columns = useMemo(
    () =>
      helper.columns([
        helper.accessor((row) => row.employeeName || '—', { id: 'employee', header: 'Employee' }),
        helper.accessor((row) => row.employeeNumber || '—', { id: 'number', header: 'ID' }),
        helper.accessor((row) => row.structureName || '—', { id: 'structure', header: 'Structure' }),
        helper.accessor('basicSalary', {
          header: 'Basic salary',
          cell: ({ row }) => formatPayrollAmount(row.original.basicSalary, row.original.currency),
        }),
        helper.accessor((row) => row.currency || '—', { id: 'currency', header: 'Currency' }),
        helper.accessor((row) => formatDate(row.effectiveFrom), { id: 'from', header: 'From' }),
        helper.accessor((row) => (row.effectiveTo ? formatDate(row.effectiveTo) : '—'), { id: 'to', header: 'To' }),
        helper.display({
          id: 'state',
          header: 'Assignment',
          cell: ({ row }) =>
            row.original.effectiveTo == null ? (
              <Badge color="green" variant="light" radius="sm" fw={600}>
                Open
              </Badge>
            ) : (
              <Badge color="gray" variant="light" radius="sm" fw={600}>
                Ended
              </Badge>
            ),
        }),
      ]),
    [],
  )

  async function save(values: EmployeeSalaryFormValues) {
    try {
      await assign.mutateAsync(values)
      notifications.show({ color: 'green', message: 'Salary assigned' })
      setOpen(false)
      setEmployeeId(null)
    } catch (error) {
      notifications.show({ color: 'red', message: errorMessage(error) })
    }
  }

  function openAssign(id: string | null = null) {
    setEmployeeId(id)
    setOpen(true)
  }

  return (
    <PayrollFrame
      title="Employee salaries"
      description="Open assignments are the salaries payroll can pay. Ended assignments are kept for reference."
      actions={
        canWrite ? (
          <Button onClick={() => openAssign()}>Assign salary</Button>
        ) : null
      }
    >
      <div className={classes.layout}>
        <p className={classes.banner}>
          Each employee can have only one open assignment. A new assignment does not close the previous one.
        </p>

        <QueryState
          isLoading={query.isLoading}
          isError={query.isError}
          error={query.error}
          onRetry={() => void query.refetch()}
          isEmpty={!query.isLoading && !query.isError && rows.length === 0}
          emptyTitle="No salary assignments"
          emptyDescription="Assign a structure and basic salary before processing payroll."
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

        <section className={classes.missingCard} aria-label="Active employees without an open assignment">
          <h2 className={classes.missingEyebrow}>Active employees without an open assignment</h2>
          {employeeListIncomplete ? (
            <p className={classes.missingHint}>
              This list only checks the first page of active employees, or salary assignments could not all be loaded.
            </p>
          ) : null}
          <QueryState
            isLoading={employees.isLoading || allSalaries.isLoading}
            isError={employees.isError || allSalaries.isError}
            error={employees.error ?? allSalaries.error}
            onRetry={() => {
              void employees.refetch()
              void allSalaries.refetch()
            }}
            isEmpty={!employees.isLoading && !allSalaries.isLoading && missing.length === 0}
            emptyTitle="Every loaded active employee has an open assignment"
          >
            <ul className={classes.missingList}>
              {missing.map((employee) => (
                <li key={employee.id} className={classes.missingItem}>
                  <div className={classes.missingBody}>
                    <p className={classes.missingName}>
                      {employee.firstName} {employee.lastName}
                    </p>
                    <p className={classes.missingMeta}>{employee.employeeNumber}</p>
                  </div>
                  {canWrite ? (
                    <Button size="compact-sm" variant="default" onClick={() => openAssign(employee.id)}>
                      Assign
                    </Button>
                  ) : null}
                </li>
              ))}
            </ul>
          </QueryState>
        </section>
      </div>

      <AppDrawer opened={open} onClose={() => setOpen(false)} title="Assign salary" size={480}>
        {open ? (
          <EmployeeSalaryForm
            structures={structures.data?.items ?? []}
            openEmployeeIds={openIds}
            initialEmployeeId={employeeId}
            onCancel={() => setOpen(false)}
            onSubmit={save}
          />
        ) : null}
      </AppDrawer>
    </PayrollFrame>
  )
}
