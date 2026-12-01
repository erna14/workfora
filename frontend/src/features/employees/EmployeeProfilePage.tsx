import { ActionIcon, Button, Tooltip } from '@mantine/core'
import { notifications } from '@mantine/notifications'
import { Link, useLocation, useParams } from 'react-router'
import {
  ArrowLeft,
  Briefcase,
  Building2,
  CalendarDays,
  Cake,
  Copy,
  IdCard,
  Mail,
  MapPin,
  Pencil,
  Phone,
  Plus,
  Power,
  Shield,
  UserRound,
} from 'lucide-react'
import { useMemo, useState, type ReactNode } from 'react'
import { useAuth } from '../../app/providers/AuthProvider'
import { AppDrawer } from '../../components/ui/AppDrawer'
import { QueryState } from '../../components/ui/QueryState'
import { formatDate, formatDateTime, fullName, initials } from '../../utils/format'
import {
  useDepartmentsQuery,
  useLocationsQuery,
  usePositionsQuery,
  useTeamsQuery,
} from '../organization/hooks'
import { EmployeeForm } from './EmployeeForm'
import {
  useActivateEmployeeMutation,
  useDeactivateEmployeeMutation,
  useEmployeeQuery,
  useEmployeesQuery,
  useUpdateEmployeeMutation,
} from './hooks'
import type { EmployeeFormValues } from './schemas'
import classes from './EmployeeProfilePage.module.css'

type TabId = 'overview' | 'employment' | 'contacts' | 'documents'

interface FieldItem {
  key: string
  label: string
  value?: string | null
  icon: ReactNode
  copyable?: boolean
  addLabel: string
}

function tenureShort(hireDate?: string | null): string {
  if (!hireDate) return '—'
  const start = new Date(`${hireDate}T00:00:00`)
  if (Number.isNaN(start.getTime())) return '—'
  return `Since ${start.getFullYear()}`
}

function completenessScore(values: Array<string | null | undefined>) {
  const total = values.length
  const filled = values.filter((value) => Boolean(value && String(value).trim())).length
  const pct = total === 0 ? 0 : Math.round((filled / total) * 100)
  return { total, filled, missing: total - filled, pct }
}

async function copyText(value: string) {
  try {
    await navigator.clipboard.writeText(value)
    notifications.show({ color: 'teal', message: 'Copied' })
  } catch {
    notifications.show({ color: 'red', message: 'Could not copy' })
  }
}

