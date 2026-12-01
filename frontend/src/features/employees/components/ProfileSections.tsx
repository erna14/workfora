import { ActionIcon, Tooltip } from '@mantine/core'
import { notifications } from '@mantine/notifications'
import { Copy, Pencil } from 'lucide-react'
import type { ReactNode } from 'react'
import classes from '../pages/EmployeeProfilePage.module.css'

export interface ProfileFieldItem {
  key: string
  label: string
  value?: string | null
  icon: ReactNode
  copyable?: boolean
  addLabel: string
}

async function copyText(value: string) {
  try {
    await navigator.clipboard.writeText(value)
    notifications.show({ color: 'teal', message: 'Copied' })
  } catch {
    notifications.show({ color: 'red', message: 'Could not copy' })
  }
}

export function ProfileField({
  item,
  canWrite,
  onAdd,
}: {
  item: ProfileFieldItem
  canWrite: boolean
  onAdd: () => void
}) {
  const hasValue = Boolean(item.value?.trim())
  return (
    <div className={classes.field}>
      <span className={classes.fieldIcon} aria-hidden>
        {item.icon}
      </span>
      <div className={classes.fieldBody}>
        <p className={classes.fieldLabel}>{item.label}</p>
        {hasValue ? (
          <div className={classes.fieldValueRow}>
            <p className={classes.fieldValue}>{item.value}</p>
            {item.copyable ? (
              <Tooltip label="Copy">
                <button
                  type="button"
                  className={classes.copyBtn}
                  aria-label={`Copy ${item.label}`}
                  onClick={() => void copyText(item.value!)}
                >
                  <Copy size={13} />
                </button>
              </Tooltip>
            ) : null}
          </div>
        ) : canWrite ? (
          <button type="button" className={classes.addLink} onClick={onAdd}>
            Not set · Add
          </button>
        ) : (
          <p className={classes.fieldValue}>—</p>
        )}
      </div>
    </div>
  )
}

export function ProfileSectionCard({
  title,
  canWrite,
  onEdit,
  children,
}: {
  title: string
  canWrite: boolean
  onEdit: () => void
  children: ReactNode
}) {
  return (
    <section className={classes.card}>
      <div className={classes.cardHead}>
        <h2 className={classes.cardTitle}>{title}</h2>
        {canWrite ? (
          <ActionIcon variant="subtle" color="gray" aria-label={`Edit ${title}`} onClick={onEdit}>
            <Pencil size={15} />
          </ActionIcon>
        ) : null}
      </div>
      {children}
    </section>
  )
}

export function ProfileEmptyPanel({
  title,
  description,
  icon,
}: {
  title: string
  description: string
  icon: ReactNode
}) {
  return (
    <div className={classes.emptyPanel}>
      <div>
        <div className={classes.emptyIcon}>{icon}</div>
        <p className={classes.emptyTitle}>{title}</p>
        <p className={classes.emptyText}>{description}</p>
      </div>
    </div>
  )
}
