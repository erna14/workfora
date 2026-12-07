import { createBrowserRouter } from 'react-router'
import { lazy, Suspense, type ReactNode } from 'react'
import { Center, Loader } from '@mantine/core'
import { AppShellLayout } from '../layouts/AppShellLayout'
import { AuthLayout } from '../layouts/AuthLayout'
import { NotFoundPage, RouteErrorPage } from './RouteErrorPage'
import { ModuleAccess } from './ModuleAccess'
import { ProtectedRoute } from './ProtectedRoute'

const LoginPage = lazy(() => import('../../features/auth/LoginPage'))
const RegisterPage = lazy(() => import('../../features/auth/RegisterPage'))
const VerifyEmailPage = lazy(() => import('../../features/auth/VerifyEmailPage'))
const DashboardPage = lazy(() => import('../../features/dashboard/DashboardPage'))
const EmployeesPage = lazy(() => import('../../features/employees/pages/EmployeesPage'))
const EmployeeProfilePage = lazy(() => import('../../features/employees/pages/EmployeeProfilePage'))
const OrganizationPage = lazy(() => import('../../features/organization/pages/OrganizationPage'))
const DepartmentsPage = lazy(() => import('../../features/organization/pages/DepartmentsPage'))
const PositionsPage = lazy(() => import('../../features/organization/pages/PositionsPage'))
const TeamsPage = lazy(() => import('../../features/organization/pages/TeamsPage'))
const LocationsPage = lazy(() => import('../../features/organization/pages/LocationsPage'))
const AttendancePage = lazy(() => import('../../features/attendance/pages/AttendancePage'))
const OrganizationAttendancePage = lazy(() => import('../../features/attendance-organization/pages/OrganizationAttendancePage'))
const WorkRecordsPage = lazy(() => import('../../features/work-records/pages/WorkRecordsPage'))
const LeavePage = lazy(() => import('../../features/leave/pages/LeavePage'))
const RecruitmentPage = lazy(() => import('../../features/recruitment/RecruitmentPage'))
const OnboardingPage = lazy(() => import('../../features/onboarding/OnboardingPage'))
const PayrollPage = lazy(() => import('../../features/payroll/pages/PayrollOverviewPage'))
const SalaryStructuresPage = lazy(() => import('../../features/payroll/pages/SalaryStructuresPage'))
const EmployeeSalariesPage = lazy(() => import('../../features/payroll/pages/EmployeeSalariesPage'))
const PayrollPeriodsPage = lazy(() => import('../../features/payroll/pages/PayrollPeriodsPage'))
const PayslipsPage = lazy(() => import('../../features/payroll/pages/PayslipsPage'))
const PerformancePage = lazy(() => import('../../features/performance/PerformancePage'))
const AssetsPage = lazy(() => import('../../features/assets/pages/AssetsPage'))
const AssetHistoryPage = lazy(() => import('../../features/assets/pages/AssetHistoryPage'))
const NotificationsPage = lazy(() => import('../../features/notifications/NotificationsPage'))
const ReportsPage = lazy(() => import('../../features/reports/ReportsPage'))

function Lazy({ children }: { children: ReactNode }) {
  return (
    <Suspense
      fallback={
        <Center py={80}>
          <Loader color="brand" />
        </Center>
      }
    >
      {children}
    </Suspense>
  )
}

function page(node: ReactNode) {
  return (
    <Lazy>
      {node}
    </Lazy>
  )
}

const appPages = [
  { index: true, element: page(<DashboardPage />) },
  { path: 'employees', element: page(<EmployeesPage />) },
  { path: 'employees/:id', element: page(<EmployeeProfilePage />) },
  { path: 'organization', element: page(<OrganizationPage />) },
  { path: 'departments', element: page(<DepartmentsPage />) },
  { path: 'positions', element: page(<PositionsPage />) },
  { path: 'teams', element: page(<TeamsPage />) },
  { path: 'locations', element: page(<LocationsPage />) },
  { path: 'attendance', element: page(<AttendancePage />) },
  { path: 'attendance-organization', element: page(<OrganizationAttendancePage />) },
  { path: 'work-records', element: page(<WorkRecordsPage />) },
  { path: 'leave', element: page(<LeavePage />) },
  { path: 'recruitment', element: page(<RecruitmentPage />) },
  { path: 'onboarding', element: page(<OnboardingPage />) },
  { path: 'payroll', element: page(<PayrollPage />) },
  { path: 'payroll/structures', element: page(<SalaryStructuresPage />) },
  { path: 'payroll/salaries', element: page(<EmployeeSalariesPage />) },
  { path: 'payroll/periods', element: page(<PayrollPeriodsPage />) },
  { path: 'payroll/payslips', element: page(<PayslipsPage />) },
  { path: 'performance', element: page(<PerformancePage />) },
  { path: 'assets', element: page(<AssetsPage />) },
  { path: 'assets-history', element: page(<AssetHistoryPage />) },
  { path: 'notifications', element: page(<NotificationsPage />) },
  { path: 'reports', element: page(<ReportsPage />) },
  { path: '*', element: <NotFoundPage /> },
]

export const router = createBrowserRouter([
  {
    errorElement: <RouteErrorPage />,
    children: [
      {
        element: <AuthLayout />,
        errorElement: <RouteErrorPage />,
        children: [
          { path: '/login', element: page(<LoginPage />) },
          { path: '/register', element: page(<RegisterPage />) },
          { path: '/verify-email', element: page(<VerifyEmailPage />) },
        ],
      },
      {
        element: <ProtectedRoute />,
        children: [
          {
            element: <AppShellLayout />,
            children: [
              {
                element: <ModuleAccess />,
                children: [
                  {
                    errorElement: <RouteErrorPage />,
                    children: appPages,
                  },
                ],
              },
            ],
          },
        ],
      },
    ],
  },
])
