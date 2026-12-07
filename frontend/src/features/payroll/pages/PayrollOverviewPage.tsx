import { Button } from '@mantine/core'
import { Link } from 'react-router'
import { StatusBadge } from '@/components/shared/StatusBadge'
import { QueryState } from '@/components/ui/QueryState'
import { formatDate, formatDateTime } from '@/utils/format'
import { PayrollFrame } from '../components/PayrollFrame'
import { usePayrollAccess, usePayrollOverviewQuery } from '../hooks'
import { currencyByEmployee, formatPayrollAmount, latestProcessedPeriod, sumPayslipsByCurrency } from '../utils'
import classes from './PayrollOverviewPage.module.css'

export default function PayrollOverviewPage() {
  const { canWrite } = usePayrollAccess()
  const query = usePayrollOverviewQuery()
  const periods = query.data?.periods.items ?? []
  const open = periods.filter((period) => period.status === 'OPEN').length
  const closed = periods.filter((period) => period.status === 'CLOSED').length
  const processing = periods.filter((period) => period.status === 'PROCESSING').length
  const latest = latestProcessedPeriod(periods)
  const latestPayslips = latest
    ? (query.data?.payslips ?? []).filter((payslip) => payslip.periodId === latest.id)
    : []
  const money = query.data
    ? sumPayslipsByCurrency(latestPayslips, currencyByEmployee(query.data.salaries.items))
    : []
  const primaryMoney = money[0] ?? null
  const recent = [...periods]
    .sort((a, b) => (b.processedAt ?? b.endDate).localeCompare(a.processedAt ?? a.endDate))
    .slice(0, 5)

  return (
    <PayrollFrame
      title="Payroll"
      description="Configure structures, assign salaries, open a period, process it, then review payslips."
      actions={
        canWrite ? (
          <Button component={Link} to="/payroll/periods?create=1">
            Create payroll period
          </Button>
        ) : null
      }
    >
      <QueryState
        isLoading={query.isLoading}
        isError={query.isError}
        error={query.error}
        onRetry={() => void query.refetch()}
      >
        <div className={classes.layout}>
          <section className={classes.statsCard} aria-label="Payroll summary">
            <article className={classes.stat}>
              <p className={classes.statLabel}>Periods</p>
              <p className={classes.statValue}>{periods.length}</p>
            </article>
            <article className={classes.stat}>
              <p className={classes.statLabel}>Open</p>
              <p className={classes.statValue}>{open}</p>
            </article>
            <article className={classes.stat}>
              <p className={classes.statLabel}>Closed</p>
              <p className={classes.statValue}>{closed}</p>
            </article>
            <article className={classes.stat}>
              <p className={classes.statLabel}>Processing</p>
              <p className={classes.statValue}>{processing}</p>
            </article>
          </section>

          {!query.data?.periods.complete ? (
            <p className={classes.note}>Period counts are incomplete because not every period could be loaded.</p>
          ) : null}

          <div className={classes.columns}>
            <section className={classes.card} aria-label="Latest processed payroll">
              <div className={classes.latestHead}>
                <div>
                  <p className={classes.cardEyebrow}>Latest processed payroll</p>
                  {latest ? (
                    <>
                      <h2 className={classes.latestTitle}>{latest.name}</h2>
                      <p className={classes.latestMeta}>
                        {formatDate(latest.startDate)} – {formatDate(latest.endDate)}
                        {latest.processedAt ? ` · Processed ${formatDateTime(latest.processedAt)}` : ''}
                      </p>
                    </>
                  ) : (
                    <p className={classes.empty}>No period has been processed yet.</p>
                  )}
                </div>
                {latest ? (
                  <Button component={Link} to={`/payroll/payslips?period=${latest.id}`} variant="default" size="compact-sm">
                    View payslips
                  </Button>
                ) : null}
              </div>

              {latest && !query.data?.payslipsComplete ? (
                <p className={classes.note}>Totals are hidden because not every payslip could be loaded.</p>
              ) : null}

              {latest && query.data?.payslipsComplete && money.length === 0 ? (
                <p className={classes.empty}>This period closed with no payslips.</p>
              ) : null}

              {latest && query.data?.payslipsComplete && primaryMoney ? (
                <>
                  <div className={classes.metrics}>
                    <div className={classes.metric}>
                      <p className={classes.metricLabel}>
                        Gross{primaryMoney.currency ? ` (${primaryMoney.currency})` : ''}
                      </p>
                      <p className={classes.metricValue}>
                        {formatPayrollAmount(primaryMoney.gross, primaryMoney.currency)}
                      </p>
                    </div>
                    <div className={classes.metric}>
                      <p className={classes.metricLabel}>Deductions</p>
                      <p className={classes.metricValue}>
                        {formatPayrollAmount(primaryMoney.deductions, primaryMoney.currency)}
                      </p>
                    </div>
                    <div className={`${classes.metric} ${classes.metricNet}`}>
                      <p className={classes.metricLabel}>
                        Net · {primaryMoney.count} payslip{primaryMoney.count === 1 ? '' : 's'}
                      </p>
                      <p className={classes.metricValue}>
                        {formatPayrollAmount(primaryMoney.net, primaryMoney.currency)}
                      </p>
                    </div>
                  </div>
                  {money.length > 1 ? (
                    <div className={classes.metrics} style={{ marginTop: '0.75rem' }}>
                      {money.slice(1).map((group) => (
                        <div key={group.currency ?? 'unspecified'} className={classes.metric}>
                          <p className={classes.metricLabel}>
                            Net{group.currency ? ` (${group.currency})` : ' · currency unavailable'} · {group.count}
                          </p>
                          <p className={classes.metricValue}>
                            {formatPayrollAmount(group.net, group.currency)}
                          </p>
                        </div>
                      ))}
                    </div>
                  ) : null}
                  <p className={classes.note}>
                    Totals add stored gross, deduction, and net amounts. Currency comes from each employee’s current open
                    salary structure; mixed currencies stay in separate groups and are not converted.
                  </p>
                </>
              ) : null}
            </section>

            <section className={classes.card} aria-label="Recent periods">
              <p className={classes.cardEyebrow}>Recent periods</p>
              {recent.length === 0 ? <p className={classes.empty}>No periods yet.</p> : null}
              <ul className={classes.recentList}>
                {recent.map((period) => (
                  <li key={period.id} className={classes.recentItem}>
                    <div className={classes.recentBody}>
                      <p className={classes.recentName}>{period.name}</p>
                      <p className={classes.recentMeta}>
                        {period.processedAt ? formatDateTime(period.processedAt) : formatDate(period.endDate)}
                      </p>
                    </div>
                    <StatusBadge status={period.status} />
                  </li>
                ))}
              </ul>
            </section>
          </div>
        </div>
      </QueryState>
    </PayrollFrame>
  )
}
