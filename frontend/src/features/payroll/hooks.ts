import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useAuth } from '@/app/providers/AuthProvider'
import {
  addSalaryComponent,
  assignEmployeeSalary,
  createPayrollPeriod,
  createSalaryStructure,
  fetchAllEmployeeSalaries,
  fetchAllPayrollPeriods,
  fetchAllPayslips,
  fetchAllSalaryStructures,
  fetchEmployeeSalaries,
  fetchPayrollPeriods,
  fetchPayslip,
  fetchPayslips,
  fetchSalaryStructures,
  processPayrollPeriod,
} from './api'
import type { EmployeeSalaryWrite, PayrollPeriodWrite, SalaryComponentWrite, SalaryStructureWrite } from './types'

function useOrganizationId() {
  return useAuth().user?.organizationId ?? null
}

export function usePayrollAccess() {
  const { hasPermission } = useAuth()
  return {
    canRead: hasPermission('payroll:read'),
    canWrite: hasPermission('payroll:write'),
  }
}

function useRefreshPayroll() {
  const queryClient = useQueryClient()
  return () => queryClient.invalidateQueries({ queryKey: ['payroll'] })
}

export function useSalaryStructuresQuery(page: number, size: number) {
  const organizationId = useOrganizationId()
  return useQuery({
    queryKey: ['payroll', organizationId, 'structures', page, size],
    queryFn: () => fetchSalaryStructures(page, size),
    enabled: Boolean(organizationId),
  })
}

export function useAllSalaryStructuresQuery() {
  const organizationId = useOrganizationId()
  return useQuery({
    queryKey: ['payroll', organizationId, 'structures', 'all'],
    queryFn: fetchAllSalaryStructures,
    enabled: Boolean(organizationId),
  })
}

export function useCreateSalaryStructureMutation() {
  const refresh = useRefreshPayroll()
  return useMutation({
    mutationFn: (payload: SalaryStructureWrite) => createSalaryStructure(payload),
    onSuccess: () => refresh(),
  })
}

export function useAddSalaryComponentMutation(structureId: string) {
  const refresh = useRefreshPayroll()
  return useMutation({
    mutationFn: (payload: SalaryComponentWrite) => addSalaryComponent(structureId, payload),
    onSuccess: () => refresh(),
  })
}

export function useEmployeeSalariesQuery(page: number, size: number) {
  const organizationId = useOrganizationId()
  return useQuery({
    queryKey: ['payroll', organizationId, 'salaries', page, size],
    queryFn: () => fetchEmployeeSalaries(page, size),
    enabled: Boolean(organizationId),
  })
}

export function useAllEmployeeSalariesQuery() {
  const organizationId = useOrganizationId()
  return useQuery({
    queryKey: ['payroll', organizationId, 'salaries', 'all'],
    queryFn: fetchAllEmployeeSalaries,
    enabled: Boolean(organizationId),
  })
}

export function useAssignEmployeeSalaryMutation() {
  const refresh = useRefreshPayroll()
  return useMutation({
    mutationFn: (payload: EmployeeSalaryWrite) => assignEmployeeSalary(payload),
    onSuccess: () => refresh(),
  })
}

export function usePayrollPeriodsQuery(page: number, size: number) {
  const organizationId = useOrganizationId()
  return useQuery({
    queryKey: ['payroll', organizationId, 'periods', page, size],
    queryFn: () => fetchPayrollPeriods(page, size),
    enabled: Boolean(organizationId),
  })
}

export function useAllPayrollPeriodsQuery() {
  const organizationId = useOrganizationId()
  return useQuery({
    queryKey: ['payroll', organizationId, 'periods', 'all'],
    queryFn: fetchAllPayrollPeriods,
    enabled: Boolean(organizationId),
  })
}

export function useCreatePayrollPeriodMutation() {
  const refresh = useRefreshPayroll()
  return useMutation({
    mutationFn: (payload: PayrollPeriodWrite) => createPayrollPeriod(payload),
    onSuccess: () => refresh(),
  })
}

export function useProcessPayrollMutation() {
  const refresh = useRefreshPayroll()
  return useMutation({
    mutationFn: (periodId: string) => processPayrollPeriod(periodId),
    onSuccess: () => refresh(),
  })
}

export function usePayslipsQuery(periodId: string | null, page: number, size: number) {
  const organizationId = useOrganizationId()
  return useQuery({
    queryKey: ['payroll', organizationId, 'payslips', periodId, page, size],
    queryFn: () => fetchPayslips(periodId as string, page, size),
    enabled: Boolean(organizationId && periodId),
  })
}

export function usePayslipQuery(id: string | null) {
  const organizationId = useOrganizationId()
  return useQuery({
    queryKey: ['payroll', organizationId, 'payslip', id],
    queryFn: () => fetchPayslip(id as string),
    enabled: Boolean(organizationId && id),
  })
}

export function usePayrollOverviewQuery() {
  const organizationId = useOrganizationId()
  return useQuery({
    queryKey: ['payroll', organizationId, 'overview'],
    enabled: Boolean(organizationId),
    queryFn: async () => {
      const [periods, salaries] = await Promise.all([fetchAllPayrollPeriods(), fetchAllEmployeeSalaries()])
      const closed = periods.items.filter((period) => period.status === 'CLOSED')
      const payslipSets = await Promise.all(closed.map((period) => fetchAllPayslips(period.id)))
      return {
        periods,
        salaries,
        payslips: payslipSets.flatMap((result) => result.items),
        payslipsComplete: periods.complete && payslipSets.every((result) => result.complete),
      }
    },
  })
}
