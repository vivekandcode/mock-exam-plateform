import { memo } from 'react';
import { useTranslation } from 'react-i18next';
import type { PaginationMeta } from '@mock-exam/shared-types';
import { Button } from './ui/Button';
import { Select } from './ui/Select';

interface PaginationProps {
  pagination: PaginationMeta;
  onPageChange: (page: number) => void;
  onLimitChange?: (limit: number) => void;
  limitOptions?: number[];
}

const DEFAULT_LIMIT_OPTIONS = [10, 20, 50];

export const Pagination = memo(function Pagination({
  pagination,
  onPageChange,
  onLimitChange,
  limitOptions = DEFAULT_LIMIT_OPTIONS,
}: PaginationProps) {
  const { t } = useTranslation();
  const { page, limit, total, totalPages } = pagination;

  if (total === 0) return null;

  const start = (page - 1) * limit + 1;
  const end = Math.min(total, page * limit);

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 px-4 py-3 text-xs text-slate-600">
      <div className="flex items-center gap-3">
        <span>{t('pagination.showing', { start, end, total })}</span>
        {onLimitChange ? (
          <label className="inline-flex items-center gap-1.5">
            <span>{t('pagination.perPage')}</span>
            <Select
              value={limit}
              onChange={(e) => onLimitChange(Number(e.target.value))}
              className="w-auto rounded-md py-1 pl-2 pr-8 text-xs"
              options={limitOptions.map((opt) => ({ value: opt, label: String(opt) }))}
            />
          </label>
        ) : null}
      </div>

      <div className="flex items-center gap-2">
        <Button
          variant="secondary"
          size="xs"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
        >
          {t('pagination.previous')}
        </Button>
        <span className="px-1 font-medium text-slate-700">
          {t('pagination.pageOf', { page, totalPages })}
        </span>
        <Button
          variant="secondary"
          size="xs"
          disabled={page >= totalPages}
          onClick={() => onPageChange(page + 1)}
        >
          {t('pagination.next')}
        </Button>
      </div>
    </div>
  );
});
