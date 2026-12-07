export const EMPLOYEE_STATUSES = [
  'ACTIVE',
  'INACTIVE',
  'ONBOARDING',
  'TERMINATED',
] as const

export type EmployeeStatus = (typeof EMPLOYEE_STATUSES)[number]

export interface EmployeeListItem {
  id: string
  employeeNumber: string
  firstName: string
  lastName: string
  workEmail: string
  status: EmployeeStatus
  jobTitle: string | null
  departmentId: string | null
  departmentName: string | null
  positionId: string | null
  positionTitle: string | null
  teamId: string | null
  teamName: string | null
  locationId: string | null
  locationName: string | null
  managerId: string | null
  managerName: string | null
  hireDate: string | null
}

export interface EmergencyContact {
  id: string
  name: string
  relationship: string | null
  phone: string
  email: string | null
}

export interface EmploymentHistoryItem {
  id: string
  title: string
  departmentName: string | null
  startedOn: string
  endedOn: string | null
  notes: string | null
}

export interface EmployeeDocument {
  id: string
  fileName: string
  contentType: string | null
  category: string | null
  uploadedAt: string
}

export interface EmployeeDetail extends EmployeeListItem {
  personalEmail: string | null
  phone: string | null
  dateOfBirth: string | null
  deactivatedAt: string | null
  emergencyContacts: EmergencyContact[]
  employmentHistory: EmploymentHistoryItem[]
  documents: EmployeeDocument[]
}

export interface EmployeeCreateRequest {
  employeeNumber: string
  firstName: string
  lastName: string
  workEmail: string
  personalEmail?: string | null
  phone?: string | null
  status: EmployeeStatus
  hireDate?: string | null
  dateOfBirth?: string | null
  departmentId?: string | null
  positionId?: string | null
  teamId?: string | null
  managerId?: string | null
  locationId?: string | null
  jobTitle?: string | null
}

export type EmployeeUpdateRequest = Partial<EmployeeCreateRequest>

export const WORK_ARRANGEMENTS = ['ONSITE', 'REMOTE', 'HYBRID'] as const
export type WorkArrangement = (typeof WORK_ARRANGEMENTS)[number]

export const CONTRACT_STATUSES = ['CURRENT', 'ENDED'] as const
export type ContractStatus = (typeof CONTRACT_STATUSES)[number]

export interface EmployeeContract {
  id: string
  employeeId: string
  employmentType: string
  contractType: string
  startDate: string
  endDate: string | null
  probationEndDate: string | null
  workArrangement: WorkArrangement
  weeklyHours: number | null
  terminationDate: string | null
  terminationReason: string | null
  status: ContractStatus
}

export interface ContractWriteRequest {
  employmentType: string
  contractType: string
  startDate: string
  endDate?: string | null
  probationEndDate?: string | null
  workArrangement: WorkArrangement
  weeklyHours?: number | null
  terminationDate?: string | null
  terminationReason?: string | null
  status: ContractStatus
}

export interface EmployeeAddress {
  id: string
  employeeId: string
  line1: string
  line2: string | null
  city: string | null
  region: string | null
  postalCode: string | null
  country: string
  primary: boolean
}

export const BANK_VERIFICATION_STATUSES = ['UNVERIFIED', 'VERIFIED'] as const
export type BankVerificationStatus = (typeof BANK_VERIFICATION_STATUSES)[number]

export interface EmployeeBankAccount {
  id: string
  employeeId: string
  bankName: string
  accountHolder: string
  accountNumber: string
  currency: string
  primary: boolean
  verificationStatus: BankVerificationStatus
  verifiedAt: string | null
  archived: boolean
}

export interface BankAccountCreateRequest {
  bankName: string
  accountHolder: string
  accountNumber: string
  currency: string
  primary: boolean
}

export interface BankAccountUpdateRequest {
  bankName: string
  accountHolder: string
  accountNumber?: string | null
  currency: string
  primary: boolean
}

export const OBLIGATION_TYPES = ['LOAN', 'SALARY_ADVANCE', 'OTHER_DEDUCTION'] as const
export type ObligationType = (typeof OBLIGATION_TYPES)[number]

export const OBLIGATION_STATUSES = ['ACTIVE', 'PAID', 'PAUSED', 'CANCELLED'] as const
export type ObligationStatus = (typeof OBLIGATION_STATUSES)[number]

export interface EmployeeObligation {
  id: string
  employeeId: string
  obligationType: ObligationType
  name: string
  notes: string | null
  originalAmount: number
  remainingBalance: number
  currency: string
  monthlyDeductionAmount: number
  deductionPriority: number
  startDate: string
  endDate: string | null
  status: ObligationStatus
  hasPayments: boolean
  cancelledAt: string | null
  cancellationReason: string | null
}

export interface ObligationCreateRequest {
  obligationType: ObligationType
  name: string
  notes?: string | null
  originalAmount: number
  currency: string
  monthlyDeductionAmount: number
  deductionPriority?: number | null
  startDate: string
  endDate?: string | null
}

export interface ObligationUpdateRequest {
  obligationType?: ObligationType | null
  name: string
  notes?: string | null
  originalAmount?: number | null
  currency?: string | null
  monthlyDeductionAmount: number
  deductionPriority: number
  startDate: string
  endDate?: string | null
}

export interface ObligationPayment {
  id: string
  amount: number
  currency: string
  paymentDate: string
  source: 'MANUAL' | 'PAYROLL'
  status: 'APPLIED' | 'REVERSED'
}

export interface ObligationPaymentHistory {
  obligationId: string
  remainingBalance: number
  currency: string
  status: ObligationStatus
  payments: ObligationPayment[]
}

export interface AddressWriteRequest {
  line1: string
  line2?: string | null
  city?: string | null
  region?: string | null
  postalCode?: string | null
  country: string
  primary: boolean
}
