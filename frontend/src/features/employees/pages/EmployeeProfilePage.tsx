import { Button } from '@mantine/core'
import { Link, useLocation, useParams } from 'react-router'
import {
  ArrowLeft,
  Briefcase,
  Building2,
  CalendarDays,
  Cake,
  Clock,
  Home,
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
import { useMemo, useState } from 'react'
import { useAuth } from '@/app/providers/AuthProvider'
import { AppDrawer } from '@/components/ui/AppDrawer'
import { QueryState } from '@/components/ui/QueryState'
import {
  useDepartmentsQuery,
  useLocationsQuery,
  usePositionsQuery,
  useTeamsQuery,
} from '@/features/organization/hooks'
import { UserAvatar } from '@/components/shared/UserAvatar'
import { formatDate, formatDateTime, fullName } from '@/utils/format'
import { AddressForm } from '../components/AddressForm'
import { BankAccountsSection } from '../components/BankAccountsSection'
import { ObligationsSection } from '../components/ObligationsSection'
import { ContractForm } from '../components/ContractForm'
import { EmployeeForm } from '../components/EmployeeForm'
import {
  ProfileEmptyPanel,
  ProfileField,
  ProfileSectionCard,
  type ProfileFieldItem,
} from '../components/ProfileSections'
import {
  useActivateEmployeeMutation,
  useAddressesQuery,
  useContractsQuery,
  useDeactivateEmployeeMutation,
  useEmployeeQuery,
  useEmployeesQuery,
  useSaveAddressMutation,
  useSaveContractMutation,
  useUpdateEmployeeMutation,
} from '../hooks'
import type { AddressFormValues, ContractFormValues, EmployeeFormValues } from '../schemas'
import type { EmployeeAddress, EmployeeContract } from '../types'
import classes from './EmployeeProfilePage.module.css'

type TabId = 'overview' | 'employment' | 'bank' | 'obligations' | 'contacts' | 'documents'

function tenureShort(hireDate?: string | null): string {
  if (!hireDate) return '—'
  const start = new Date(`${hireDate}T00:00:00`)
  if (Number.isNaN(start.getTime())) return '—'
  return `Since ${start.getFullYear()}`
}

function labelize(value: string) {
  return value.charAt(0) + value.slice(1).toLowerCase()
}

function contractPayload(values: ContractFormValues) {
  const hours = values.weeklyHours?.trim()
  return {
    employmentType: values.employmentType.trim(),
    contractType: values.contractType.trim(),
    startDate: values.startDate,
    endDate: values.endDate?.trim() || null,
    probationEndDate: values.probationEndDate?.trim() || null,
    workArrangement: values.workArrangement,
    weeklyHours: hours ? Number(hours) : null,
    terminationDate: values.terminationDate?.trim() || null,
    terminationReason: values.terminationReason?.trim() || null,
    status: values.status,
  }
}

function addressPayload(values: AddressFormValues) {
  return {
    line1: values.line1.trim(),
    line2: values.line2?.trim() || null,
    city: values.city?.trim() || null,
    region: values.region?.trim() || null,
    postalCode: values.postalCode?.trim() || null,
    country: values.country.trim(),
    primary: values.primary,
  }
}

function completenessScore(values: Array<string | null | undefined>) {
  const total = values.length
  const filled = values.filter((value) => Boolean(value && String(value).trim())).length
  const pct = total === 0 ? 0 : Math.round((filled / total) * 100)
  return { total, filled, missing: total - filled, pct }
}

export default function EmployeeProfilePage() {
  const { id = '' } = useParams()
  const location = useLocation()
  const { hasPermission } = useAuth()
  const canWrite = hasPermission('employee:write')
  const canReadBank = hasPermission('employee:bank:read')
  const canWriteBank = hasPermission('employee:bank:write')
  const canReadObligations = hasPermission('employee:obligation:read')
  const canWriteObligations = hasPermission('employee:obligation:write')
  const [editing, setEditing] = useState(
    Boolean((location.state as { editing?: boolean } | null)?.editing),
  )
  const [tab, setTab] = useState<TabId>('overview')
  const [contractOpen, setContractOpen] = useState(false)
  const [editingContract, setEditingContract] = useState<EmployeeContract | null>(null)
  const [addressOpen, setAddressOpen] = useState(false)
  const [editingAddress, setEditingAddress] = useState<EmployeeAddress | null>(null)

  const query = useEmployeeQuery(id)
  const contractsQuery = useContractsQuery(id)
  const addressesQuery = useAddressesQuery(id)
  const updateMutation = useUpdateEmployeeMutation(id)
  const saveContract = useSaveContractMutation(id)
  const saveAddress = useSaveAddressMutation(id)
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
  const contracts = contractsQuery.data ?? []
  const currentContract = contracts.find((item) => item.status === 'CURRENT') ?? null
  const pastContracts = contracts.filter((item) => item.status !== 'CURRENT')
  const addresses = addressesQuery.data ?? []
  const primaryAddress = addresses.find((item) => item.primary) ?? addresses[0] ?? null

  const tracked = useMemo(
    () => [
      { key: 'personalEmail', label: 'personal email', value: employee?.personalEmail, action: 'profile' as const },
      { key: 'phone', label: 'phone', value: employee?.phone, action: 'profile' as const },
      { key: 'dateOfBirth', label: 'date of birth', value: employee?.dateOfBirth, action: 'profile' as const },
      { key: 'departmentId', label: 'department', value: employee?.departmentId, action: 'profile' as const },
      { key: 'positionId', label: 'position', value: employee?.positionId, action: 'profile' as const },
      { key: 'teamId', label: 'team', value: employee?.teamId, action: 'profile' as const },
      { key: 'managerId', label: 'manager', value: employee?.managerId, action: 'profile' as const },
      { key: 'locationId', label: 'location', value: employee?.locationId, action: 'profile' as const },
      { key: 'jobTitle', label: 'job title', value: employee?.jobTitle, action: 'profile' as const },
      { key: 'employmentType', label: 'employment type', value: currentContract?.employmentType, action: 'contract' as const },
      { key: 'contractType', label: 'contract type', value: currentContract?.contractType, action: 'contract' as const },
      { key: 'contractStart', label: 'contract start date', value: currentContract?.startDate, action: 'contract' as const },
      { key: 'workArrangement', label: 'work arrangement', value: currentContract?.workArrangement, action: 'contract' as const },
      { key: 'addressLine', label: 'address', value: primaryAddress?.line1, action: 'address' as const },
      { key: 'city', label: 'city', value: primaryAddress?.city, action: 'address' as const },
      { key: 'country', label: 'country', value: primaryAddress?.country, action: 'address' as const },
    ],
    [currentContract, employee, primaryAddress],
  )

  const completeness = completenessScore(tracked.map((item) => item.value))
  const missing = tracked.filter((item) => !item.value?.toString().trim())

  const contactFields: ProfileFieldItem[] = [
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

  const organizationFields: ProfileFieldItem[] = [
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

  const personalFields: ProfileFieldItem[] = [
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
    ...(canReadBank ? [{ id: 'bank' as const, label: 'Bank' }] : []),
    ...(canReadObligations ? [{ id: 'obligations' as const, label: 'Obligations' }] : []),
    { id: 'contacts', label: 'Emergency contacts' },
    { id: 'documents', label: 'Documents' },
  ]

  const openEdit = () => setEditing(true)
  const openNewContract = () => {
    setEditingContract(null)
    setContractOpen(true)
  }
  const openContract = (contract: EmployeeContract | null) => {
    setEditingContract(contract)
    setContractOpen(true)
  }
  const openAddress = (address: EmployeeAddress | null) => {
    setEditingAddress(address)
    setAddressOpen(true)
  }
  const openMissing = (action: 'profile' | 'contract' | 'address') => {
    if (action === 'contract') openContract(currentContract)
    else if (action === 'address') openAddress(primaryAddress)
    else openEdit()
  }

  const contractFields: ProfileFieldItem[] = currentContract
    ? [
        { key: 'employmentType', label: 'Employment type', value: currentContract.employmentType, icon: <Briefcase size={14} />, addLabel: 'employment type' },
        { key: 'contractType', label: 'Contract type', value: currentContract.contractType, icon: <IdCard size={14} />, addLabel: 'contract type' },
        { key: 'start', label: 'Contract start', value: formatDate(currentContract.startDate), icon: <CalendarDays size={14} />, addLabel: 'start date' },
        { key: 'end', label: 'Contract end', value: currentContract.endDate ? formatDate(currentContract.endDate) : null, icon: <CalendarDays size={14} />, addLabel: 'end date' },
        { key: 'probation', label: 'Probation end', value: currentContract.probationEndDate ? formatDate(currentContract.probationEndDate) : null, icon: <CalendarDays size={14} />, addLabel: 'probation end' },
        { key: 'arrangement', label: 'Work arrangement', value: labelize(currentContract.workArrangement), icon: <MapPin size={14} />, addLabel: 'work arrangement' },
        { key: 'hours', label: 'Weekly hours', value: currentContract.weeklyHours != null ? String(currentContract.weeklyHours) : null, icon: <Clock size={14} />, addLabel: 'weekly hours' },
        { key: 'status', label: 'Status', value: labelize(currentContract.status), icon: <Shield size={14} />, addLabel: 'status' },
        ...(currentContract.terminationDate || currentContract.terminationReason
          ? [
              { key: 'terminationDate', label: 'Termination date', value: currentContract.terminationDate ? formatDate(currentContract.terminationDate) : null, icon: <CalendarDays size={14} />, addLabel: 'termination date' },
              { key: 'terminationReason', label: 'Termination reason', value: currentContract.terminationReason, icon: <IdCard size={14} />, addLabel: 'termination reason' },
            ]
          : []),
      ]
    : []

  const addressFields: ProfileFieldItem[] = primaryAddress
    ? [
        { key: 'line1', label: 'Address', value: [primaryAddress.line1, primaryAddress.line2].filter(Boolean).join(', '), icon: <Home size={14} />, addLabel: 'address' },
        { key: 'city', label: 'City', value: primaryAddress.city, icon: <MapPin size={14} />, addLabel: 'city' },
        { key: 'region', label: 'Region', value: primaryAddress.region, icon: <MapPin size={14} />, addLabel: 'region' },
        { key: 'postal', label: 'Postal code', value: primaryAddress.postalCode, icon: <IdCard size={14} />, addLabel: 'postal code' },
        { key: 'country', label: 'Country', value: primaryAddress.country, icon: <MapPin size={14} />, addLabel: 'country' },
      ]
    : []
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
                  <UserAvatar
                    id={employee.id}
                    firstName={employee.firstName}
                    lastName={employee.lastName}
                    email={employee.workEmail}
                    size={72}
                  />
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
                    <ProfileSectionCard title="Contact" canWrite={canWrite} onEdit={openEdit}>
                      <div className={classes.fields}>
                        {contactFields.map((item) => (
                          <ProfileField key={item.key} item={item} canWrite={canWrite} onAdd={openEdit} />
                        ))}
                      </div>
                    </ProfileSectionCard>

                    <ProfileSectionCard title="Organization" canWrite={canWrite} onEdit={openEdit}>
                      <div className={classes.fields}>
                        {organizationFields.map((item) => (
                          <ProfileField key={item.key} item={item} canWrite={canWrite} onAdd={openEdit} />
                        ))}
                      </div>
                    </ProfileSectionCard>

                    <ProfileSectionCard title="Personal" canWrite={canWrite} onEdit={openEdit}>
                      <div className={classes.fields}>
                        {personalFields.map((item) => (
                          <ProfileField key={item.key} item={item} canWrite={canWrite} onAdd={openEdit} />
                        ))}
                      </div>
                    </ProfileSectionCard>

                    <ProfileSectionCard
                      title="Address"
                      canWrite={canWrite}
                      onEdit={() => openAddress(primaryAddress)}
                    >
                      {primaryAddress ? (
                        <div className={classes.fields}>
                          {addressFields.map((item) => (
                            <ProfileField
                              key={item.key}
                              item={item}
                              canWrite={canWrite}
                              onAdd={() => openAddress(primaryAddress)}
                            />
                          ))}
                        </div>
                      ) : (
                        <ProfileEmptyPanel
                          title="No address yet"
                          description="Add a home address for this employee."
                          icon={<Home size={18} />}
                        />
                      )}
                    </ProfileSectionCard>
                  </div>
                ) : null}

                {tab === 'employment' ? (
                  <div className={classes.stack}>
                    <ProfileSectionCard
                      title="Current contract"
                      canWrite={canWrite}
                      onEdit={() => (currentContract ? openContract(currentContract) : openNewContract())}
                    >
                      {currentContract ? (
                        <div className={classes.fields}>
                          {contractFields.map((item) => (
                            <ProfileField
                              key={item.key}
                              item={item}
                              canWrite={canWrite}
                              onAdd={() => openContract(currentContract)}
                            />
                          ))}
                        </div>
                      ) : (
                        <ProfileEmptyPanel
                          title="No current contract"
                          description="Add an employment contract. The original hire date stays on the profile."
                          icon={<Briefcase size={18} />}
                        />
                      )}
                      {canWrite ? (
                        <Button
                          className={classes.sectionAction}
                          variant="light"
                          size="compact-sm"
                          leftSection={<Plus size={14} />}
                          onClick={openNewContract}
                        >
                          New contract
                        </Button>
                      ) : null}
                    </ProfileSectionCard>

                    <section className={classes.card}>
                      <div className={classes.cardHead}>
                        <h2 className={classes.cardTitle}>Contract history</h2>
                      </div>
                      {pastContracts.length === 0 ? (
                        <p className={classes.listMeta}>Previous contracts appear here after a new current contract is saved.</p>
                      ) : (
                        <ul className={classes.list}>
                          {pastContracts.map((item) => (
                            <li key={item.id} className={classes.listItem}>
                              <div className={classes.historyRow}>
                                <div>
                                  <p className={classes.listTitle}>
                                    {item.employmentType} · {item.contractType}
                                  </p>
                                  <p className={classes.listMeta}>
                                    {formatDate(item.startDate)} – {formatDate(item.endDate)} · {labelize(item.workArrangement)}
                                  </p>
                                  {item.terminationReason ? (
                                    <p className={classes.listNotes}>{item.terminationReason}</p>
                                  ) : null}
                                </div>
                                {canWrite ? (
                                  <Button variant="subtle" size="compact-sm" onClick={() => openContract(item)}>
                                    Edit
                                  </Button>
                                ) : null}
                              </div>
                            </li>
                          ))}
                        </ul>
                      )}
                    </section>

                    {history.length > 0 ? (
                      <section className={classes.card}>
                        <div className={classes.cardHead}>
                          <h2 className={classes.cardTitle}>Role history</h2>
                        </div>
                        <ul className={classes.list}>
                          {history.map((item) => (
                            <li key={item.id} className={classes.listItem}>
                              <p className={classes.listTitle}>{item.title}</p>
                              <p className={classes.listMeta}>
                                {item.departmentName ?? '—'} · {formatDate(item.startedOn)} – {formatDate(item.endedOn)}
                              </p>
                              {item.notes ? <p className={classes.listNotes}>{item.notes}</p> : null}
                            </li>
                          ))}
                        </ul>
                      </section>
                    ) : null}
                  </div>
                ) : null}

                {tab === 'bank' && canReadBank ? (
                  <BankAccountsSection employeeId={employee.id} canWrite={canWriteBank} />
                ) : null}

                {tab === 'obligations' && canReadObligations ? (
                  <ObligationsSection employeeId={employee.id} canWrite={canWriteObligations} />
                ) : null}

                {tab === 'contacts' ? (
                  contacts.length === 0 ? (
                    <ProfileEmptyPanel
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
                    <ProfileEmptyPanel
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
                          <button type="button" className={classes.missingItem} onClick={() => openMissing(item.action)}>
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

            <AppDrawer
              opened={contractOpen}
              onClose={() => setContractOpen(false)}
              title={editingContract ? 'Edit contract' : 'New contract'}
              size={640}
            >
              {contractOpen ? (
                <ContractForm
                  contract={editingContract ?? undefined}
                  submitLabel={editingContract ? 'Save contract' : 'Create contract'}
                  onCancel={() => setContractOpen(false)}
                  onSubmit={async (values) => {
                    await saveContract.mutateAsync({
                      contractId: editingContract?.id,
                      payload: contractPayload(values),
                    })
                    setContractOpen(false)
                  }}
                />
              ) : null}
            </AppDrawer>

            <AppDrawer
              opened={addressOpen}
              onClose={() => setAddressOpen(false)}
              title={editingAddress ? 'Edit address' : 'Add address'}
              size={640}
            >
              {addressOpen ? (
                <AddressForm
                  address={editingAddress ?? undefined}
                  submitLabel={editingAddress ? 'Save address' : 'Add address'}
                  onCancel={() => setAddressOpen(false)}
                  onSubmit={async (values) => {
                    await saveAddress.mutateAsync({
                      addressId: editingAddress?.id,
                      payload: addressPayload(values),
                    })
                    setAddressOpen(false)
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
