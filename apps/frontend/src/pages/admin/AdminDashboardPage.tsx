import { useTranslation } from 'react-i18next';
import { DashboardContent } from '../../components/DashboardContent';

export function AdminDashboardPage() {
  const { t } = useTranslation();

  return (
    <DashboardContent
      title={t('dashboard.adminTitle')}
      description={t('dashboard.adminDescription')}
    />
  );
}
