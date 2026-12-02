import type { ReactNode } from 'react'
import classes from '../DashboardPage.module.css'

export function PanelTitle({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return (
    <div className={classes.panelTitleRow}>
      <span className={classes.panelTitleIcon} aria-hidden>
        {icon}
      </span>
      <h2 className={classes.panelTitle}>{children}</h2>
    </div>
  )
}
