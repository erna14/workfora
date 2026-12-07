import { describe, expect, it } from 'vitest'
import { leaveRequestSchema, leaveReviewSchema } from './schemas'

const valid = {
  leaveTypeId: 'annual',
  startDate: '2026-06-02',
  endDate: '2026-06-04',
  reason: 'Family trip',
}

describe('leave request form', () => {
  it('accepts a same-year range with an optional reason', () => {
    expect(leaveRequestSchema.safeParse(valid).success).toBe(true)
    expect(leaveRequestSchema.safeParse({ ...valid, reason: '' }).success).toBe(true)
  })

  it('rejects an end date before the start and a range that crosses a year', () => {
    expect(leaveRequestSchema.safeParse({ ...valid, endDate: '2026-06-01' }).success).toBe(false)
    expect(leaveRequestSchema.safeParse({ ...valid, endDate: '2027-01-02' }).success).toBe(false)
  })

  it('requires a leave type and both dates', () => {
    expect(leaveRequestSchema.safeParse({ ...valid, leaveTypeId: '' }).success).toBe(false)
    expect(leaveRequestSchema.safeParse({ ...valid, startDate: '' }).success).toBe(false)
  })

  it('limits review notes to 1000 characters', () => {
    expect(leaveReviewSchema.safeParse({ reviewNotes: 'Approved' }).success).toBe(true)
    expect(leaveReviewSchema.safeParse({ reviewNotes: 'n'.repeat(1001) }).success).toBe(false)
  })
})
