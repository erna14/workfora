import { api } from '@/services/apiClient'
import type { ApiResponse, PageResponse } from '@/types/api'
import { toSearchParams } from '@/utils/queryParams'
import type {
  CollectionResult,
  EmployeeSalary,
  EmployeeSalaryWrite,
  PayrollPeriod,
  PayrollPeriodWrite,
  Payslip,
  SalaryComponent,
  SalaryComponentWrite,
  SalaryStructure,
  SalaryStructureWrite,
} from './types'

const PAGE_CAP = 50

function unwrap<T>(response: ApiResponse<T> | T): T {
  if (response && typeof response === 'object' && 'data' in response) {
    return (response as ApiResponse<T>).data
  }
  return response as T
}

async function fetchEveryPage<T>(
  load: (page: number, size: number) => Promise<PageResponse<T>>,
  size = 100,
): Promise<CollectionResult<T>> {
  const first = await load(0, size)
  const items = [...first.data]
  const pages = Math.min(first.meta.totalPages, PAGE_CAP)
  for (let page = 1; page < pages; page += 1) {
    const next = await load(page, size)
    items.push(...next.data)
  }
  return { items, complete: first.meta.totalPages <= PAGE_CAP }
}

export function fetchSalaryStructures(page: number, size: number) {
  return api.get<PageResponse<SalaryStructure>>(`/payroll/structures${toSearchParams({ page, size })}`)
}

export function fetchAllSalaryStructures() {
  return fetchEveryPage(fetchSalaryStructures)
}

export async function createSalaryStructure(payload: SalaryStructureWrite) {
  return unwrap(await api.post<ApiResponse<SalaryStructure>>('/payroll/structures', payload))
}

export async function addSalaryComponent(structureId: string, payload: SalaryComponentWrite) {
  return unwrap(await api.post<ApiResponse<SalaryComponent>>(`/payroll/structures/${structureId}/components`, payload))
}

export function fetchEmployeeSalaries(page: number, size: number) {
  return api.get<PageResponse<EmployeeSalary>>(`/payroll/employee-salaries${toSearchParams({ page, size })}`)
}

export function fetchAllEmployeeSalaries() {
  return fetchEveryPage(fetchEmployeeSalaries)
}

export async function assignEmployeeSalary(payload: EmployeeSalaryWrite) {
  return unwrap(await api.post<ApiResponse<EmployeeSalary>>('/payroll/employee-salaries', payload))
}

export function fetchPayrollPeriods(page: number, size: number) {
  return api.get<PageResponse<PayrollPeriod>>(`/payroll/periods${toSearchParams({ page, size })}`)
}

export function fetchAllPayrollPeriods() {
  return fetchEveryPage(fetchPayrollPeriods)
}

export async function createPayrollPeriod(payload: PayrollPeriodWrite) {
  return unwrap(await api.post<ApiResponse<PayrollPeriod>>('/payroll/periods', payload))
}

export async function processPayrollPeriod(periodId: string) {
  return unwrap(await api.post<ApiResponse<Payslip[]>>(`/payroll/periods/${periodId}/process`))
}

export function fetchPayslips(periodId: string, page: number, size: number) {
  return api.get<PageResponse<Payslip>>(`/payroll/payslips${toSearchParams({ periodId, page, size })}`)
}

export function fetchAllPayslips(periodId: string) {
  return fetchEveryPage((page, size) => fetchPayslips(periodId, page, size))
}

export async function fetchPayslip(id: string) {
  return unwrap(await api.get<ApiResponse<Payslip>>(`/payroll/payslips/${id}`))
}
