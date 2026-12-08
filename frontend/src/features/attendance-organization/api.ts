import { fetchAdminAttendance } from '@/features/attendance/api'
import type { AttendanceRecord } from '@/features/attendance/types'
import { api } from '@/services/apiClient'
import type { PageResponse } from '@/types/api'
import type { LeaveSpan } from './types'

export async function fetchAttendanceRange(from: string, to: string): Promise<AttendanceRecord[]> {
  const rows: AttendanceRecord[] = []
  let page = 0
  let totalPages = 1
  while (page < totalPages && page < 8) {
    const result = await fetchAdminAttendance({ page, size: 200, from, to, sort: 'workDate,desc' })
    rows.push(...result.data)
    totalPages = result.meta.totalPages ?? 1
    page += 1
  }
  return rows
}

export async function fetchApprovedLeaveSpans(): Promise<LeaveSpan[]> {
  const response = await api.get<PageResponse<LeaveSpan>>('/leave/requests?size=200&status=APPROVED')
  return response.data
}
