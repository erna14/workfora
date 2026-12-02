import { useState } from 'react'
import { useAuth } from '@/app/providers/AuthProvider'
import { PageHeader } from '@/components/ui/PageHeader'
import { AttendanceWidget } from '../components/AttendanceWidget'
import { MyAttendanceHistory } from '../components/MyAttendanceHistory'
import { useAttendanceHistoryQuery } from '../hooks'
import classes from './AttendancePage.module.css'

export default function AttendancePage() {
  const { hasPermission } = useAuth()
  const canWrite = hasPermission('attendance:write')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [page, setPage] = useState(0)

  const historyQuery = useAttendanceHistoryQuery({
    page,
    size: 15,
    sort: 'workDate,desc',
    from: from || undefined,
    to: to || undefined,
  })

  return (
    <div className={classes.page}>
      <PageHeader
        title="My attendance"
        description="Check in and out, track breaks, and review your working time."
      />
      {canWrite ? <AttendanceWidget /> : null}
      <MyAttendanceHistory
        rows={historyQuery.data?.data ?? []}
        from={from}
        to={to}
        onFromChange={(value) => {
          setFrom(value)
          setPage(0)
        }}
        onToChange={(value) => {
          setTo(value)
          setPage(0)
        }}
        isLoading={historyQuery.isLoading}
        isError={historyQuery.isError}
        error={historyQuery.error}
        onRetry={() => void historyQuery.refetch()}
        page={page}
        totalElements={historyQuery.data?.meta.totalElements}
        totalPages={historyQuery.data?.meta.totalPages}
        onPageChange={setPage}
      />
    </div>
  )
}
