import {
  BarChart3,
  Briefcase,
  Building2,
  ClipboardList,
  History,
  Clock3,
  LayoutDashboard,
  MapPin,
  Network,
  Package,
  Rocket,
  Target,
  Users,
  UsersRound,
  Wallet,
  Bell,
  CalendarCheck,
  CalendarX,
} from 'lucide-react'
import type { ReactNode } from 'react'
import type { ModuleAccess } from '../access'
import { canAccessModule } from '../access'

export const ORGANIZATION_ATTENDANCE_ROLES = [
  'DEPT_MANAGER',
  'HR_ADMIN',
  'HR_OFFICER',
  'SUPER_ADMIN',
  'ORG_ADMIN',
] as const

export interface NavItem extends ModuleAccess {
  label: string
  to: string
  icon: ReactNode
}

export interface NavGroup {
  label: string
  items: NavItem[]
}

const iconProps = { size: 16, strokeWidth: 1.75 }

export const navGroups: NavGroup[] = [
  {
    label: 'Overview',
    items: [{ label: 'Dashboard', to: '/', icon: <LayoutDashboard {...iconProps} /> }],
  },
  {
    label: 'People',
    items: [
      { label: 'Employees', to: '/employees', icon: <Users {...iconProps} />, permissions: ['employee:read'] },
      {
        label: 'Departments',
        to: '/organization/departments',
        icon: <Building2 {...iconProps} />,
        permissions: ['department:read'],
      },
      {
        label: 'Positions',
        to: '/organization/positions',
        icon: <Briefcase {...iconProps} />,
        permissions: ['position:read'],
      },
      { label: 'Teams', to: '/organization/teams', icon: <Network {...iconProps} />, permissions: ['employee:read'] },
      {
        label: 'Locations',
        to: '/organization/locations',
        icon: <MapPin {...iconProps} />,
        permissions: ['employee:read'],
      },
    ],
  },
  {
    label: 'Time & Leave',
    items: [
      {
        label: 'My attendance',
        to: '/attendance',
        icon: <Clock3 {...iconProps} />,
        permissions: ['attendance:read'],
      },
      {
        label: 'Organization attendance',
        to: '/attendance-organization',
        icon: <UsersRound {...iconProps} />,
        permissions: ['attendance:read'],
        roles: [...ORGANIZATION_ATTENDANCE_ROLES],
      },
      {
        label: 'Work records',
        to: '/work-records',
        icon: <CalendarCheck {...iconProps} />,
        permissions: ['attendance:read'],
        roles: [...ORGANIZATION_ATTENDANCE_ROLES],
      },
      { label: 'Leave', to: '/leave', icon: <CalendarX {...iconProps} />, permissions: ['leave:read'] },
    ],
  },
  {
    label: 'Hire',
    items: [
      {
        label: 'Recruitment',
        to: '/recruitment',
        icon: <ClipboardList {...iconProps} />,
        permissions: ['recruitment:read'],
      },
      { label: 'Onboarding', to: '/onboarding', icon: <Rocket {...iconProps} />, permissions: ['onboarding:read'] },
    ],
  },
  {
    label: 'Compensation',
    items: [
      { label: 'Payroll', to: '/payroll', icon: <Wallet {...iconProps} />, permissions: ['payroll:read'] },
      {
        label: 'Performance',
        to: '/performance',
        icon: <Target {...iconProps} />,
        permissions: ['performance:read'],
      },
      { label: 'Assets', to: '/assets', icon: <Package {...iconProps} />, permissions: ['asset:read'] },
      {
        label: 'Asset history',
        to: '/assets-history',
        icon: <History {...iconProps} />,
        permissions: ['asset:read'],
      },
    ],
  },
  {
    label: 'Insights',
    items: [
      {
        label: 'Notifications',
        to: '/notifications',
        icon: <Bell {...iconProps} />,
        permissions: ['notification:read'],
      },
      { label: 'Reports', to: '/reports', icon: <BarChart3 {...iconProps} />, permissions: ['report:read'] },
    ],
  },
]

export function canSeeNavItem(
  item: ModuleAccess,
  hasPermission: (permission: string) => boolean,
  hasRole: (...roles: string[]) => boolean,
): boolean {
  return canAccessModule(item, hasPermission, hasRole)
}

/** Longest nav path that owns this URL. Dashboard and unknown paths have no rule. */
export function accessForPath(pathname: string): ModuleAccess | null {
  const items = navGroups.flatMap((group) => group.items).filter((item) => item.to !== '/')
  const match = items
    .filter((item) => pathname === item.to || pathname.startsWith(`${item.to}/`))
    .sort((a, b) => b.to.length - a.to.length)[0]
  if (!match) return null
  return { permissions: match.permissions, roles: match.roles }
}
