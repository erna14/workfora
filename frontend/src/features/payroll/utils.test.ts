import { describe, expect, it } from 'vitest'
import type { EmployeeSalary, PayrollPeriod, Payslip } from './types'
import {
  basicSalaryAmount,
  currencyByEmployee,
  overlappingPeriod,
  rangesOverlap,
  sumPayslipsByCurrency,
} from './utils'

function period(overrides: Partial<PayrollPeriod>): PayrollPeriod {
  return {
    id: 'p1',
    name: 'January',
    startDate: '2026-01-01',
    endDate: '2026-01-31',
    status: 'OPEN',
    processedAt: null,
    ...overrides,
  }
}

function payslip(overrides: Partial<Payslip>): Payslip {
  return {
    id: 's1',
    periodId: 'p1',
    employeeId: 'e1',
    grossPay: 100,
    totalDeductions: 10,
    netPay: 90,
    status: 'CALCULATED',
    lines: [{ id: 'l1', componentName: 'Basic Salary', componentType: 'EARNING', amount: 80 }],
    ...overrides,
  }
}

describe('payroll helpers', () => {
  it('detects inclusive date overlap', () => {
    expect(rangesOverlap('2026-01-01', '2026-01-31', '2026-01-31', '2026-02-28')).toBe(true)
    expect(rangesOverlap('2026-01-01', '2026-01-31', '2026-02-01', '2026-02-28')).toBe(false)
    expect(overlappingPeriod('2026-02-01', '2026-02-28', [period({})])).toBeNull()
  })

  it('reads the persisted basic salary line and sums payslips without recalculating net', () => {
    const slip = payslip({})
    expect(basicSalaryAmount(slip)).toBe(80)
    const groups = sumPayslipsByCurrency(
      [slip, payslip({ id: 's2', employeeId: 'e2', grossPay: 50, totalDeductions: 5, netPay: 45 })],
      new Map([
        ['e1', 'EUR'],
        ['e2', 'EUR'],
      ]),
    )
    expect(groups).toEqual([{ currency: 'EUR', gross: 150, deductions: 15, net: 135, count: 2 }])
  })

  it('does not assign a currency when open assignments disagree', () => {
    const salaries: EmployeeSalary[] = [
      {
        id: 'a',
        employeeId: 'e1',
        structureId: 's',
        basicSalary: 1,
        effectiveFrom: '2026-01-01',
        effectiveTo: null,
        employeeName: null,
        employeeNumber: null,
        structureName: null,
        currency: 'USD',
      },
      {
        id: 'b',
        employeeId: 'e1',
        structureId: 's2',
        basicSalary: 1,
        effectiveFrom: '2026-02-01',
        effectiveTo: null,
        employeeName: null,
        employeeNumber: null,
        structureName: null,
        currency: 'EUR',
      },
    ]
    expect(currencyByEmployee(salaries).get('e1')).toBeNull()
  })
})
