import { notifications } from '@mantine/notifications'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useCallback } from 'react'
import { useAuth } from '@/app/providers/AuthProvider'
import { errorMessage } from '@/utils/format'
import {
  activateEmployee,
  archiveBankAccount,
  createAddress,
  createBankAccount,
  createContract,
  createEmployee,
  deactivateEmployee,
  fetchAddresses,
  fetchBankAccounts,
  fetchContracts,
  fetchEmployee,
  fetchEmployees,
  fetchObligationPayments,
  fetchObligations,
  pauseObligation,
  recordObligationPayment,
  resumeObligation,
  setPrimaryBankAccount,
  updateAddress,
  updateBankAccount,
  verifyBankAccount,
  updateContract,
  updateEmployee,
  updateObligation,
  cancelObligation,
  createObligation,
  type EmployeeListParams,
} from './api'
import { settleBulk, type BulkSettlement } from './structure'
import type {
  AddressWriteRequest,
  BankAccountCreateRequest,
  BankAccountUpdateRequest,
  ContractWriteRequest,
  ObligationCreateRequest,
  ObligationUpdateRequest,
  EmployeeCreateRequest,
  EmployeeUpdateRequest,
} from './types'

export const employeeKeys = {
  all: ['employees'] as const,
  lists: () => [...employeeKeys.all, 'list'] as const,
  list: (params: EmployeeListParams) => [...employeeKeys.lists(), params] as const,
  details: () => [...employeeKeys.all, 'detail'] as const,
  detail: (id: string) => [...employeeKeys.details(), id] as const,
  contracts: (id: string) => [...employeeKeys.all, 'contracts', id] as const,
  addresses: (id: string) => [...employeeKeys.all, 'addresses', id] as const,
  bankAccounts: (id: string) => [...employeeKeys.all, 'bank-accounts', id] as const,
  obligations: (id: string) => [...employeeKeys.all, 'obligations', id] as const,
  obligationPayments: (employeeId: string, obligationId: string) =>
    [...employeeKeys.all, 'obligation-payments', employeeId, obligationId] as const,
}

export function useEmployeesQuery(params: EmployeeListParams) {
  const organizationId = useAuth().user?.organizationId ?? null
  return useQuery({
    queryKey: [...employeeKeys.list(params), organizationId],
    queryFn: () => fetchEmployees(params),
    enabled: Boolean(organizationId),
  })
}

export function useEmployeeQuery(id: string | undefined) {
  return useQuery({
    queryKey: employeeKeys.detail(id ?? ''),
    queryFn: () => {
      if (!id) throw new Error('Employee id is required')
      return fetchEmployee(id)
    },
    enabled: Boolean(id),
  })
}

export function useContractsQuery(employeeId: string | undefined) {
  return useQuery({
    queryKey: employeeKeys.contracts(employeeId ?? ''),
    queryFn: () => {
      if (!employeeId) throw new Error('Employee id is required')
      return fetchContracts(employeeId)
    },
    enabled: Boolean(employeeId),
  })
}

export function useSaveContractMutation(employeeId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: { contractId?: string; payload: ContractWriteRequest }) =>
      input.contractId
        ? updateContract(employeeId, input.contractId, input.payload)
        : createContract(employeeId, input.payload),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: employeeKeys.contracts(employeeId) })
      notifications.show({ color: 'green', message: 'Employment contract saved' })
    },
    onError: (error) => {
      notifications.show({ color: 'red', message: errorMessage(error) })
    },
  })
}

export function useAddressesQuery(employeeId: string | undefined) {
  return useQuery({
    queryKey: employeeKeys.addresses(employeeId ?? ''),
    queryFn: () => {
      if (!employeeId) throw new Error('Employee id is required')
      return fetchAddresses(employeeId)
    },
    enabled: Boolean(employeeId),
  })
}

export function useSaveAddressMutation(employeeId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: { addressId?: string; payload: AddressWriteRequest }) =>
      input.addressId
        ? updateAddress(employeeId, input.addressId, input.payload)
        : createAddress(employeeId, input.payload),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: employeeKeys.addresses(employeeId) })
      notifications.show({ color: 'green', message: 'Address saved' })
    },
    onError: (error) => {
      notifications.show({ color: 'red', message: errorMessage(error) })
    },
  })
}