function Field({
  item,
  canWrite,
  onAdd,
}: {
  item: FieldItem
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

function SectionCard({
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

function EmptyState({ title, description, icon }: { title: string; description: string; icon: ReactNode }) {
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

export default function EmployeeProfilePage() {
  const { id = '' } = useParams()
  const location = useLocation()
  const { hasPermission } = useAuth()
  const canWrite = hasPermission('employee:write')
  const [editing, setEditing] = useState(
    Boolean((location.state as { editing?: boolean } | null)?.editing),
  )
  const [tab, setTab] = useState<TabId>('overview')

  const query = useEmployeeQuery(id)
  const updateMutation = useUpdateEmployeeMutation(id)
  const deactivateMutation = useDeactivateEmployeeMutation()
  const activateMutation = useActivateEmployeeMutation()

  const departments = useDepartmentsQuery()
  const positions = usePositionsQuery({ activeOnly: false })
  const teams = useTeamsQuery()
  const locations = useLocationsQuery()
  const managers = useEmployeesQuery({ page: 0, size: 100 })

  const employee = query.data

  const departmentName = useMemo(() => {
    if (!employee?.departmentId) return employee?.departmentName ?? null
    return (
      employee.departmentName ??
      departments.data?.data.find((item) => item.id === employee.departmentId)?.name ??
      null
    )
  }, [departments.data, employee])

  const positionTitle = useMemo(() => {
    if (!employee?.positionId) return employee?.positionTitle ?? null
    return (
      employee.positionTitle ??
      positions.data?.data.find((item) => item.id === employee.positionId)?.title ??
      null
    )
  }, [employee, positions.data])

  const teamName = useMemo(() => {
    if (!employee?.teamId) return employee?.teamName ?? null
    return employee.teamName ?? teams.data?.data.find((item) => item.id === employee.teamId)?.name ?? null
  }, [employee, teams.data])

  const locationName = useMemo(() => {
    if (!employee?.locationId) return employee?.locationName ?? null
    return (
      employee.locationName ??
      locations.data?.data.find((item) => item.id === employee.locationId)?.name ??
      null
    )
  }, [employee, locations.data])

  const manager = useMemo(() => {
    if (!employee?.managerId) return null
    if (employee.managerName) return { name: employee.managerName, title: null as string | null }
    const found = managers.data?.data.find((item) => item.id === employee.managerId)
    if (!found) return null
    return {
      name: fullName(found.firstName, found.lastName),
      title: found.jobTitle ?? found.positionTitle ?? null,
    }
  }, [employee, managers.data])

  const titleLine = employee?.jobTitle || positionTitle || 'No title'
  const history = employee?.employmentHistory ?? []
  const contacts = employee?.emergencyContacts ?? []
  const documents = employee?.documents ?? []

  const tracked = useMemo(
    () => [
      { key: 'personalEmail', label: 'personal email', value: employee?.personalEmail },
      { key: 'phone', label: 'phone', value: employee?.phone },
      { key: 'dateOfBirth', label: 'date of birth', value: employee?.dateOfBirth },
      { key: 'departmentId', label: 'department', value: employee?.departmentId },
      { key: 'positionId', label: 'position', value: employee?.positionId },
      { key: 'teamId', label: 'team', value: employee?.teamId },
      { key: 'managerId', label: 'manager', value: employee?.managerId },
      { key: 'locationId', label: 'location', value: employee?.locationId },
      { key: 'jobTitle', label: 'job title', value: employee?.jobTitle },
    ],
    [employee],
  )

  const completeness = completenessScore(tracked.map((item) => item.value))
  const missing = tracked.filter((item) => !item.value?.toString().trim())

  const contactFields: FieldItem[] = [
    {
      key: 'workEmail',
      label: 'Work email',
      value: employee?.workEmail,
      icon: <Mail size={14} />,
      copyable: true,
      addLabel: 'work email',
    },
    {
      key: 'personalEmail',
      label: 'Personal email',
      value: employee?.personalEmail,
      icon: <Mail size={14} />,
      copyable: true,
      addLabel: 'personal email',
    },
    {
      key: 'phone',
      label: 'Phone',
      value: employee?.phone,
      icon: <Phone size={14} />,
      copyable: true,
      addLabel: 'phone',
    },
  ]

  const organizationFields: FieldItem[] = [
    {
      key: 'department',
      label: 'Department',
      value: departmentName,
      icon: <Building2 size={14} />,
      addLabel: 'department',
    },
    {
      key: 'position',
      label: 'Position',
      value: positionTitle,
      icon: <Briefcase size={14} />,
      addLabel: 'position',
    },
    {
      key: 'team',
      label: 'Team',
      value: teamName,
      icon: <UserRound size={14} />,
      addLabel: 'team',
    },
    {
      key: 'location',
      label: 'Location',
      value: locationName,
      icon: <MapPin size={14} />,
      addLabel: 'location',
    },
    {
      key: 'manager',
      label: 'Manager',
      value: manager?.name,
      icon: <Shield size={14} />,
      addLabel: 'manager',
    },
  ]

  const personalFields: FieldItem[] = [
    {
      key: 'dob',
      label: 'Date of birth',
      value: employee?.dateOfBirth ? formatDate(employee.dateOfBirth) : null,
      icon: <Cake size={14} />,
      addLabel: 'date of birth',
    },
    {
      key: 'hire',
      label: 'Hire date',
      value: employee?.hireDate ? formatDate(employee.hireDate) : null,
      icon: <CalendarDays size={14} />,
      copyable: true,
      addLabel: 'hire date',
    },
    {
      key: 'jobTitle',
      label: 'Job title',
      value: employee?.jobTitle,
      icon: <IdCard size={14} />,
      addLabel: 'job title',
    },
  ]

  const tabs: Array<{ id: TabId; label: string }> = [
    { id: 'overview', label: 'Overview' },
    { id: 'employment', label: 'Employment' },
    { id: 'contacts', label: 'Emergency contacts' },
    { id: 'documents', label: 'Documents' },
  ]

  const openEdit = () => setEditing(true)
  const active = employee?.status === 'ACTIVE'

  return (
    <div className={classes.page}>
      <Button
        className={classes.back}
        variant="subtle"
        color="gray"
        size="compact-sm"
        leftSection={<ArrowLeft size={14} />}
        component={Link}
        to="/employees"
      >
        Back to directory
      </Button>

      <QueryState
        isLoading={query.isLoading}
        isError={query.isError}
        error={query.error}
        onRetry={() => void query.refetch()}
        isEmpty={!query.isLoading && !employee}
        emptyTitle="Employee not found"
        emptyDescription="This person may have been removed or you do not have access."
      >
        {employee ? (
          <>
            <section className={classes.hero} aria-label="Employee summary">
              <div className={classes.heroTop}>
                <div className={classes.identity}>
                  <div className={classes.avatar} aria-hidden>
                    {initials(employee.firstName, employee.lastName)}
                  </div>
                  <div className={classes.identityBody}>
                    <div className={classes.titleRow}>
                      <h1 className={classes.title}>{fullName(employee.firstName, employee.lastName)}</h1>
                      <span className={`${classes.status} ${active ? '' : classes.statusInactive}`}>
                        <span className={classes.statusDot} />
                        {active ? 'Active' : employee.status.replaceAll('_', ' ').toLowerCase()}
                      </span>
                    </div>
                    <p className={classes.role}>
                      <Shield size={14} aria-hidden />
                      {titleLine}
                    </p>
                  </div>
                </div>

                {canWrite ? (
                  <div className={classes.actions}>
                    {active ? (
                      <Button
                        variant="outline"
                        color="red"
                        leftSection={<Power size={15} />}
                        loading={deactivateMutation.isPending}
                        onClick={() => void deactivateMutation.mutateAsync(employee.id)}
                      >
                        Deactivate
                      </Button>
                    ) : (
                      <Button
                        variant="default"
                        loading={activateMutation.isPending}
                        onClick={() => void activateMutation.mutateAsync(employee.id)}
                      >
                        Activate
                      </Button>
                    )}
                    <Button leftSection={<Pencil size={15} />} onClick={openEdit}>
                      Edit profile
                    </Button>
                  </div>
                ) : null}
              </div>

              <div className={classes.keyFacts}>
                <div>
                  <p className={classes.keyLabel}>Employee ID</p>
                  <p className={classes.keyValue}>{employee.employeeNumber}</p>
                </div>
                <div>
                  <p className={classes.keyLabel}>Email</p>
                  <p className={classes.keyValue}>{employee.workEmail}</p>
                </div>
                <div>
                  <p className={classes.keyLabel}>Hire date</p>
                  <p className={classes.keyValue}>{formatDate(employee.hireDate)}</p>
                </div>
                <div>
                  <p className={classes.keyLabel}>Tenure</p>
                  <p className={classes.keyValue}>{tenureShort(employee.hireDate)}</p>
                </div>
              </div>
            </section>

            <div className={classes.body}>
              <div className={classes.main}>
                <div className={classes.tabs} role="tablist" aria-label="Employee sections">
                  {tabs.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      role="tab"
                      aria-selected={tab === item.id}
                      className={`${classes.tab} ${tab === item.id ? classes.tabActive : ''}`}
                      onClick={() => setTab(item.id)}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>

                {tab === 'overview' ? (
                  <div className={classes.stack}>
                    <SectionCard title="Contact" canWrite={canWrite} onEdit={openEdit}>
                      <div className={classes.fields}>
                        {contactFields.map((item) => (
                          <Field key={item.key} item={item} canWrite={canWrite} onAdd={openEdit} />
                        ))}
                      </div>
                    </SectionCard>

                    <SectionCard title="Organization" canWrite={canWrite} onEdit={openEdit}>
                      <div className={classes.fields}>
                        {organizationFields.map((item) => (
                          <Field key={item.key} item={item} canWrite={canWrite} onAdd={openEdit} />
                        ))}
                      </div>
                    </SectionCard>

                    <SectionCard title="Personal" canWrite={canWrite} onEdit={openEdit}>
                      <div className={classes.fields}>
                        {personalFields.map((item) => (
                          <Field key={item.key} item={item} canWrite={canWrite} onAdd={openEdit} />
                        ))}
                      </div>
                    </SectionCard>
                  </div>
                ) : null}

                {tab === 'employment' ? (
                  history.length === 0 ? (
                    <EmptyState
                      title="Nothing here yet"
                      description="Add details to complete this section."
                      icon={<Briefcase size={18} />}
                    />
                  ) : (
                    <section className={classes.card}>
                      <ul className={classes.list}>
                        {history.map((item) => (
                          <li key={item.id} className={classes.listItem}>
                            <p className={classes.listTitle}>{item.title}</p>
                            <p className={classes.listMeta}>
                              {item.departmentName ?? '—'} · {formatDate(item.startedOn)} –{' '}
                              {formatDate(item.endedOn)}
                            </p>
                            {item.notes ? <p className={classes.listNotes}>{item.notes}</p> : null}
                          </li>
                        ))}
                      </ul>
                    </section>
                  )
                ) : null}

                {tab === 'contacts' ? (
                  contacts.length === 0 ? (
                    <EmptyState
                      title="Nothing here yet"
                      description="Add details to complete this section."
                      icon={<Phone size={18} />}
                    />
                  ) : (
                    <section className={classes.card}>
                      <ul className={classes.list}>
                        {contacts.map((contact) => (
                          <li key={contact.id} className={classes.listItem}>
                            <p className={classes.listTitle}>{contact.name}</p>
                            <p className={classes.listMeta}>{contact.relationship ?? 'Contact'}</p>
                            <p className={classes.listNotes}>{contact.phone}</p>
                            {contact.email ? <p className={classes.listMeta}>{contact.email}</p> : null}
                          </li>
                        ))}
                      </ul>
                    </section>
                  )
                ) : null}

                {tab === 'documents' ? (
                  documents.length === 0 ? (
                    <EmptyState
                      title="Nothing here yet"
                      description="Add details to complete this section."
                      icon={<IdCard size={18} />}
                    />
                  ) : (
                    <section className={classes.card}>
                      <ul className={classes.list}>
                        {documents.map((doc) => (
                          <li key={doc.id} className={classes.listItem}>
                            <p className={classes.listTitle}>{doc.fileName}</p>
                            <p className={classes.listMeta}>
                              {formatDateTime(doc.uploadedAt)}
                              {doc.category ? ` · ${doc.category}` : ''}
                            </p>
                          </li>
                        ))}
                      </ul>
                    </section>
                  )
                ) : null}
              </div>

              <aside className={classes.side}>
                <section className={classes.card}>
                  <div className={classes.progressHead}>
                    <h2 className={classes.cardTitle}>Profile completeness</h2>
                    <span className={classes.progressPct}>{completeness.pct}%</span>
                  </div>
                  <div className={classes.progressTrack} aria-hidden>
                    <div className={classes.progressFill} style={{ width: `${completeness.pct}%` }} />
                  </div>
                  <p className={classes.progressMeta}>
                    {completeness.missing === 0
                      ? 'All tracked fields are filled.'
                      : `${completeness.missing} of ${completeness.total} fields missing.`}
                  </p>
                  {canWrite && missing.length > 0 ? (
                    <ul className={classes.missingList}>
                      {missing.slice(0, 6).map((item) => (
                        <li key={item.key}>
                          <button type="button" className={classes.missingItem} onClick={openEdit}>
                            <Plus size={14} aria-hidden />
                            Add {item.label}
                          </button>
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </section>

                <section className={classes.card}>
                  <div className={classes.cardHead}>
                    <h2 className={classes.cardTitle}>Reports to</h2>
                  </div>
                  {manager ? (
                    <div className={`${classes.managerBox} ${classes.managerFilled}`}>
                      <span className={classes.managerIcon} aria-hidden>
                        <UserRound size={16} />
                      </span>
                      <div>
                        <p className={classes.managerName}>{manager.name}</p>
                        <p className={classes.managerMeta}>{manager.title ?? 'Manager'}</p>
                      </div>
                    </div>
                  ) : (
                    <div className={classes.managerBox}>
                      <span className={classes.managerIcon} aria-hidden>
                        <UserRound size={16} />
                      </span>
                      <div>
                        <p className={classes.managerName}>No manager assigned</p>
                        {canWrite ? (
                          <button type="button" className={classes.addLink} onClick={openEdit}>
                            Assign manager
                          </button>
                        ) : null}
                      </div>
                    </div>
                  )}
                </section>
              </aside>
            </div>

            <AppDrawer opened={editing} onClose={() => setEditing(false)} title="Edit profile" size={640}>
              {editing ? (
                <EmployeeForm
                  employee={employee}
                  submitLabel="Save changes"
                  onCancel={() => setEditing(false)}
                  onSubmit={async (values: EmployeeFormValues) => {
                    await updateMutation.mutateAsync({
                      firstName: values.firstName,
                      lastName: values.lastName,
                      personalEmail: values.personalEmail || null,
                      phone: values.phone || null,
                      hireDate: values.hireDate || null,
                      dateOfBirth: values.dateOfBirth || null,
                      departmentId: values.departmentId || null,
                      positionId: values.positionId || null,
                      teamId: values.teamId || null,
                      managerId: values.managerId || null,
                      locationId: values.locationId || null,
                      jobTitle: values.jobTitle || null,
                    })
                    setEditing(false)
                  }}
                />
              ) : null}
            </AppDrawer>
          </>
        ) : null}
      </QueryState>
    </div>
  )
}
