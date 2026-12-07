import type { EmployeeSalary, PayrollPeriod, Payslip, SalaryComponent } from './types'

export const CURRENCY_OPTIONS = ['USD', 'EUR', 'GBP', 'CHF', 'BAM', 'RSD', 'CAD', 'AUD', 'JPY', 'SEK', 'NOK', 'DKK']

export function moneyNumber(value: number | string | null | undefined): number | null {
  if (value == null || value === '') return null
  const amount = typeof value === 'number' ? value : Number(value)
  if (!Number.isFinite(amount)) return null
  return amount
}

export function addMoney(left: number, right: number): number {
  return Math.round((left + right) * 100) / 100
}

export function formatPayrollAmount(value: number | string | null | undefined, currency?: string | null): string {
  const amount = moneyNumber(value)
  if (amount == null) return '—'
  if (currency && /^[A-Z]{3}$/.test(currency)) {
    return new Intl.NumberFormat(undefined, {
      style: 'currency',
      currency,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(amount)
  }
  return new Intl.NumberFormat(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount)
}

export function rangesOverlap(start: string, end: string, otherStart: string, otherEnd: string): boolean {
  return start <= otherEnd && end >= otherStart
}

export function overlappingPeriod(start: string, end: string, periods: readonly PayrollPeriod[]): PayrollPeriod | null {
  return periods.find((period) => rangesOverlap(start, end, period.startDate, period.endDate)) ?? null
}

export function componentCalculationLabel(component: Pick<SalaryComponent, 'amount' | 'percentage'>, currency?: string | null): string {
  if (component.amount != null) return formatPayrollAmount(component.amount, currency)
  if (component.percentage != null) return `${component.percentage}% of basic`
  return 'Not configured'
}

export function basicSalaryAmount(payslip: Payslip): number | null {
  const line = payslip.lines.find(
    (item) => item.componentName === 'Basic Salary' && item.componentType.toUpperCase() === 'EARNING',
  )
  return line ? moneyNumber(line.amount) : null
}

export function openSalaryEmployeeIds(salaries: readonly EmployeeSalary[]): Set<string> {
  return new Set(salaries.filter((salary) => salary.effectiveTo == null).map((salary) => salary.employeeId))
}

export function currencyByEmployee(salaries: readonly EmployeeSalary[]): Map<string, string | null> {
  const currencies = new Map<string, Set<string>>()
  for (const salary of salaries) {
    if (salary.effectiveTo != null) continue
    const current = currencies.get(salary.employeeId) ?? new Set<string>()
    if (salary.currency) current.add(salary.currency)
    currencies.set(salary.employeeId, current)
  }
  return new Map(
    [...currencies.entries()].map(([employeeId, codes]) => [
      employeeId,
      codes.size === 1 ? [...codes][0] : null,
    ]),
  )
}

export interface PayrollMoneyGroup {
  currency: string | null
  gross: number
  deductions: number
  net: number
  count: number
}

export function sumPayslipsByCurrency(
  payslips: readonly Payslip[],
  currencies: ReadonlyMap<string, string | null>,
): PayrollMoneyGroup[] {
  const groups = new Map<string, PayrollMoneyGroup>()
  for (const payslip of payslips) {
    const currency = currencies.get(payslip.employeeId) ?? null
    const key = currency ?? ''
    const current = groups.get(key) ?? { currency, gross: 0, deductions: 0, net: 0, count: 0 }
    current.gross = addMoney(current.gross, moneyNumber(payslip.grossPay) ?? 0)
    current.deductions = addMoney(current.deductions, moneyNumber(payslip.totalDeductions) ?? 0)
    current.net = addMoney(current.net, moneyNumber(payslip.netPay) ?? 0)
    current.count += 1
    groups.set(key, current)
  }
  return [...groups.values()]
}

export function latestProcessedPeriod(periods: readonly PayrollPeriod[]): PayrollPeriod | null {
  return periods.reduce<PayrollPeriod | null>((latest, period) => {
    if (!period.processedAt) return latest
    if (!latest?.processedAt || period.processedAt > latest.processedAt) return period
    return latest
  }, null)
}
