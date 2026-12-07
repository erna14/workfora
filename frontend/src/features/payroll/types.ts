export type SalaryComponentType = 'EARNING' | 'DEDUCTION'
export type ComponentMethod = 'FIXED' | 'PERCENTAGE'
export type PayrollPeriodStatus = 'OPEN' | 'PROCESSING' | 'CLOSED'

export interface SalaryComponent {
  id: string
  name: string
  componentType: string
  amount: number | null
  percentage: number | null
  sortOrder: number
}

export interface SalaryStructure {
  id: string
  name: string
  currency: string
  description: string | null
  active: boolean
  components: SalaryComponent[]
}

export interface SalaryStructureWrite {
  name: string
  currency: string
  description: string | null
}

export interface SalaryComponentWrite {
  name: string
  componentType: SalaryComponentType
  amount: number | null
  percentage: number | null
  sortOrder: number
}

export interface EmployeeSalary {
  id: string
  employeeId: string
  structureId: string
  basicSalary: number
  effectiveFrom: string
  effectiveTo: string | null
  employeeName: string | null
  employeeNumber: string | null
  structureName: string | null
  currency: string | null
}

export interface EmployeeSalaryWrite {
  employeeId: string
  structureId: string
  basicSalary: number
  effectiveFrom: string
}

export interface PayrollPeriod {
  id: string
  name: string
  startDate: string
  endDate: string
  status: string
  processedAt: string | null
}

export interface PayrollPeriodWrite {
  name: string
  startDate: string
  endDate: string
}

export interface PayslipLine {
  id: string
  componentName: string
  componentType: string
  amount: number
}

export interface Payslip {
  id: string
  periodId: string
  employeeId: string
  grossPay: number
  totalDeductions: number
  netPay: number
  status: string
  lines: PayslipLine[]
}

export interface CollectionResult<T> {
  items: T[]
  complete: boolean
}
