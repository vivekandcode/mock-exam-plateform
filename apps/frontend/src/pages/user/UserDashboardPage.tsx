import { useTranslation } from 'react-i18next';
import { DashboardContent } from '../../components/DashboardContent';

export function UserDashboardPage() {
  const { t } = useTranslation();

  return (
    <DashboardContent
      title={t('dashboard.userTitle')}
      description={t('dashboard.userDescription')}
    />
  );
}