export function useBankAccountsQuery(employeeId: string | undefined, enabled: boolean) {
  return useQuery({
    queryKey: employeeKeys.bankAccounts(employeeId ?? ''),
    queryFn: () => {
      if (!employeeId) throw new Error('Employee id is required')
      return fetchBankAccounts(employeeId)
    },
    enabled: Boolean(employeeId) && enabled,
  })
}

export function useSaveBankAccountMutation(employeeId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: {
      accountId?: string
      payload: BankAccountCreateRequest | BankAccountUpdateRequest
    }) =>
      input.accountId
        ? updateBankAccount(employeeId, input.accountId, input.payload)
        : createBankAccount(employeeId, input.payload as BankAccountCreateRequest),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: employeeKeys.bankAccounts(employeeId) })
      notifications.show({ color: 'green', message: 'Bank account saved' })
    },
    onError: (error) => {
      notifications.show({ color: 'red', message: errorMessage(error) })
    },
  })
}

function useBankAction(employeeId: string, message: string) {
  const queryClient = useQueryClient()
  return {
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: employeeKeys.bankAccounts(employeeId) })
      notifications.show({ color: 'green', message })
    },
    onError: (error: unknown) => {
      notifications.show({ color: 'red', message: errorMessage(error) })
    },
  }
}

export function useSetPrimaryBankAccountMutation(employeeId: string) {
  return useMutation({
    mutationFn: (accountId: string) => setPrimaryBankAccount(employeeId, accountId),
    ...useBankAction(employeeId, 'Primary account updated'),
  })
}

export function useVerifyBankAccountMutation(employeeId: string) {
  return useMutation({
    mutationFn: (accountId: string) => verifyBankAccount(employeeId, accountId),
    ...useBankAction(employeeId, 'Bank details confirmed'),
  })
}

export function useArchiveBankAccountMutation(employeeId: string) {
  return useMutation({
    mutationFn: (accountId: string) => archiveBankAccount(employeeId, accountId),
    ...useBankAction(employeeId, 'Bank account archived'),
  })
}

export function useObligationsQuery(employeeId: string | undefined, enabled: boolean) {
  return useQuery({
    queryKey: employeeKeys.obligations(employeeId ?? ''),
    queryFn: () => fetchObligations(employeeId ?? ''),
    enabled: Boolean(employeeId) && enabled,
  })
}

export function useObligationPaymentsQuery(employeeId: string, obligationId: string | null) {
  return useQuery({
    queryKey: employeeKeys.obligationPayments(employeeId, obligationId ?? ''),
    queryFn: () => fetchObligationPayments(employeeId, obligationId ?? ''),
    enabled: Boolean(obligationId),
  })
}

export function useSaveObligationMutation(employeeId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: { obligationId?: string; payload: ObligationCreateRequest | ObligationUpdateRequest }) =>
      input.obligationId
        ? updateObligation(employeeId, input.obligationId, input.payload as ObligationUpdateRequest)
        : createObligation(employeeId, input.payload as ObligationCreateRequest),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: employeeKeys.obligations(employeeId) })
      notifications.show({ color: 'green', message: 'Obligation saved' })
    },
    onError: (error) => {
      notifications.show({ color: 'red', message: errorMessage(error) })
    },
  })
}

function useObligationAction(employeeId: string, message: string) {
  const queryClient = useQueryClient()
  return {
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: employeeKeys.obligations(employeeId) })
      await queryClient.invalidateQueries({ queryKey: [...employeeKeys.all, 'obligation-payments', employeeId] })
      notifications.show({ color: 'green', message })
    },
    onError: (error: unknown) => {
      notifications.show({ color: 'red', message: errorMessage(error) })
    },
  }
}

export function usePauseObligationMutation(employeeId: string) {
  return useMutation({
    mutationFn: (obligationId: string) => pauseObligation(employeeId, obligationId),
    ...useObligationAction(employeeId, 'Obligation paused'),
  })
}

export function useResumeObligationMutation(employeeId: string) {
  return useMutation({
    mutationFn: (obligationId: string) => resumeObligation(employeeId, obligationId),
    ...useObligationAction(employeeId, 'Obligation resumed'),
  })
}

