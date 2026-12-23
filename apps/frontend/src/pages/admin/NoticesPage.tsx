import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { AxiosError } from 'axios';
import type { NoticeDto } from '@mock-exam/shared-types';
import { noticesService } from '../../services/notices.service';
import { useAuth } from '../../store/AuthContext';
import { Pagination } from '../../components/Pagination';
import { Alert } from '../../components/ui/Alert';
import { Button } from '../../components/ui/Button';
import { Icon } from '../../components/ui/Icon';
import { Input } from '../../components/ui/Input';
import { PageLoader } from '../../components/ui/PageLoader';
import { Select } from '../../components/ui/Select';
import { Textarea } from '../../components/ui/Textarea';

export function NoticesPage() {
  const { t } = useTranslation();
  const { hasPermission } = useAuth();
  const queryClient = useQueryClient();

  const canManage = hasPermission('notices:manage');

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingNotice, setEditingNotice] = useState<NoticeDto | null>(null);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [isPinned, setIsPinned] = useState(false);
  const [isActive, setIsActive] = useState(true);
  const [notifyUsers, setNotifyUsers] = useState(true);
  const [formError, setFormError] = useState<string | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['notices', search, statusFilter, page, limit],
    queryFn: () =>
      noticesService.listAll({
        search: search || undefined,
        isActive: statusFilter || undefined,
        page,
        limit,
      }),
    enabled: canManage,
  });

  const saveMutation = useMutation({
    mutationFn: async () => {
      if (editingNotice) {
        return noticesService.updateNotice(editingNotice.id, {
          title: title.trim(),
          content: content.trim(),
          isPinned,
          isActive,
        });
      }
      return noticesService.createNotice({
        title: title.trim(),
        content: content.trim(),
        isPinned,
        isActive,
        notifyUsers,
      });
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['notices'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard-summary'] });
      void queryClient.invalidateQueries({ queryKey: ['notifications'] });
      setModalOpen(false);
    },
    onError: (err) => {
      if (err instanceof AxiosError) {
        setFormError(
          (err.response?.data as { message?: string } | undefined)?.message ??
            t('errors.generic')
        );
      } else {
        setFormError(t('errors.generic'));
      }
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => noticesService.deleteNotice(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['notices'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard-summary'] });
    },
  });

  if (!canManage) {
    return <Alert variant="error">{t('errors.unauthorized')}</Alert>;
  }

  const openCreateModal = () => {
    setEditingNotice(null);
    setTitle('');
    setContent('');
    setIsPinned(false);
    setIsActive(true);
    setNotifyUsers(true);
    setFormError(null);
    setModalOpen(true);
  };

  const openEditModal = (notice: NoticeDto) => {
    setEditingNotice(notice);
    setTitle(notice.title);
    setContent(notice.content);
    setIsPinned(notice.isPinned);
    setIsActive(notice.isActive);
    setFormError(null);
    setModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    saveMutation.mutate();
  };

  const notices = data?.items ?? [];
  const pagination = data?.pagination;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">{t('notices.title')}</h1>
          <p className="text-sm text-slate-600">{t('notices.subtitle')}</p>
        </div>
        <Button onClick={openCreateModal}>+ {t('notices.createNew')}</Button>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3">
        <Input
          type="text"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
          placeholder={t('common.search')}
          wrapperClassName="w-full max-w-xs"
        />
        <Select
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(1);
          }}
          className="w-auto"
          options={[
            { value: '', label: t('users.allStatuses') },
            { value: 'true', label: t('users.active') },
            { value: 'false', label: t('users.inactive') },
          ]}
        />
      </div>

      {/* List */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
        {isLoading ? (
          <PageLoader />
        ) : notices.length === 0 ? (
          <p className="p-6 text-sm text-slate-500">{t('notices.empty')}</p>
        ) : (
          <div className="divide-y divide-slate-200">
            {notices.map((notice) => (
              <div
                key={notice.id}
                className="flex flex-wrap items-start justify-between gap-4 p-5 hover:bg-slate-50/70"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-sm font-bold text-slate-900">{notice.title}</h2>
                    {notice.isPinned ? (
                      <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-semibold text-indigo-700">
                        {t('notices.pinned')}
                      </span>
                    ) : null}
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                        notice.isActive
                          ? 'bg-emerald-50 text-emerald-700'
                          : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {notice.isActive ? t('users.active') : t('users.inactive')}
                    </span>
                  </div>
                  <p className="mt-1.5 whitespace-pre-line text-sm text-slate-600">
                    {notice.content}
                  </p>
                  <p className="mt-2 text-xs text-slate-400">
                    {new Date(notice.createdAt).toLocaleString()}
                  </p>
                </div>

                <div className="flex gap-2">
                  <Button
                    variant="secondary"
                    size="xs"
                    aria-label={t('common.edit')}
                    title={t('common.edit')}
                    onClick={() => openEditModal(notice)}
                  >
                    <Icon name="edit" size={14} />
                  </Button>
                  <Button
                    variant="danger-outline"
                    size="xs"
                    aria-label={t('common.delete')}
                    title={t('common.delete')}
                    onClick={() => {
                      if (window.confirm(`Delete notice "${notice.title}"?`)) {
                        deleteMutation.mutate(notice.id);
                      }
                    }}
                  >
                    <Icon name="delete" size={14} />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}

        {pagination ? (
          <Pagination
            pagination={pagination}
            onPageChange={setPage}
            onLimitChange={(nextLimit) => {
              setLimit(nextLimit);
              setPage(1);
            }}
          />
        ) : null}
      </div>

      {/* Create / Edit Modal */}
      {modalOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-lg rounded-xl bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <h2 className="text-lg font-bold text-slate-900">
                {editingNotice ? t('notices.editNotice') : t('notices.createNew')}
              </h2>
              <Button variant="ghost" size="xs" onClick={() => setModalOpen(false)}>
                ✕
              </Button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4 p-6">
              {formError ? <Alert variant="error">{formError}</Alert> : null}

              <Input
                type="text"
                required
                label={`${t('notices.noticeTitle')} *`}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />

              <Textarea
                rows={4}
                required
                label={`${t('notices.content')} *`}
                value={content}
                onChange={(e) => setContent(e.target.value)}
              />

              <div className="flex flex-wrap gap-5">
                <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-700">
                  <input
                    type="checkbox"
                    checked={isPinned}
                    onChange={(e) => setIsPinned(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 text-indigo-600"
                  />
                  {t('notices.pinNotice')}
                </label>
                <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-700">
                  <input
                    type="checkbox"
                    checked={isActive}
                    onChange={(e) => setIsActive(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 text-indigo-600"
                  />
                  {t('users.active')}
                </label>
                {!editingNotice ? (
                  <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-700">
                    <input
                      type="checkbox"
                      checked={notifyUsers}
                      onChange={(e) => setNotifyUsers(e.target.checked)}
                      className="h-4 w-4 rounded border-slate-300 text-indigo-600"
                    />
                    {t('notices.notifyUsers')}
                  </label>
                ) : null}
              </div>

              <div className="flex justify-end gap-3 border-t border-slate-200 pt-4">
                <Button variant="secondary" onClick={() => setModalOpen(false)}>
                  {t('common.cancel')}
                </Button>
                <Button type="submit" isLoading={saveMutation.isPending}>
                  {saveMutation.isPending ? t('common.loading') : t('common.save')}
                </Button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  );
}
