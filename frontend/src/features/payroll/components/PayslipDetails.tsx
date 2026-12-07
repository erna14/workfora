import { Stack } from '@mantine/core'
import { useMemo } from 'react'
import { StatusBadge } from '@/components/shared/StatusBadge'
import { useEmployeeQuery } from '@/features/employees/hooks'
import { useDepartmentListQuery, usePositionListQuery } from '@/features/organization/hooks'
import { formatDate } from '@/utils/format'
import type { PayrollPeriod, Payslip } from '../types'
import { basicSalaryAmount, formatPayrollAmount } from '../utils'
import classes from './PayslipDetails.module.css'

interface PayslipDetailsProps {
  payslip: Payslip
  period: PayrollPeriod | null
  currency: string | null
  employeeName?: string | null
  employeeNumber?: string | null
}

export function PayslipDetails({ payslip, period, currency, employeeName, employeeNumber }: PayslipDetailsProps) {
  const employee = useEmployeeQuery(payslip.employeeId)
  const departments = useDepartmentListQuery({ page: 0, size: 100 })
  const positions = usePositionListQuery({ page: 0, size: 100 })
  const person = employee.data
  const department = departments.data?.data.find((item) => item.id === person?.departmentId)?.name ?? null
  const position =
    positions.data?.data.find((item) => item.id === person?.positionId)?.title ?? person?.jobTitle ?? null
  const basic = basicSalaryAmount(payslip)
  const lines = useMemo(
    () =>
      [...payslip.lines].sort((a, b) => {
        const rank = (type: string, name: string) => {
          if (name === 'Basic Salary') return 0
          if (type.toUpperCase() === 'EARNING') return 1
          if (type.toUpperCase() === 'DEDUCTION') return 2
          return 3
        }
        return rank(a.componentType, a.componentName) - rank(b.componentType, b.componentName)
      }),
    [payslip.lines],
  )

  return (
    <Stack gap="lg">
      <dl className={classes.meta}>
        <div>
          <dt>Employee</dt>
          <dd>{person ? `${person.firstName} ${person.lastName}` : employeeName || 'Employee details unavailable'}</dd>
        </div>
        <div>
          <dt>Employee ID</dt>
          <dd>{person?.employeeNumber ?? employeeNumber ?? '—'}</dd>
        </div>
        <div>
          <dt>Department</dt>
          <dd>{department ?? '—'}</dd>
        </div>
        <div>
          <dt>Position</dt>
          <dd>{position ?? '—'}</dd>
        </div>
        <div>
          <dt>Period</dt>
          <dd>
            {period
              ? `${period.name} · ${formatDate(period.startDate)} – ${formatDate(period.endDate)}`
              : 'Period details unavailable'}
          </dd>
        </div>
        <div>
          <dt>Status</dt>
          <dd>
            <StatusBadge status={payslip.status} />
          </dd>
        </div>
      </dl>

      <section className={classes.summary} aria-label="Payslip totals">
        <div className={classes.figure}>
          <p className={classes.figureLabel}>Basic salary</p>
          <p className={classes.figureValue}>{formatPayrollAmount(basic, currency)}</p>
        </div>
        <div className={classes.figure}>
          <p className={classes.figureLabel}>Gross pay</p>
          <p className={classes.figureValue}>{formatPayrollAmount(payslip.grossPay, currency)}</p>
        </div>
        <div className={classes.figure}>
          <p className={classes.figureLabel}>Total deductions</p>
          <p className={classes.figureValue}>{formatPayrollAmount(payslip.totalDeductions, currency)}</p>
        </div>
        <div className={`${classes.figure} ${classes.net}`}>
          <p className={classes.figureLabel}>Net pay</p>
          <p className={classes.figureValue}>{formatPayrollAmount(payslip.netPay, currency)}</p>
        </div>
      </section>
      <p className={classes.note}>
        {currency
          ? `Amounts are labeled in ${currency} from the employee’s current salary structure. The payslip itself does not store a currency.`
          : 'This payslip does not store a currency, and no single current salary-structure currency is available.'}
      </p>

      <table className={classes.lines}>
        <thead>
          <tr>
            <th>Component</th>
            <th>Type</th>
            <th className={classes.amount}>Amount</th>
          </tr>
        </thead>
        <tbody>
          {lines.map((line) => (
            <tr key={line.id}>
              <td>{line.componentName}</td>
              <td>{line.componentType === 'EARNING' ? 'Earning' : line.componentType === 'DEDUCTION' ? 'Deduction' : line.componentType}</td>
              <td className={classes.amount}>{formatPayrollAmount(line.amount, currency)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </Stack>
  )
}
