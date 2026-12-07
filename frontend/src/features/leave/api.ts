import { api } from '@/services/apiClient'
import type { ApiResponse, PageResponse } from '@/types/api'
import { toSearchParams } from '@/utils/queryParams'
import type {
  HolidayItem,
  LeaveBalance,
  LeaveBalanceFilters,
  LeaveRequest,
  LeaveRequestFilters,
  LeaveSummary,
  LeaveType,
} from './types'

function unwrap<T>(response: ApiResponse<T>): T {
  return response.data
}

export function fetchLeaveTypes() {
  return api.get<ApiResponse<LeaveType[]>>('/leave/types').then(unwrap)
}

export function fetchLeaveSummary(from: string, to: string) {
  return api
    .get<ApiResponse<LeaveSummary>>(`/leave/summary${toSearchParams({ from, to })}`)
    .then(unwrap)
}

export function fetchLeaveRequests(filters: LeaveRequestFilters) {
  return api.get<PageResponse<LeaveRequest>>(
    `/leave/requests${toSearchParams({
      page: filters.page,
      size: filters.size,
      search: filters.search,
      status: filters.status,
      departmentId: filters.departmentId,
      leaveTypeId: filters.leaveTypeId,
      from: filters.from,
      to: filters.to,
    })}`,
  )
}

export function fetchLeaveBalances(filters: LeaveBalanceFilters) {
  return api.get<PageResponse<LeaveBalance>>(
    `/leave/balances${toSearchParams({
      page: filters.page,
      size: filters.size,
      year: filters.year,
      search: filters.search,
      departmentId: filters.departmentId,
    })}`,
  )
}

export function createLeaveRequest(body: {
  leaveTypeId: string
  startDate: string
  endDate: string
  reason?: string
}) {
  return api.post<ApiResponse<LeaveRequest>>('/leave/requests', body).then(unwrap)
}

export function approveLeaveRequest(id: string, reviewNotes?: string) {
  return api.post<ApiResponse<LeaveRequest>>(`/leave/requests/${id}/approve`, { reviewNotes: reviewNotes || null }).then(unwrap)
}

export function rejectLeaveRequest(id: string, reviewNotes?: string) {
  return api.post<ApiResponse<LeaveRequest>>(`/leave/requests/${id}/reject`, { reviewNotes: reviewNotes || null }).then(unwrap)
}

export function withdrawLeaveRequest(id: string) {
  return api.post<ApiResponse<LeaveRequest>>(`/leave/requests/${id}/withdraw`).then(unwrap)
}

export async function fetchHolidays(): Promise<HolidayItem[]> {
  const first = await api.get<PageResponse<HolidayItem>>('/leave/holidays?size=100')
  const rows = [...first.data]
  const pages = Math.min(first.meta.totalPages ?? 1, 6)
  for (let page = 1; page < pages; page += 1) {
    const next = await api.get<PageResponse<HolidayItem>>(`/leave/holidays?size=100&page=${page}`)
    rows.push(...next.data)
  }
  return rows
}
