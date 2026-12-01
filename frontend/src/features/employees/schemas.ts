import { z } from 'zod'
import { EMPLOYEE_STATUSES } from '../../types/employee'

export const employeeFormSchema = z.object({
  employeeNumber: z.string().min(1, 'Employee number is required'),
  firstName: z.string().min(1, 'First name is required'),
  lastName: z.string().min(1, 'Last name is required'),
  workEmail: z.email('Enter a valid work email'),
  personalEmail: z.union([z.literal(''), z.email('Enter a valid email')]).optional(),
  phone: z.string().optional(),
  status: z.enum(EMPLOYEE_STATUSES),
  hireDate: z.string().optional(),
  dateOfBirth: z.string().optional(),
  departmentId: z.string().optional(),
  positionId: z.string().optional(),
  teamId: z.string().optional(),
  managerId: z.string().optional(),
  locationId: z.string().optional(),
  jobTitle: z.string().optional(),
})

export type EmployeeFormValues = z.infer<typeof employeeFormSchema>

const keepOrId = z.string()

export const employeeBulkSchema = z
  .object({
    departmentId: keepOrId,
    positionId: keepOrId,
    teamId: keepOrId,
    managerId: keepOrId,
    locationId: keepOrId,
    jobTitleMode: z.enum(['__keep__', 'set', 'clear']),
    jobTitle: z.string().trim().max(150, 'Job title must be 150 characters or fewer'),
  })
  .refine(
    (value) =>
      (value.departmentId !== '' && value.departmentId !== '__keep__') ||
      (value.positionId !== '' && value.positionId !== '__keep__') ||
      (value.teamId !== '' && value.teamId !== '__keep__') ||
      (value.managerId !== '' && value.managerId !== '__keep__') ||
      (value.locationId !== '' && value.locationId !== '__keep__') ||
      value.jobTitleMode !== '__keep__',
    { message: 'Choose at least one change', path: ['departmentId'] },
  )
  .refine((value) => value.jobTitleMode !== 'set' || value.jobTitle.length > 0, {
    message: 'Enter a job title',
    path: ['jobTitle'],
  })

export type EmployeeBulkValues = z.infer<typeof employeeBulkSchema>
