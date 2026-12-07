import { Button, Textarea } from '@mantine/core'
import { HandCoins, Plus } from 'lucide-react'
import { useState } from 'react'
import { AppDrawer } from '@/components/ui/AppDrawer'
import { QueryState } from '@/components/ui/QueryState'
import { formatDate } from '@/utils/format'
import {
  useCancelObligationMutation,
  useObligationPaymentsQuery,
  useObligationsQuery,
  usePauseObligationMutation,
  useRecordObligationPaymentMutation,
  useResumeObligationMutation,
  useSaveObligationMutation,
} from '../hooks'
import type { ObligationFormValues, ObligationPaymentFormValues } from '../schemas'
import type { EmployeeObligation, ObligationType } from '../types'
import { ObligationForm } from './ObligationForm'
import { formatObligationMoney, ObligationPaymentForm } from './ObligationPaymentForm'
import { ProfileEmptyPanel, ProfileSectionCard } from './ProfileSections'
import classes from '../pages/EmployeeProfilePage.module.css'

const TYPE_LABELS: Record<ObligationType, string> = {
  LOAN: 'Loan',
  SALARY_ADVANCE: 'Salary advance',
  OTHER_DEDUCTION: 'Other deduction',
}

const STATUS_LABELS = {
  ACTIVE: 'Active',
  PAUSED: 'Paused',
  PAID: 'Paid',
  CANCELLED: 'Cancelled',
} as const

