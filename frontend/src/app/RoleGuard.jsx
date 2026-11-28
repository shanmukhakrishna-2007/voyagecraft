import { Navigate } from 'react-router-dom';
import { useAuthStore } from '../shared/store/authStore';

export function RoleGuard({ allowedRoles, children }) {
  const session = useAuthStore((s) => s.session);

  if (!session) {
    return <Navigate to="/login" replace />;
  }
  if (allowedRoles && !allowedRoles.includes(session.role)) {
    return <Navigate to="/" replace />;
  }
  return <>{children}</>;
}