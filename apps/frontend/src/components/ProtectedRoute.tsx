import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import type { UserRole } from '@mock-exam/shared-types';
import { useAuth } from '../store/AuthContext';
import { Alert } from './ui/Alert';
import { PageLoader } from './ui/PageLoader';

interface ProtectedRouteProps {
  children: ReactNode;
  allowedRoles?: UserRole[];
  requiredPermission?: string;
}

export function ProtectedRoute({
  children,
  allowedRoles,
  requiredPermission,
}: ProtectedRouteProps) {
  const { user, isAuthenticated, isLoading, hasRole, hasPermission } = useAuth();
  const { t } = useTranslation();
  const location = useLocation();

  if (isLoading) {
    return <PageLoader />;
  }

  if (!isAuthenticated || !user) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (allowedRoles && !hasRole(...allowedRoles)) {
    return (
      <div className="mx-auto max-w-md py-8">
        <Alert variant="error" className="justify-center p-6 text-center">
          <h1 className="text-lg font-bold">{t('errors.unauthorized')}</h1>
        </Alert>
      </div>
    );
  }

  if (requiredPermission && !hasPermission(requiredPermission)) {
    return (
      <div className="mx-auto max-w-md py-8">
        <Alert variant="error" className="justify-center p-6 text-center">
          <h1 className="text-lg font-bold">{t('errors.unauthorized')}</h1>
        </Alert>
      </div>
    );
  }

  return <>{children}</>;
}
