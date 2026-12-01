import type { EmployeeUpdateRequest } from '../../types/employee'
import type { EmployeeBulkValues } from './schemas'

export interface BulkSettlement {
  succeededIds: string[]
  failures: string[]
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

export function bulkOutcomeNotice(
  action: 'updated' | 'deactivated',
  result: BulkSettlement,
): { color: 'green' | 'red' | 'yellow'; message: string } {
  const succeeded = result.succeededIds.length
  const failed = result.failures.length
  const singular = 'Employee'
  const plural = 'employees'
  if (failed === 0) {
    return {
      color: 'green',
      message: succeeded === 1 ? `${singular} ${action}` : `${succeeded} ${plural} ${action}`,
    }
  }
  if (succeeded === 0) {
    return {
      color: 'red',
      message: result.failures[0] ?? (action === 'deactivated' ? 'Deactivate failed' : 'Update failed'),
    }
  }
  const verb = action === 'deactivated' ? 'Deactivated' : 'Updated'
  return {
    color: 'yellow',
    message: `${verb} ${succeeded}. ${failed} could not be ${action}.`,
  }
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
