export type RecordTab = 'all' | 'WORKING' | 'ON_BREAK' | 'COMPLETED' | 'MISSING'

export const RECORD_TABS: Array<{ value: RecordTab; label: string }> = [
  { value: 'all', label: 'All records' },
  { value: 'WORKING', label: 'Working' },
  { value: 'ON_BREAK', label: 'On break' },
  { value: 'COMPLETED', label: 'Completed' },
  { value: 'MISSING', label: 'Missing check-out' },
]

export interface LeaveSpan {
  employeeId: string
  startDate: string
  endDate: string
}
