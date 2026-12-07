import { describe, expect, it } from 'vitest'
import { obligationFormSchema, obligationPaymentSchema } from './schemas'

const validObligation = {
  obligationType: 'LOAN' as const,
  name: 'Car loan',
  notes: '',
  originalAmount: '1000.00',
  currency: 'EUR',
  monthlyDeductionAmount: '100',
  deductionPriority: '1',
  startDate: '2026-01-01',
  endDate: '2026-12-01',
}

describe('obligation forms', () => {
  it('accepts a loan whose monthly deduction is within the original amount', () => {
    expect(obligationFormSchema.safeParse(validObligation).success).toBe(true)
  })

  it('rejects a monthly deduction above the original amount and an end date before the start', () => {
    const monthly = obligationFormSchema.safeParse({ ...validObligation, monthlyDeductionAmount: '1500' })
    expect(monthly.success).toBe(false)

    const dates = obligationFormSchema.safeParse({ ...validObligation, endDate: '2025-01-01' })
    expect(dates.success).toBe(false)
  })

  it('rejects a payment amount that is empty or not positive', () => {
    expect(obligationPaymentSchema.safeParse({ amount: '0', paymentDate: '2026-03-01' }).success).toBe(false)
    expect(obligationPaymentSchema.safeParse({ amount: '25.50', paymentDate: '2026-03-01' }).success).toBe(true)
  })
})