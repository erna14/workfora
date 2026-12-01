import type { Department, Organization, OrgUnitStatus, Position } from '../../types/organization'

export function organizationQueryKey(organizationId: string | null) {
  return ['organization', 'current', organizationId] as const
}

export const INDUSTRY_OPTIONS = [
  'Technology',
  'Healthcare',
  'Finance',
  'Manufacturing',
  'Retail',
  'Education',
  'Professional Services',
  'Other',
].map((value) => ({ value, label: value }))

export const COMPANY_SIZE_OPTIONS = ['1-10', '11-50', '51-200', '201-500', '501-1000', '1000+'].map(
  (value) => ({ value, label: value }),
)

export const COUNTRY_OPTIONS = [
  { value: 'US', label: 'United States' },
  { value: 'GB', label: 'United Kingdom' },
  { value: 'DE', label: 'Germany' },
  { value: 'CA', label: 'Canada' },
  { value: 'AU', label: 'Australia' },
  { value: 'BA', label: 'Bosnia and Herzegovina' },
  { value: 'IN', label: 'India' },
  { value: 'Other', label: 'Other' },
]

export const TIMEZONE_OPTIONS = [
  'UTC',
  'America/New_York',
  'America/Chicago',
  'America/Los_Angeles',
  'Europe/London',
  'Europe/Berlin',
  'Europe/Sarajevo',
  'Asia/Kolkata',
  'Australia/Sydney',
].map((value) => ({ value, label: value }))

export const WEEKDAY_OPTIONS = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'].map((value) => ({
  value,
  label: value,
}))

export const CURRENCY_OPTIONS = ['USD', 'EUR', 'GBP', 'BAM', 'CAD', 'AUD', 'INR'].map((value) => ({
  value,
  label: value,
}))

export function formatWorkingDays(days: string[] | null | undefined): string {
  if (!days?.length) return '—'
  return days.join(', ')
}

export function formatWorkHours(org: Pick<Organization, 'workStartTime' | 'workEndTime'>): string {
  const start = org.workStartTime?.slice(0, 5) || '—'
  const end = org.workEndTime?.slice(0, 5) || '—'
  return `${start} – ${end}`
}

export interface DepartmentListFilters {
  page: number
  size: number
  search?: string
  status?: OrgUnitStatus
  sort?: string
}

export interface PositionListFilters {
  page: number
  size: number
  search?: string
  status?: OrgUnitStatus
  departmentId?: string
  sort?: string
}

export interface SelectOption {
  value: string
  label: string
}

export const orgUnitStatusOptions: Array<{ value: OrgUnitStatus; label: string }> = [
  { value: 'ACTIVE', label: 'Active' },
  { value: 'INACTIVE', label: 'Inactive' },
]

export function parseOrgUnitStatus(value: string | null): OrgUnitStatus | null {
  if (value === 'ACTIVE' || value === 'INACTIVE') return value
  return null
}

export const departmentSortOptions: SelectOption[] = [
  { value: 'name,asc', label: 'Name (A–Z)' },
  { value: 'name,desc', label: 'Name (Z–A)' },
  { value: 'code,asc', label: 'Code (A–Z)' },
  { value: 'code,desc', label: 'Code (Z–A)' },
  { value: 'status,asc', label: 'Status (active first)' },
  { value: 'status,desc', label: 'Status (inactive first)' },
  { value: 'updatedAt,desc', label: 'Recently updated' },
  { value: 'updatedAt,asc', label: 'Least recently updated' },
]

export const positionSortOptions: SelectOption[] = [
  { value: 'title,asc', label: 'Title (A–Z)' },
  { value: 'title,desc', label: 'Title (Z–A)' },
  { value: 'level,asc', label: 'Level (A–Z)' },
  { value: 'level,desc', label: 'Level (Z–A)' },
  { value: 'status,asc', label: 'Status (active first)' },
  { value: 'status,desc', label: 'Status (inactive first)' },
  { value: 'updatedAt,desc', label: 'Recently updated' },
  { value: 'updatedAt,asc', label: 'Least recently updated' },
]

export function departmentQueryKey(
  organizationId: string | null,
  filters: DepartmentListFilters,
) {
  return ['departments', organizationId, filters] as const
}

export function positionQueryKey(organizationId: string | null, filters: PositionListFilters) {
  return ['positions', organizationId, filters] as const
}

export function activeDepartmentOptions(
  departments: Department[],
  organizationId: string | null,
): SelectOption[] {
  if (!organizationId) return []
  return departments
    .filter((department) => department.organizationId === organizationId && department.status === 'ACTIVE')
    .map((department) => ({
      value: department.id,
      label: `${department.name} (${department.code})`,
    }))
}

export function activePositionOptions(
  positions: Position[],
  organizationId: string | null,
  departmentId: string | null,
): SelectOption[] {
  if (!organizationId || !departmentId) return []
  return positions
    .filter(
      (position) =>
        position.organizationId === organizationId &&
        position.departmentId === departmentId &&
        position.status === 'ACTIVE',
    )
    .map((position) => ({
      value: position.id,
      label: position.level ? `${position.title} · ${position.level}` : position.title,
    }))
}

