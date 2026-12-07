import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useAuth } from '@/app/providers/AuthProvider'
import { ORGANIZATION_ATTENDANCE_ROLES } from '@/app/layouts/navConfig'
import {
  approveLeaveRequest,
  createLeaveRequest,
  fetchHolidays,
  fetchLeaveBalances,
  fetchLeaveRequests,
  fetchLeaveSummary,
  fetchLeaveTypes,
  rejectLeaveRequest,
  withdrawLeaveRequest,
} from './api'
import type { LeaveBalanceFilters, LeaveRequestFilters } from './types'

export const leaveKeys = {
  all: ['leave'] as const,
  types: () => [...leaveKeys.all, 'types'] as const,
  summary: (from: string, to: string) => [...leaveKeys.all, 'summary', from, to] as const,
  requests: (filters: LeaveRequestFilters) => [...leaveKeys.all, 'requests', filters] as const,
  balances: (filters: LeaveBalanceFilters) => [...leaveKeys.all, 'balances', filters] as const,
  holidays: () => [...leaveKeys.all, 'holidays'] as const,
}

const HR_ROLES = ['SUPER_ADMIN', 'HR_ADMIN', 'HR_OFFICER', 'ORG_ADMIN'] as const

export function useLeaveAccess() {
  const { hasPermission, hasRole, user } = useAuth()
  const orgWide = hasRole(...HR_ROLES)
  const manager = hasRole('DEPT_MANAGER')
  return {
    canRead: hasPermission('leave:read'),
    canWrite: hasPermission('leave:write'),
    canApprove: hasPermission('leave:approve'),
    canSeeOthers: orgWide || manager,
    canOpenWorkRecords:
      hasPermission('attendance:read') && hasRole(...ORGANIZATION_ATTENDANCE_ROLES),
    employeeId: user?.employeeId ?? null,
  }
}

export function useLeaveTypesQuery() {
  return useQuery({
    queryKey: leaveKeys.types(),
    queryFn: fetchLeaveTypes,
  })
}

export function useLeaveSummaryQuery(from: string, to: string) {
  return useQuery({
    queryKey: leaveKeys.summary(from, to),
    queryFn: () => fetchLeaveSummary(from, to),
  })
}

export function useLeaveRequestsQuery(filters: LeaveRequestFilters) {
  return useQuery({
    queryKey: leaveKeys.requests(filters),
    queryFn: () => fetchLeaveRequests(filters),
  })
}

export function useLeaveBalancesQuery(filters: LeaveBalanceFilters) {
  return useQuery({
    queryKey: leaveKeys.balances(filters),
    queryFn: () => fetchLeaveBalances(filters),
  })
}

export function useHolidaysQuery() {
  return useQuery({
    queryKey: leaveKeys.holidays(),
    queryFn: fetchHolidays,
  })
}

async function refreshLeave(queryClient: ReturnType<typeof useQueryClient>) {
  await Promise.all([
    queryClient.invalidateQueries({ queryKey: leaveKeys.all }),
    queryClient.invalidateQueries({ queryKey: ['attendance', 'org-board', 'leave'] }),
    queryClient.invalidateQueries({ queryKey: ['attendance', 'month-board', 'leave'] }),
    queryClient.invalidateQueries({ queryKey: ['dashboard', 'summary'] }),
  ])
}

export function useCreateLeaveRequestMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: createLeaveRequest,
    onSuccess: () => refreshLeave(queryClient),
  })
}

export function useApproveLeaveRequestMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, reviewNotes }: { id: string; reviewNotes?: string }) => approveLeaveRequest(id, reviewNotes),
    onSuccess: () => refreshLeave(queryClient),
  })
}

export function useRejectLeaveRequestMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, reviewNotes }: { id: string; reviewNotes?: string }) => rejectLeaveRequest(id, reviewNotes),
    onSuccess: () => refreshLeave(queryClient),
  })
}

export function useWithdrawLeaveRequestMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: withdrawLeaveRequest,
    onSuccess: () => refreshLeave(queryClient),
  })
}
