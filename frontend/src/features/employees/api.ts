import { api } from '@/services/apiClient'
import type { ApiResponse, PageParams, PageResponse } from '@/types/api'
import { toSearchParams } from '@/utils/queryParams'
import type {
  AddressWriteRequest,
  BankAccountCreateRequest,
  BankAccountUpdateRequest,
  EmployeeBankAccount,
  ContractWriteRequest,
  EmployeeAddress,
  EmployeeContract,
  EmployeeCreateRequest,
  EmployeeDetail,
  EmployeeListItem,
  EmployeeStatus,
  EmployeeObligation,
  EmployeeUpdateRequest,
  ObligationCreateRequest,
  ObligationPaymentHistory,
  ObligationUpdateRequest,
} from './types'

export interface EmployeeListParams extends PageParams {
  status?: EmployeeStatus | ''
  departmentId?: string
}

function unwrap<T>(response: ApiResponse<T> | T): T {
  if (response && typeof response === 'object' && 'data' in response) {
    return (response as ApiResponse<T>).data
  }
  return response as T
}

export async function fetchEmployees(
  params: EmployeeListParams,
): Promise<PageResponse<EmployeeListItem>> {
  const qs = toSearchParams({
    page: params.page ?? 0,
    size: params.size ?? 20,
    sort: params.sort,
    search: params.search,
    status: params.status || undefined,
    departmentId: params.departmentId || undefined,
  })
  return api.get<PageResponse<EmployeeListItem>>(`/employees${qs}`)
}

export async function fetchEmployee(id: string): Promise<EmployeeDetail> {
  const response = await api.get<ApiResponse<EmployeeDetail> | EmployeeDetail>(`/employees/${id}`)
  return unwrap(response)
}

export async function createEmployee(payload: EmployeeCreateRequest): Promise<EmployeeDetail> {
  const response = await api.post<ApiResponse<EmployeeDetail> | EmployeeDetail>(
    '/employees',
    payload,
  )
  return unwrap(response)
}

export async function updateEmployee(
  id: string,
  payload: EmployeeUpdateRequest,
): Promise<EmployeeDetail> {
  const response = await api.patch<ApiResponse<EmployeeDetail> | EmployeeDetail>(
    `/employees/${id}`,
    payload,
  )
  return unwrap(response)
}

export async function deactivateEmployee(id: string): Promise<EmployeeDetail> {
  const response = await api.post<ApiResponse<EmployeeDetail> | EmployeeDetail>(
    `/employees/${id}/deactivate`,
  )
  return unwrap(response)
}

export async function fetchContracts(employeeId: string): Promise<EmployeeContract[]> {
  const response = await api.get<ApiResponse<EmployeeContract[]> | EmployeeContract[]>(
    `/employees/${employeeId}/contracts`,
  )
  return unwrap(response)
}

export async function createContract(
  employeeId: string,
  payload: ContractWriteRequest,
): Promise<EmployeeContract> {
  const response = await api.post<ApiResponse<EmployeeContract> | EmployeeContract>(
    `/employees/${employeeId}/contracts`,
    payload,
  )
  return unwrap(response)
}

export async function updateContract(
  employeeId: string,
  contractId: string,
  payload: ContractWriteRequest,
): Promise<EmployeeContract> {
  const response = await api.patch<ApiResponse<EmployeeContract> | EmployeeContract>(
    `/employees/${employeeId}/contracts/${contractId}`,
    payload,
  )
  return unwrap(response)
}

export async function fetchAddresses(employeeId: string): Promise<EmployeeAddress[]> {
  const response = await api.get<ApiResponse<EmployeeAddress[]> | EmployeeAddress[]>(
    `/employees/${employeeId}/addresses`,
  )
  return unwrap(response)
}

export async function createAddress(
  employeeId: string,
  payload: AddressWriteRequest,
): Promise<EmployeeAddress> {
  const response = await api.post<ApiResponse<EmployeeAddress> | EmployeeAddress>(
    `/employees/${employeeId}/addresses`,
    payload,
  )
  return unwrap(response)
}

export async function updateAddress(
  employeeId: string,
  addressId: string,
  payload: AddressWriteRequest,
): Promise<EmployeeAddress> {
  const response = await api.patch<ApiResponse<EmployeeAddress> | EmployeeAddress>(
    `/employees/${employeeId}/addresses/${addressId}`,
    payload,
  )
  return unwrap(response)
}

export async function fetchBankAccounts(employeeId: string): Promise<EmployeeBankAccount[]> {
  const response = await api.get<ApiResponse<EmployeeBankAccount[]> | EmployeeBankAccount[]>(
    `/employees/${employeeId}/bank-accounts`,
  )
  return unwrap(response)
}

