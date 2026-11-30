import { Navigate, Outlet, useLocation } from 'react-router'
import { canAccessModule } from '../access'
import { accessForPath } from '../layouts/navConfig'
import { useAuth } from '../providers/AuthProvider'

export function ModuleAccess() {
  const { hasPermission, hasRole } = useAuth()
  const { pathname } = useLocation()
  const access = accessForPath(pathname)

  if (!canAccessModule(access ?? undefined, hasPermission, hasRole)) {
    return <Navigate to="/" replace />
  }

  return <Outlet />
}
