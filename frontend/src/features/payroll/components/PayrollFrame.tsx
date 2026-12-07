import { Tabs } from '@mantine/core'
import type { ReactNode } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { PageHeader } from '@/components/ui/PageHeader'
import classes from './PayrollFrame.module.css'

const LINKS: Array<{ value: string; label: string; end?: boolean }> = [
  { value: '/payroll', label: 'Overview', end: true },
  { value: '/payroll/structures', label: 'Salary structures' },
  { value: '/payroll/salaries', label: 'Employee salaries' },
  { value: '/payroll/periods', label: 'Payroll periods' },
  { value: '/payroll/payslips', label: 'Payslips' },
]

function activeTab(pathname: string): string {
  const match = [...LINKS]
    .reverse()
    .find((item) =>
      item.end ? pathname === item.value : pathname === item.value || pathname.startsWith(`${item.value}/`),
    )
  return match?.value ?? '/payroll'
}

interface PayrollFrameProps {
  title: string
  description?: string
  actions?: ReactNode
  children: ReactNode
}

export function PayrollFrame({ title, description, actions, children }: PayrollFrameProps) {
  const { pathname } = useLocation()
  const navigate = useNavigate()

  return (
    <>
      <PageHeader title={title} description={description} actions={actions} />
      <Tabs
        value={activeTab(pathname)}
        onChange={(value) => {
          if (value) navigate(value)
        }}
        className={classes.nav}
        aria-label="Payroll sections"
      >
        <Tabs.List>
          {LINKS.map((item) => (
            <Tabs.Tab key={item.value} value={item.value}>
              {item.label}
            </Tabs.Tab>
          ))}
        </Tabs.List>
      </Tabs>
      {children}
    </>
  )
}