export async function createBankAccount(
  employeeId: string,
  payload: BankAccountCreateRequest,
): Promise<EmployeeBankAccount> {
  const response = await api.post<ApiResponse<EmployeeBankAccount> | EmployeeBankAccount>(
    `/employees/${employeeId}/bank-accounts`,
    payload,
  )
  return unwrap(response)
}

export async function updateBankAccount(
  employeeId: string,
  accountId: string,
  payload: BankAccountUpdateRequest,
): Promise<EmployeeBankAccount> {
  const response = await api.patch<ApiResponse<EmployeeBankAccount> | EmployeeBankAccount>(
    `/employees/${employeeId}/bank-accounts/${accountId}`,
    payload,
  )
  return unwrap(response)
}

export async function setPrimaryBankAccount(
  employeeId: string,
  accountId: string,
): Promise<EmployeeBankAccount> {
  const response = await api.post<ApiResponse<EmployeeBankAccount> | EmployeeBankAccount>(
    `/employees/${employeeId}/bank-accounts/${accountId}/primary`,
  )
  return unwrap(response)
}

export async function verifyBankAccount(
  employeeId: string,
  accountId: string,
): Promise<EmployeeBankAccount> {
  const response = await api.post<ApiResponse<EmployeeBankAccount> | EmployeeBankAccount>(
    `/employees/${employeeId}/bank-accounts/${accountId}/verify`,
  )
  return unwrap(response)
}

export async function archiveBankAccount(
  employeeId: string,
  accountId: string,
): Promise<EmployeeBankAccount> {
  const response = await api.post<ApiResponse<EmployeeBankAccount> | EmployeeBankAccount>(
    `/employees/${employeeId}/bank-accounts/${accountId}/archive`,
  )
  return unwrap(response)
}

export async function fetchObligations(employeeId: string): Promise<EmployeeObligation[]> {
  const response = await api.get<ApiResponse<EmployeeObligation[]> | EmployeeObligation[]>(
    `/employees/${employeeId}/obligations`,
  )
  return unwrap(response)
}

export async function createObligation(
  employeeId: string,
  payload: ObligationCreateRequest,
): Promise<EmployeeObligation> {
  const response = await api.post<ApiResponse<EmployeeObligation> | EmployeeObligation>(
    `/employees/${employeeId}/obligations`,
    payload,
  )
  return unwrap(response)
}

export async function updateObligation(
  employeeId: string,
  obligationId: string,
  payload: ObligationUpdateRequest,
): Promise<EmployeeObligation> {
  const response = await api.patch<ApiResponse<EmployeeObligation> | EmployeeObligation>(
    `/employees/${employeeId}/obligations/${obligationId}`,
    payload,
  )
  return unwrap(response)
}

export async function pauseObligation(employeeId: string, obligationId: string): Promise<EmployeeObligation> {
  const response = await api.post<ApiResponse<EmployeeObligation> | EmployeeObligation>(
    `/employees/${employeeId}/obligations/${obligationId}/pause`,
  )
  return unwrap(response)
}

export async function resumeObligation(employeeId: string, obligationId: string): Promise<EmployeeObligation> {
  const response = await api.post<ApiResponse<EmployeeObligation> | EmployeeObligation>(
    `/employees/${employeeId}/obligations/${obligationId}/resume`,
  )
  return unwrap(response)
}

export async function cancelObligation(
  employeeId: string,
  obligationId: string,
  reason?: string,
): Promise<EmployeeObligation> {
  const response = await api.post<ApiResponse<EmployeeObligation> | EmployeeObligation>(
    `/employees/${employeeId}/obligations/${obligationId}/cancel`,
    { reason: reason || null },
  )
  return unwrap(response)
}

export async function fetchObligationPayments(
  employeeId: string,
  obligationId: string,
): Promise<ObligationPaymentHistory> {
  const response = await api.get<ApiResponse<ObligationPaymentHistory> | ObligationPaymentHistory>(
    `/employees/${employeeId}/obligations/${obligationId}/payments`,
  )
  return unwrap(response)
}

export async function recordObligationPayment(
  employeeId: string,
  obligationId: string,
  payload: { amount: number; paymentDate: string },
): Promise<ObligationPaymentHistory> {
  const response = await api.post<ApiResponse<ObligationPaymentHistory> | ObligationPaymentHistory>(
    `/employees/${employeeId}/obligations/${obligationId}/payments`,
    payload,
  )
  return unwrap(response)
}

export async function activateEmployee(id: string): Promise<EmployeeDetail> {
  const response = await api.post<ApiResponse<EmployeeDetail> | EmployeeDetail>(
    `/employees/${id}/activate`,
  )
  return unwrap(response)
}
