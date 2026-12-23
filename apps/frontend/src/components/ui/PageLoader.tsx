import { useTranslation } from 'react-i18next';

interface PageLoaderProps {
  message?: string;
}

export function PageLoader({ message }: PageLoaderProps) {
  const { t } = useTranslation();

  return (
    <div className="flex min-h-[240px] flex-col items-center justify-center gap-3 p-8 text-sm text-slate-500">
      <div
        className="h-6 w-6 animate-spin rounded-full border-2 border-slate-300 border-t-indigo-600"
        aria-hidden="true"
      />
      <span>{message ?? t('common.loading')}</span>
    </div>
  );
}

