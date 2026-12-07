import { z } from 'zod'

export const leaveRequestSchema = z
  .object({
    leaveTypeId: z.string().min(1, 'Choose a leave type.'),
    startDate: z.string().min(1, 'Choose a start date.'),
    endDate: z.string().min(1, 'Choose an end date.'),
    reason: z.string().trim().max(1000, 'Keep the reason under 1000 characters.'),
  })
  .refine((value) => !value.startDate || !value.endDate || value.endDate >= value.startDate, {
    path: ['endDate'],
    message: 'End date must be on or after the start date.',
  })
  .refine((value) => !value.startDate || !value.endDate || value.startDate.slice(0, 4) === value.endDate.slice(0, 4), {
    path: ['endDate'],
    message: 'Start and end dates must be in the same calendar year.',
  })

export type LeaveRequestFormValues = z.infer<typeof leaveRequestSchema>

export const leaveReviewSchema = z.object({
  reviewNotes: z.string().trim().max(1000, 'Keep the note under 1000 characters.'),
})

export type LeaveReviewFormValues = z.infer<typeof leaveReviewSchema>