export function ObligationsSection({ employeeId, canWrite }: { employeeId: string; canWrite: boolean }) {
  const query = useObligationsQuery(employeeId, true)
  const save = useSaveObligationMutation(employeeId)
  const pause = usePauseObligationMutation(employeeId)
  const resume = useResumeObligationMutation(employeeId)
  const cancel = useCancelObligationMutation(employeeId)
  const recordPayment = useRecordObligationPaymentMutation(employeeId)
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<EmployeeObligation | null>(null)
  const [paying, setPaying] = useState<EmployeeObligation | null>(null)
  const [cancelling, setCancelling] = useState<EmployeeObligation | null>(null)
  const [cancelReason, setCancelReason] = useState('')
  const [details, setDetails] = useState<EmployeeObligation | null>(null)
  const payments = useObligationPaymentsQuery(employeeId, details?.id ?? null)

  const obligations = query.data ?? []
  const active = obligations.filter((item) => item.status === 'ACTIVE')
  const paused = obligations.filter((item) => item.status === 'PAUSED')
  const history = obligations.filter((item) => item.status === 'PAID' || item.status === 'CANCELLED')

  const openForm = (obligation: EmployeeObligation | null) => {
    setEditing(obligation)
    setFormOpen(true)
  }

  const submitObligation = async (values: ObligationFormValues) => {
    const payload = {
      obligationType: values.obligationType,
      name: values.name,
      notes: values.notes || null,
      originalAmount: Number(values.originalAmount),
      currency: values.currency.toUpperCase(),
      monthlyDeductionAmount: Number(values.monthlyDeductionAmount),
      deductionPriority: Number(values.deductionPriority),
      startDate: values.startDate,
      endDate: values.endDate || null,
    }
    await save.mutateAsync(editing ? { obligationId: editing.id, payload } : { payload })
    setFormOpen(false)
  }

  const submitPayment = async (values: ObligationPaymentFormValues) => {
    if (!paying) return
    await recordPayment.mutateAsync({
      obligationId: paying.id,
      amount: Number(values.amount),
      paymentDate: values.paymentDate,
    })
    setPaying(null)
    if (details?.id === paying.id) {
      await payments.refetch()
    }
  }

  return (
    <div className={classes.stack}>
      <QueryState
        isLoading={query.isLoading}
        isError={query.isError}
        error={query.error}
        onRetry={() => void query.refetch()}
      >
        <ProfileSectionCard title="Active obligations" canWrite={canWrite} onEdit={() => openForm(null)}>
          <p className={classes.listNotes}>
            Payments recorded here reduce the remaining balance. Payroll does not deduct these yet.
          </p>
          {active.length === 0 ? (
            <ProfileEmptyPanel
              title="No active obligations"
              description="Add a loan, salary advance, or other deduction."
              icon={<HandCoins size={18} />}
            />
          ) : (
            <ul className={classes.list}>
              {active.map((obligation) => (
                <ObligationRow
                  key={obligation.id}
                  obligation={obligation}
                  canWrite={canWrite}
                  onEdit={() => openForm(obligation)}
                  onDetails={() => setDetails(obligation)}
                  onPay={() => setPaying(obligation)}
                  onPause={() => void pause.mutateAsync(obligation.id)}
                  onCancel={() => {
                    setCancelReason('')
                    setCancelling(obligation)
                  }}
                />
              ))}
            </ul>
          )}
          {canWrite ? (
            <Button
              className={classes.sectionAction}
              variant="light"
              size="compact-sm"
              leftSection={<Plus size={14} />}
              onClick={() => openForm(null)}
            >
              Add obligation
            </Button>
          ) : null}
        </ProfileSectionCard>

        {paused.length > 0 ? (
          <section className={classes.card}>
            <div className={classes.cardHead}>
              <h2 className={classes.cardTitle}>Paused obligations</h2>
            </div>
            <ul className={classes.list}>
              {paused.map((obligation) => (
                <ObligationRow
                  key={obligation.id}
                  obligation={obligation}
                  canWrite={canWrite}
                  onEdit={() => openForm(obligation)}
                  onDetails={() => setDetails(obligation)}
                  onResume={() => void resume.mutateAsync(obligation.id)}
                  onCancel={() => {
                    setCancelReason('')
                    setCancelling(obligation)
                  }}
                />
              ))}
            </ul>
          </section>
        ) : null}

        {history.length > 0 ? (
          <section className={classes.card}>
            <div className={classes.cardHead}>
              <h2 className={classes.cardTitle}>History</h2>
            </div>
            <ul className={classes.list}>
              {history.map((obligation) => (
                <li key={obligation.id} className={classes.listItem}>
                  <div className={classes.historyRow}>
                    <div>
                      <p className={classes.listTitle}>
                        {obligation.name}
                        <span className={classes.status}> {STATUS_LABELS[obligation.status]}</span>
                      </p>
                      <p className={classes.listMeta}>{obligationSummary(obligation)}</p>
                      {obligation.cancellationReason ? (
                        <p className={classes.listNotes}>{obligation.cancellationReason}</p>
                      ) : null}
                    </div>
                    <Button variant="subtle" size="compact-sm" onClick={() => setDetails(obligation)}>
                      History
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        ) : null}
      </QueryState>

      <AppDrawer
        opened={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? 'Edit obligation' : 'Add obligation'}
        size={640}
      >
        {formOpen ? (
          <ObligationForm
            obligation={editing ?? undefined}
            submitLabel={editing ? 'Save changes' : 'Add obligation'}
            onSubmit={submitObligation}
            onCancel={() => setFormOpen(false)}
          />
        ) : null}
      </AppDrawer>

      <AppDrawer opened={paying != null} onClose={() => setPaying(null)} title="Record payment" size={480}>
        {paying ? (
          <ObligationPaymentForm
            currency={paying.currency}
            remainingBalance={paying.remainingBalance}
            onSubmit={submitPayment}
            onCancel={() => setPaying(null)}
          />
        ) : null}
      </AppDrawer>

      <AppDrawer opened={cancelling != null} onClose={() => setCancelling(null)} title="Cancel obligation" size={480}>
        {cancelling ? (
          <div className={classes.stack}>
            <p className={classes.listNotes}>
              Cancelling stops future changes to this balance. The remaining{' '}
              {formatObligationMoney(cancelling.remainingBalance, cancelling.currency)} stays on the record.
            </p>
            <Textarea
              label="Reason"
              value={cancelReason}
              onChange={(event) => setCancelReason(event.currentTarget.value)}
            />
            <Button
              color="red"
              loading={cancel.isPending}
              onClick={() =>
                void cancel.mutateAsync({ obligationId: cancelling.id, reason: cancelReason }).then(() => {
                  setCancelling(null)
                })
              }
            >
              Cancel obligation
            </Button>
          </div>
        ) : null}
      </AppDrawer>

      <AppDrawer
        opened={details != null}
        onClose={() => setDetails(null)}
        title={details?.name ?? 'Obligation'}
        size={640}
      >
        {details ? (
          <div className={classes.stack}>
            <p className={classes.listMeta}>{obligationSummary(details)}</p>
            <p className={classes.listTitle}>
              Remaining {formatObligationMoney(payments.data?.remainingBalance ?? details.remainingBalance, details.currency)}
            </p>
            <QueryState
              isLoading={payments.isLoading}
              isError={payments.isError}
              error={payments.error}
              onRetry={() => void payments.refetch()}
            >
              {(payments.data?.payments.length ?? 0) === 0 ? (
                <p className={classes.listNotes}>No payments recorded.</p>
              ) : (
                <ul className={classes.list}>
                  {payments.data?.payments.map((payment) => (
                    <li key={payment.id} className={classes.listItem}>
                      <p className={classes.listTitle}>
                        {formatObligationMoney(payment.amount, payment.currency)}
                      </p>
                      <p className={classes.listMeta}>
                        {formatDate(payment.paymentDate)} · {payment.source === 'MANUAL' ? 'Manual' : 'Payroll'}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </QueryState>
          </div>
        ) : null}
      </AppDrawer>
    </div>
  )
}

function obligationSummary(obligation: EmployeeObligation) {
  const end = obligation.endDate ? formatDate(obligation.endDate) : 'open'
  return `${TYPE_LABELS[obligation.obligationType]} · Original ${formatObligationMoney(obligation.originalAmount, obligation.currency)} · Monthly ${formatObligationMoney(obligation.monthlyDeductionAmount, obligation.currency)} · ${formatDate(obligation.startDate)} – ${end}`
}

function ObligationRow({
  obligation,
  canWrite,
  onEdit,
  onDetails,
  onPay,
  onPause,
  onResume,
  onCancel,
}: {
  obligation: EmployeeObligation
  canWrite: boolean
  onEdit: () => void
  onDetails: () => void
  onPay?: () => void
  onPause?: () => void
  onResume?: () => void
  onCancel: () => void
}) {
  return (
    <li className={classes.listItem}>
      <div className={classes.historyRow}>
        <div>
          <p className={classes.listTitle}>
            {obligation.name}
            <span className={classes.status}> {STATUS_LABELS[obligation.status]}</span>
          </p>
          <p className={classes.listMeta}>{obligationSummary(obligation)}</p>
          <p className={classes.listNotes}>
            Remaining {formatObligationMoney(obligation.remainingBalance, obligation.currency)}
          </p>
        </div>
        <div className={classes.accountActions}>
          <Button variant="subtle" size="compact-sm" onClick={onDetails}>
            History
          </Button>
          {canWrite ? (
            <>
              <Button variant="subtle" size="compact-sm" onClick={onEdit}>
                Edit
              </Button>
              {onPay ? (
                <Button variant="subtle" size="compact-sm" onClick={onPay}>
                  Record payment
                </Button>
              ) : null}
              {onPause ? (
                <Button variant="subtle" size="compact-sm" onClick={onPause}>
                  Pause
                </Button>
              ) : null}
              {onResume ? (
                <Button variant="subtle" size="compact-sm" onClick={onResume}>
                  Resume
                </Button>
              ) : null}
              <Button variant="subtle" color="red" size="compact-sm" onClick={onCancel}>
                Cancel
              </Button>
            </>
          ) : null}
        </div>
      </div>
    </li>
  )
}
