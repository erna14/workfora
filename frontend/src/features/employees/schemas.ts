import { z } from 'zod'
import { CONTRACT_STATUSES, EMPLOYEE_STATUSES, WORK_ARRANGEMENTS } from './types'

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

function isoDate(value: string | undefined) {
  const trimmed = value?.trim() ?? ''
  return trimmed.length === 0 ? null : trimmed
}

export const contractFormSchema = z
  .object({
    employmentType: z.string().trim().min(1, 'Employment type is required').max(50),
    contractType: z.string().trim().min(1, 'Contract type is required').max(50),
    startDate: z.string().min(1, 'Start date is required'),
    endDate: z.string().optional(),
    probationEndDate: z.string().optional(),
    workArrangement: z.enum(WORK_ARRANGEMENTS),
    weeklyHours: z.string().optional(),
    terminationDate: z.string().optional(),
    terminationReason: z.string().max(500, 'Reason must be 500 characters or fewer').optional(),
    status: z.enum(CONTRACT_STATUSES),
  })
  .superRefine((value, ctx) => {
    const end = isoDate(value.endDate)
    const probation = isoDate(value.probationEndDate)
    const termination = isoDate(value.terminationDate)
    if (end && end < value.startDate) {
      ctx.addIssue({ code: 'custom', message: 'End date cannot be before the start date', path: ['endDate'] })
    }
    if (probation && probation < value.startDate) {
      ctx.addIssue({
        code: 'custom',
        message: 'Probation cannot end before the contract starts',
        path: ['probationEndDate'],
      })
    }
    if (end && probation && probation > end) {
      ctx.addIssue({
        code: 'custom',
        message: 'Probation cannot end after the contract ends',
        path: ['probationEndDate'],
      })
    }
    if (termination && termination < value.startDate) {
      ctx.addIssue({
        code: 'custom',
        message: 'Termination date cannot be before the start date',
        path: ['terminationDate'],
      })
    }
    if (end && termination && termination > end) {
      ctx.addIssue({
        code: 'custom',
        message: 'Termination date cannot be after the contract end date',
        path: ['terminationDate'],
      })
    }
    const hours = value.weeklyHours?.trim() ?? ''
    if (hours) {
      const parsed = Number(hours)
      if (!Number.isFinite(parsed) || parsed <= 0 || parsed > 168) {
        ctx.addIssue({
          code: 'custom',
          message: 'Weekly hours must be between 0 and 168',
          path: ['weeklyHours'],
        })
      }
    }
  })

export type ContractFormValues = z.infer<typeof contractFormSchema>

export const addressFormSchema = z.object({
  line1: z.string().trim().min(1, 'Address line is required').max(255),
  line2: z.string().max(255).optional(),
  city: z.string().max(100).optional(),
  region: z.string().max(100).optional(),
  postalCode: z.string().max(20).optional(),
  country: z.string().trim().min(1, 'Country is required').max(100),
  primary: z.boolean(),
})

export type AddressFormValues = z.infer<typeof addressFormSchema>

export function bankAccountFormSchema(requireAccountNumber: boolean) {
  return z
    .object({
      bankName: z.string().trim().min(1, 'Bank name is required').max(150),
      accountHolder: z.string().trim().min(1, 'Account holder is required').max(150),
      accountNumber: z.string().trim().max(34),
      currency: z.string().trim().regex(/^[A-Za-z]{3}$/, 'Use a 3-letter currency code'),
      primary: z.boolean(),
    })
    .superRefine((value, ctx) => {
      const number = value.accountNumber.replace(/\s+/g, '')
      if (requireAccountNumber && number.length < 8) {
        ctx.addIssue({
          code: 'custom',
          message: 'Account number must be at least 8 characters',
          path: ['accountNumber'],
        })
      }
      if (number.length > 0 && number.length < 8) {
        ctx.addIssue({
          code: 'custom',
          message: 'Account number must be at least 8 characters',
          path: ['accountNumber'],
        })
      }
      if (/[^A-Za-z0-9]/.test(number)) {
        ctx.addIssue({
          code: 'custom',
          message: 'Use letters and numbers only',
          path: ['accountNumber'],
        })
      }
    })
}

export type BankAccountFormValues = z.infer<ReturnType<typeof bankAccountFormSchema>>

const moneyField = z
  .string()
  .trim()
  .regex(/^\d+(\.\d{1,2})?$/, 'Enter an amount with up to 2 decimal places')
  .refine((value) => Number(value) > 0, 'Enter an amount greater than zero')

export const obligationFormSchema = z
  .object({
    obligationType: z.enum(['LOAN', 'SALARY_ADVANCE', 'OTHER_DEDUCTION']),
    name: z.string().trim().min(1, 'Name is required').max(150),
    notes: z.string().max(1000),
    originalAmount: moneyField,
    currency: z.string().trim().regex(/^[A-Za-z]{3}$/, 'Use a 3-letter currency code'),
    monthlyDeductionAmount: moneyField,
    deductionPriority: z.string().trim().regex(/^\d+$/, 'Priority must be a whole number'),
    startDate: z.string().min(1, 'Start date is required'),
    endDate: z.string(),
  })
  .superRefine((value, ctx) => {
    if (Number(value.monthlyDeductionAmount) > Number(value.originalAmount)) {
      ctx.addIssue({
        code: 'custom',
        message: 'Monthly deduction cannot exceed the original amount',
        path: ['monthlyDeductionAmount'],
      })
    }
    if (value.endDate && value.endDate < value.startDate) {
      ctx.addIssue({
        code: 'custom',
        message: 'End date must be on or after the start date',
        path: ['endDate'],
      })
    }
    if (Number(value.deductionPriority) > 9999) {
      ctx.addIssue({
        code: 'custom',
        message: 'Priority must be 9999 or less',
        path: ['deductionPriority'],
      })
    }
  })

export type ObligationFormValues = z.infer<typeof obligationFormSchema>

export const obligationPaymentSchema = z.object({
  amount: moneyField,
  paymentDate: z.string().min(1, 'Payment date is required'),
})

export type ObligationPaymentFormValues = z.infer<typeof obligationPaymentSchema>