/** Keep the current selection while options are still loading. Clear it when it is not in the active list. */
export function resolveDepartmentSelection(
  current: string,
  options: SelectOption[] | null,
): string {
  if (!current || options === null) return current
  return options.some((option) => option.value === current) ? current : ''
}

export interface DepartmentBulkPatch {
  status?: OrgUnitStatus
  managerEmployeeId?: string | null
}

export interface PositionBulkPatch {
  status?: OrgUnitStatus
  departmentId?: string
  level?: string | null
}

export function departmentBulkPatch(values: { status: string; manager: string }): DepartmentBulkPatch | null {
  const patch: DepartmentBulkPatch = {}
  if (values.status === 'ACTIVE' || values.status === 'INACTIVE') patch.status = values.status
  if (values.manager === '__clear__') patch.managerEmployeeId = null
  else if (values.manager && values.manager !== '__keep__') patch.managerEmployeeId = values.manager
  return patch.status === undefined && patch.managerEmployeeId === undefined ? null : patch
}

export function positionBulkPatch(values: {
  status: string
  departmentId: string
  levelMode: string
  level: string
}): PositionBulkPatch | null {
  const patch: PositionBulkPatch = {}
  if (values.status === 'ACTIVE' || values.status === 'INACTIVE') patch.status = values.status
  if (values.departmentId && values.departmentId !== '__keep__') patch.departmentId = values.departmentId
  if (values.levelMode === 'clear') patch.level = null
  if (values.levelMode === 'set') patch.level = values.level.trim()
  return patch.status === undefined && patch.departmentId === undefined && patch.level === undefined ? null : patch
}

export function departmentWriteFromBulk(department: Department, patch: DepartmentBulkPatch) {
  return {
    code: department.code,
    name: department.name,
    description: department.description,
    parentId: department.parentId,
    managerEmployeeId:
      patch.managerEmployeeId === undefined ? department.managerEmployeeId : patch.managerEmployeeId,
    status: patch.status ?? department.status,
  }
}

export function positionWriteFromBulk(position: Position, patch: PositionBulkPatch) {
  return {
    departmentId: patch.departmentId ?? position.departmentId,
    title: position.title,
    level: patch.level === undefined ? position.level : patch.level,
    description: position.description,
    status: patch.status ?? position.status,
  }
}

export interface BulkSettlement {
  succeededIds: string[]
  failures: string[]
}

export function bulkOutcomeNotice(
  action: 'deleted' | 'updated',
  singular: string,
  plural: string,
  result: BulkSettlement,
): { color: 'green' | 'red' | 'yellow'; message: string } {
  const succeeded = result.succeededIds.length
  const failed = result.failures.length
  if (failed === 0) {
    return {
      color: 'green',
      message: succeeded === 1 ? `${singular} ${action}` : `${succeeded} ${plural} ${action}`,
    }
  }
  if (succeeded === 0) {
    return {
      color: 'red',
      message: result.failures[0] ?? (action === 'deleted' ? 'Delete failed' : 'Update failed'),
    }
  }
  const verb = action === 'deleted' ? 'Deleted' : 'Updated'
  return {
    color: 'yellow',
    message: `${verb} ${succeeded}. ${failed} could not be ${action}.`,
  }
}

export async function settleBulk(
  jobs: Array<{ id: string; label: string; run: () => Promise<void> }>,
  message: (error: unknown) => string,
): Promise<BulkSettlement> {
  const succeededIds: string[] = []
  const failures: string[] = []
  for (const job of jobs) {
    try {
      await job.run()
      succeededIds.push(job.id)
    } catch (error) {
      failures.push(`${job.label}: ${message(error)}`)
    }
  }
  return { succeededIds, failures }
}

export function deleteConfirmation(kind: 'department' | 'position', name: string) {
  if (kind === 'department') {
    return {
      title: `Delete ${name}?`,
      body: 'This permanently removes the department. If employees, positions, teams, or job openings still use it, deletion is blocked and you should deactivate it instead.',
    }
  }
  return {
    title: `Delete ${name}?`,
    body: 'This permanently removes the position. If employees are still assigned to it, deletion is blocked and you should deactivate it instead.',
  }
}

export function bulkDeleteConfirmation(kind: 'department' | 'position', names: string[]) {
  if (names.length <= 1) return deleteConfirmation(kind, names[0] ?? kind)
  const noun = kind === 'department' ? 'departments' : 'positions'
  const preview = names.slice(0, 6).join(', ')
  const rest = names.length > 6 ? `, and ${names.length - 6} more` : ''
  return {
    title: `Delete ${names.length} ${noun}?`,
    body: `This permanently removes ${preview}${rest}. Records that employees or other organization data still use stay in place. Deactivate those instead.`,
  }
}
