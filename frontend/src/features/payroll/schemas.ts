import { z } from 'zod'

export const salaryStructureSchema = z.object({
  name: z.string().trim().min(1, 'Name is required').max(150, 'Name must be 150 characters or fewer'),
  currency: z.string().trim().regex(/^[A-Z]{3}$/, 'Use a 3-letter currency code'),
  description: z.string().trim().max(500, 'Description must be 500 characters or fewer'),
})

export type SalaryStructureFormValues = z.infer<typeof salaryStructureSchema>

export const salaryComponentSchema = z
  .object({
    name: z.string().trim().min(1, 'Name is required').max(100, 'Name must be 100 characters or fewer'),
    componentType: z.enum(['EARNING', 'DEDUCTION']),
    method: z.enum(['FIXED', 'PERCENTAGE']),
    amount: z.number().nullable(),
    percentage: z.number().nullable(),
    sortOrder: z.number().int('Use a whole number').min(0, 'Sort order cannot be negative').max(9999),
  })
  .superRefine((value, ctx) => {
    if (value.method === 'FIXED') {
      if (value.amount == null || Number.isNaN(value.amount)) {
        ctx.addIssue({ code: 'custom', message: 'Enter an amount', path: ['amount'] })
      } else if (value.amount < 0) {
        ctx.addIssue({ code: 'custom', message: 'Amount cannot be negative', path: ['amount'] })
      } else if (value.amount > 9_999_999_999.99) {
        ctx.addIssue({ code: 'custom', message: 'Amount is too large', path: ['amount'] })
      }
    }
    if (value.method === 'PERCENTAGE') {
      if (value.percentage == null || Number.isNaN(value.percentage)) {
        ctx.addIssue({ code: 'custom', message: 'Enter a percentage', path: ['percentage'] })
      } else if (value.percentage < 0 || value.percentage > 100) {
        ctx.addIssue({ code: 'custom', message: 'Percentage must be between 0 and 100', path: ['percentage'] })
      }
    }
  })

export type SalaryComponentFormValues = z.infer<typeof salaryComponentSchema>

export const employeeSalarySchema = z.object({
  employeeId: z.string().min(1, 'Select an employee'),
  structureId: z.string().min(1, 'Select a salary structure'),
  basicSalary: z.number().min(0, 'Basic salary cannot be negative').max(9_999_999_999.99, 'Amount is too large'),
  effectiveFrom: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Choose the date this salary starts'),
})

export type EmployeeSalaryFormValues = z.infer<typeof employeeSalarySchema>

export const payrollPeriodSchema = z
  .object({
    name: z.string().trim().min(1, 'Name is required').max(100, 'Name must be 100 characters or fewer'),
    startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Choose a start date'),
    endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Choose an end date'),
  })
  .refine((value) => value.startDate <= value.endDate, {
    message: 'End date must be on or after the start date',
    path: ['endDate'],
  })

export type PayrollPeriodFormValues = z.infer<typeof payrollPeriodSchema>
