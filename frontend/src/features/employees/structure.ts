import { bulkOutcomeNotice as sharedBulkOutcomeNotice, settleBulk, type BulkSettlement } from '@/components/list'
import type { EmployeeUpdateRequest } from './types'
import type { EmployeeBulkValues } from './schemas'

export type { BulkSettlement }
export { settleBulk }

export function bulkOutcomeNotice(
  action: 'updated' | 'deactivated',
  result: BulkSettlement,
): { color: 'green' | 'red' | 'yellow'; message: string } {
  return sharedBulkOutcomeNotice({
    action,
    pastVerb: action === 'deactivated' ? 'Deactivated' : 'Updated',
    singular: 'Employee',
    plural: 'employees',
    result,
    failFallback: action === 'deactivated' ? 'Deactivate failed' : 'Update failed',
  })
}

export function deactivateConfirmation(names: string[]) {
  if (names.length <= 1) {
    const name = names[0] ?? 'employee'
    return {
      title: `Deactivate ${name}?`,
      body: 'They will no longer appear as an active employee. You can reactivate them later from the directory or profile.',
    }
  }
  const preview = names.slice(0, 6).join(', ')
  const rest = names.length > 6 ? `, and ${names.length - 6} more` : ''
  return {
    title: `Deactivate ${names.length} employees?`,
    body: `This deactivates ${preview}${rest}. They can be reactivated later.`,
  }
}

function optionalId(value: string): string | undefined {
  if (!value || value === '__keep__') return undefined
  return value
}

export function employeeBulkPatch(values: EmployeeBulkValues): EmployeeUpdateRequest | null {
  const patch: EmployeeUpdateRequest = {}
  const departmentId = optionalId(values.departmentId)
  const positionId = optionalId(values.positionId)
  const teamId = optionalId(values.teamId)
  const managerId = optionalId(values.managerId)
  const locationId = optionalId(values.locationId)
  if (departmentId !== undefined) patch.departmentId = departmentId
  if (positionId !== undefined) patch.positionId = positionId
  if (teamId !== undefined) patch.teamId = teamId
  if (managerId !== undefined) patch.managerId = managerId
  if (locationId !== undefined) patch.locationId = locationId
  if (values.jobTitleMode === 'set') patch.jobTitle = values.jobTitle.trim()
  if (values.jobTitleMode === 'clear') patch.jobTitle = ''
  return Object.keys(patch).length > 0 ? patch : null
}

export function employeeLabel(employee: { firstName: string; lastName: string; employeeNumber: string }): string {
  return `${employee.firstName} ${employee.lastName} (${employee.employeeNumber})`
}