export function useCancelObligationMutation(employeeId: string) {
  return useMutation({
    mutationFn: (input: { obligationId: string; reason?: string }) =>
      cancelObligation(employeeId, input.obligationId, input.reason),
    ...useObligationAction(employeeId, 'Obligation cancelled'),
  })
}

export function useRecordObligationPaymentMutation(employeeId: string) {
  return useMutation({
    mutationFn: (input: { obligationId: string; amount: number; paymentDate: string }) =>
      recordObligationPayment(employeeId, input.obligationId, {
        amount: input.amount,
        paymentDate: input.paymentDate,
      }),
    ...useObligationAction(employeeId, 'Payment recorded'),
  })
}

export function useCreateEmployeeMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (payload: EmployeeCreateRequest) => createEmployee(payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: employeeKeys.lists() })
      void queryClient.invalidateQueries({ queryKey: ['departments'] })
      void queryClient.invalidateQueries({ queryKey: ['positions'] })
      notifications.show({ color: 'green', message: 'Employee created' })
    },
    onError: (error) => {
      notifications.show({ color: 'red', message: errorMessage(error) })
    },
  })
}

export function useUpdateEmployeeMutation(id: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (payload: EmployeeUpdateRequest) => updateEmployee(id, payload),
    onSuccess: (data) => {
      void queryClient.invalidateQueries({ queryKey: employeeKeys.lists() })
      void queryClient.invalidateQueries({ queryKey: ['departments'] })
      void queryClient.invalidateQueries({ queryKey: ['positions'] })
      queryClient.setQueryData(employeeKeys.detail(id), data)
      notifications.show({ color: 'green', message: 'Employee updated' })
    },
    onError: (error) => {
      notifications.show({ color: 'red', message: errorMessage(error) })
    },
  })
}

export function useDeactivateEmployeeMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => deactivateEmployee(id),
    onSuccess: (_data, id) => {
      void queryClient.invalidateQueries({ queryKey: employeeKeys.lists() })
      void queryClient.invalidateQueries({ queryKey: employeeKeys.detail(id) })
      notifications.show({ color: 'green', message: 'Employee deactivated' })
    },
    onError: (error) => {
      notifications.show({ color: 'red', message: errorMessage(error) })
    },
  })
}

export function useActivateEmployeeMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => activateEmployee(id),
    onSuccess: (_data, id) => {
      void queryClient.invalidateQueries({ queryKey: employeeKeys.lists() })
      void queryClient.invalidateQueries({ queryKey: employeeKeys.detail(id) })
      notifications.show({ color: 'green', message: 'Employee activated' })
    },
    onError: (error) => {
      notifications.show({ color: 'red', message: errorMessage(error) })
    },
  })
}

interface BulkItem {
  id: string
  label: string
}

function useRefreshEmployees() {
  const queryClient = useQueryClient()
  return useCallback(async () => {
    await queryClient.invalidateQueries({ queryKey: employeeKeys.lists() })
    await queryClient.invalidateQueries({ queryKey: employeeKeys.details() })
    await queryClient.invalidateQueries({ queryKey: ['departments'] })
    await queryClient.invalidateQueries({ queryKey: ['positions'] })
  }, [queryClient])
}

async function settleAndRefresh(
  jobs: Array<BulkItem & { run: () => Promise<void> }>,
  refresh: () => Promise<void>,
): Promise<BulkSettlement> {
  const result = await settleBulk(jobs, errorMessage)
  if (result.succeededIds.length > 0) await refresh()
  return result
}

export function useBulkDeactivateEmployeesMutation() {
  const refresh = useRefreshEmployees()
  return useMutation({
    mutationFn: (items: BulkItem[]) =>
      settleAndRefresh(
        items.map((item) => ({
          ...item,
          run: () => deactivateEmployee(item.id).then(() => undefined),
        })),
        refresh,
      ),
  })
}

export function useBulkUpdateEmployeesMutation() {
  const refresh = useRefreshEmployees()
  return useMutation({
    mutationFn: (items: Array<BulkItem & { payload: EmployeeUpdateRequest }>) =>
      settleAndRefresh(
        items.map((item) => ({
          id: item.id,
          label: item.label,
          run: () => updateEmployee(item.id, item.payload).then(() => undefined),
        })),
        refresh,
      ),
  })
}
