export type LeaveStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'WITHDRAWN'

export interface LeaveType {
  id: string
  code: string
  name: string
  paid: boolean
  maxDaysPerYear: number | null
  description: string | null
}

export interface LeaveRequest {
  id: string
  employeeId: string
  employeeName: string | null
  departmentId: string | null
  departmentName: string | null
  leaveTypeId: string
  leaveTypeCode: string | null
  leaveTypeName: string | null
  startDate: string
  endDate: string
  days: number
  status: LeaveStatus
  reason: string | null
  reviewedBy: string | null
  reviewedAt: string | null
  reviewNotes: string | null
}

export interface LeaveBalance {
  id: string
  employeeId: string
  employeeName: string | null
  departmentId: string | null
  departmentName: string | null
  leaveTypeId: string
  leaveTypeCode: string | null
  leaveTypeName: string | null
  unlimited: boolean
  year: number
  entitled: number
  used: number
  pending: number
  available: number | null
}

export interface LeaveSummary {
  onLeaveNow: number
  pendingRequests: number
  approvedInPeriod: number
  periodStart: string
  periodEnd: string
  utilizationYear: number
  utilizationPercent: number | null
  upcomingApproved: LeaveRequest[]
}

export interface HolidayItem {
  id: string
  name: string
  holidayDate: string
  description?: string | null
}

export interface LeaveRequestFilters {
  page: number
  size: number
  search?: string
  status?: LeaveStatus | ''
  departmentId?: string
  leaveTypeId?: string
  from?: string
  to?: string
}

export interface LeaveBalanceFilters {
  page: number
  size: number
  year: number
  search?: string
  departmentId?: string
}
