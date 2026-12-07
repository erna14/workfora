import { Button, Tabs } from '@mantine/core'
import { notifications } from '@mantine/notifications'
import { Plus } from 'lucide-react'
import { useState } from 'react'
import { useSearchParams } from 'react-router'
import { PageHeader } from '@/components/ui/PageHeader'
import { errorMessage } from '@/utils/format'
import { LeaveBalances } from '../components/LeaveBalances'
import { LeaveHolidays } from '../components/LeaveHolidays'
import { LeaveOverview } from '../components/LeaveOverview'
import { LeaveRequestDrawer } from '../components/LeaveRequestDrawer'
import { LeaveRequests } from '../components/LeaveRequests'
import { LeaveTypesPanel } from '../components/LeaveTypesPanel'
import { RequestLeaveDrawer } from '../components/RequestLeaveDrawer'
import { ReviewLeaveDialog } from '../components/ReviewLeaveDialog'
import {
  useApproveLeaveRequestMutation,
  useCreateLeaveRequestMutation,
  useLeaveAccess,
  useLeaveTypesQuery,
  useRejectLeaveRequestMutation,
  useWithdrawLeaveRequestMutation,
} from '../hooks'
import type { LeaveRequestFormValues } from '../schemas'
import type { LeaveRequest } from '../types'
import classes from './LeavePage.module.css'

const TABS = [
  { value: 'overview', label: 'Overview' },
  { value: 'requests', label: 'Requests' },
  { value: 'balances', label: 'Balances' },
  { value: 'types', label: 'Leave types' },
  { value: 'holidays', label: 'Holidays' },
] as const

type TabValue = (typeof TABS)[number]['value']

function isTab(value: string | null): value is TabValue {
  return TABS.some((tab) => tab.value === value)
}

export default function LeavePage() {
  const [params, setParams] = useSearchParams()
  const requested = params.get('tab')
  const tab: TabValue = isTab(requested) ? requested : 'overview'
  const access = useLeaveAccess()
  const types = useLeaveTypesQuery()
  const [creating, setCreating] = useState(false)
  const [selected, setSelected] = useState<LeaveRequest | null>(null)
  const [decision, setDecision] = useState<'approve' | 'reject' | null>(null)
  const createRequest = useCreateLeaveRequestMutation()
  const approve = useApproveLeaveRequestMutation()
  const reject = useRejectLeaveRequestMutation()
  const withdraw = useWithdrawLeaveRequestMutation()

  async function submitRequest(values: LeaveRequestFormValues) {
    try {
      await createRequest.mutateAsync({
        leaveTypeId: values.leaveTypeId,
        startDate: values.startDate,
        endDate: values.endDate,
        reason: values.reason.trim() || undefined,
      })
      setCreating(false)
      notifications.show({ color: 'teal', message: 'Leave request submitted' })
    } catch (error) {
      notifications.show({ color: 'red', message: errorMessage(error, 'Could not submit the request') })
      throw error
    }
  }

  async function confirmReview(reviewNotes: string) {
    if (!selected || !decision) return
    const mutation = decision === 'approve' ? approve : reject
    try {
      const updated = await mutation.mutateAsync({ id: selected.id, reviewNotes })
      setSelected(updated)
      setDecision(null)
      notifications.show({
        color: decision === 'approve' ? 'teal' : 'yellow',
        message: decision === 'approve' ? 'Leave request approved' : 'Leave request rejected',
      })
    } catch (error) {
      notifications.show({ color: 'red', message: errorMessage(error, 'Could not review the request') })
    }
  }

  return (
    <>
      <PageHeader
        title="Leave"
        description="Requests, balances, and the organization leave catalog."
        actions={
          access.canWrite ? (
            <Button leftSection={<Plus size={16} />} onClick={() => setCreating(true)}>
              Request leave
            </Button>
          ) : null
        }
      />
      <Tabs
        value={tab}
        onChange={(value) => {
          if (isTab(value)) setParams(value === 'overview' ? {} : { tab: value })
        }}
        className={classes.tabs}
        aria-label="Leave sections"
      >
        <Tabs.List>
          {TABS.map((item) => (
            <Tabs.Tab key={item.value} value={item.value}>
              {item.label}
            </Tabs.Tab>
          ))}
        </Tabs.List>
      </Tabs>
      <div className={classes.layout}>
        {tab === 'overview' ? <LeaveOverview canApprove={access.canApprove} onOpen={setSelected} /> : null}
        {tab === 'requests' ? <LeaveRequests onOpen={setSelected} /> : null}
        {tab === 'balances' ? <LeaveBalances /> : null}
        {tab === 'types' ? <LeaveTypesPanel /> : null}
        {tab === 'holidays' ? <LeaveHolidays /> : null}
      </div>
      <RequestLeaveDrawer
        key={creating ? 'request-open' : 'request-closed'}
        opened={creating}
        types={types.data ?? []}
        pending={createRequest.isPending}
        onClose={() => setCreating(false)}
        onSubmit={submitRequest}
      />
      <LeaveRequestDrawer
        request={selected}
        canApprove={access.canApprove && selected?.status === 'PENDING'}
        canWithdraw={access.canWrite && selected?.status === 'PENDING' && selected.employeeId === access.employeeId}
        withdrawing={withdraw.isPending}
        onClose={() => setSelected(null)}
        onApprove={() => setDecision('approve')}
        onReject={() => setDecision('reject')}
        onWithdraw={async () => {
          if (!selected) return
          try {
            const updated = await withdraw.mutateAsync(selected.id)
            setSelected(updated)
            notifications.show({ color: 'teal', message: 'Leave request withdrawn' })
          } catch (error) {
            notifications.show({ color: 'red', message: errorMessage(error, 'Could not withdraw the request') })
          }
        }}
      />
      <ReviewLeaveDialog
        request={decision ? selected : null}
        decision={decision}
        pending={approve.isPending || reject.isPending}
        onClose={() => setDecision(null)}
        onConfirm={confirmReview}
      />
    </>
  )
}
