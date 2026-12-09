import React from 'react';
import { Navigate } from 'react-router-dom';
import { SkeletonCard } from '../components/feedback/Feedback';
import { AppShell } from '../components/layout/AppShell';
import { useAuthStore } from '../stores/authStore';

export function ProtectedRoute({ children, allowedRoles, requireApproved = true, requireStaff = false }) {
  const user = useAuthStore((s) => s.user);
  const accessToken = useAuthStore((s) => s.accessToken);
  const sessionChecked = useAuthStore((s) => s.sessionChecked);

  if (!sessionChecked) {
    return (
      <AppShell>
        <div className="p-lg flex flex-col gap-md">
          <SkeletonCard lines={4} />
          <SkeletonCard lines={3} />
        </div>
      </AppShell>
    );
  }

  if (!accessToken || !user) {
    return <Navigate to={requireStaff ? '/staff-login' : '/login'} replace />;
  }

  if (requireStaff && !user.isInternalStaff) {
    return <Navigate to="/" replace />;
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    if (user.role === 'PROVIDER') return <Navigate to="/provider" replace />;
    if (user.role === 'VENDOR') return <Navigate to="/vendor" replace />;
    return <Navigate to="/customer" replace />;
  }

  if (
    requireApproved &&
    (user.role === 'PROVIDER' || user.role === 'VENDOR') &&
    user.approvalStatus !== 'APPROVED'
  ) {
    return <Navigate to="/partner-status" replace />;
  }

  return children;
}
