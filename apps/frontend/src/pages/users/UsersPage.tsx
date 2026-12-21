import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { AxiosError } from 'axios';
import type { SupportedLanguage, UserSummaryDto } from '@mock-exam/shared-types';
import { usersService } from '../../services/users.service';
import { rolesService } from '../../services/roles.service';
import { useAuth } from '../../store/AuthContext';
import { Pagination } from '../../components/Pagination';

export function UsersPage() {
  const { t } = useTranslation();
  const { user: currentUser, hasPermission } = useAuth();
  const queryClient = useQueryClient();

  const canRead = hasPermission('users:read');
  const canManage = hasPermission('users:manage');
  const isRoot = currentUser?.role === 'ROOT';

  const [search, setSearch] = useState('');
  const [roleIdFilter, setRoleIdFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);

  const [viewingUser, setViewingUser] = useState<UserSummaryDto | null>(null);
  const [editingUser, setEditingUser] = useState<UserSummaryDto | null>(null);

  const [editFirstName, setEditFirstName] = useState('');
  const [editLastName, setEditLastName] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editRoleId, setEditRoleId] = useState('');
  const [editLanguage, setEditLanguage] = useState<SupportedLanguage>('en');
  const [editIsActive, setEditIsActive] = useState(true);
  const [editError, setEditError] = useState<string | null>(null);

  const { data: roles = [] } = useQuery({
    queryKey: ['roles'],
    queryFn: () => rolesService.listRoles(),
    enabled: canRead,
  });

  const { data, isLoading, isError } = useQuery({
    queryKey: ['users', search, roleIdFilter, statusFilter, page, limit],
    queryFn: () =>
      usersService.listUsers({
        search: search || undefined,
        roleId: roleIdFilter || undefined,
        isActive: statusFilter || undefined,
        page,
        limit,
      }),
    enabled: canRead,
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: Parameters<typeof usersService.updateUser>[1] }) =>
      usersService.updateUser(id, payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['users'] });
      setEditingUser(null);
      setEditError(null);
    },
    onError: (err) => {
      if (err instanceof AxiosError) {
        setEditError(
          (err.response?.data as { message?: string } | undefined)?.message ??
            t('errors.generic')
        );
      } else {
        setEditError(t('errors.generic'));
      }
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => usersService.deleteUser(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['users'] });
    },
    onError: (err) => {
      if (err instanceof AxiosError) {
        window.alert(
          (err.response?.data as { message?: string } | undefined)?.message ??
            t('errors.generic')
        );
      } else {
        window.alert(t('errors.generic'));
      }
    },
  });

  const openEditModal = (u: UserSummaryDto) => {
    setEditingUser(u);
    setEditFirstName(u.firstName);
    setEditLastName(u.lastName);
    setEditEmail(u.email);
    setEditRoleId(u.roleId);
    setEditLanguage(u.preferredLanguage);
    setEditIsActive(u.isActive);
    setEditError(null);
  };

  const handleEditSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUser) return;
    setEditError(null);
    updateMutation.mutate({
      id: editingUser.id,
      payload: {
        firstName: editFirstName.trim(),
        lastName: editLastName.trim(),
        email: editEmail.trim(),
        roleId: editRoleId,
        preferredLanguage: editLanguage,
        isActive: editIsActive,
      },
    });
  };

  const handleDelete = (u: UserSummaryDto) => {
    if (window.confirm(`Delete user "${u.firstName} ${u.lastName}" (${u.email})?`)) {
      deleteMutation.mutate(u.id);
    }
  };

  if (!canRead) {
    return (
      <div className="rounded-xl border border-red-200 bg-red-50 p-6 text-sm text-red-700">
        {t('errors.unauthorized')}
      </div>
    );
  }

  const users = data?.items ?? [];
  const pagination = data?.pagination;
  const selectableRoles = isRoot ? roles : roles.filter((r) => r.name !== 'ROOT');

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">{t('users.title')}</h1>
          <p className="text-sm text-slate-600">{t('users.subtitle')}</p>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3">
        <input
          type="text"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
          placeholder={t('users.searchPlaceholder')}
          className="w-full max-w-xs rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
        />
        <select
          value={roleIdFilter}
          onChange={(e) => {
            setRoleIdFilter(e.target.value);
            setPage(1);
          }}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
        >
          <option value="">{t('users.allRoles')}</option>
          {roles.map((r) => (
            <option key={r.id} value={r.id}>
              {r.name}
            </option>
          ))}
        </select>
        <select
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(1);
          }}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
        >
          <option value="">{t('users.allStatuses')}</option>
          <option value="true">{t('users.active')}</option>
          <option value="false">{t('users.inactive')}</option>
        </select>
      </div>

      {/* Table */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
        {isLoading ? (
          <p className="p-6 text-sm text-slate-500">{t('common.loading')}</p>
        ) : isError ? (
          <p className="p-6 text-sm text-red-600">{t('errors.generic')}</p>
        ) : users.length === 0 ? (
          <p className="p-6 text-sm text-slate-500">{t('users.noUsers')}</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-600">
                <tr>
                  <th className="px-4 py-3">{t('profile.name')}</th>
                  <th className="px-4 py-3">{t('profile.email')}</th>
                  <th className="px-4 py-3">{t('profile.role')}</th>
                  <th className="px-4 py-3">{t('exams.status')}</th>
                  <th className="px-4 py-3">{t('common.language')}</th>
                  <th className="px-4 py-3">{t('users.lastLogin')}</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {users.map((u) => {
                  const isSelf = u.id === currentUser?.id;
                  const canModifyTarget = canManage && (isRoot || u.role !== 'ROOT');
                  const canDeleteTarget = canModifyTarget && !isSelf;

                  return (
                    <tr key={u.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 font-medium text-slate-900">
                        {u.firstName} {u.lastName}
                        {isSelf && (
                          <span className="ml-2 rounded bg-indigo-50 px-1.5 py-0.5 text-[10px] font-semibold text-indigo-700">
                            You
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-slate-600">{u.email}</td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${
                            u.role === 'ROOT'
                              ? 'bg-purple-50 text-purple-700'
                              : u.role === 'ADMIN'
                                ? 'bg-indigo-50 text-indigo-700'
                                : 'bg-slate-100 text-slate-700'
                          }`}
                        >
                          {u.role}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${
                            u.isActive
                              ? 'bg-emerald-50 text-emerald-700'
                              : 'bg-red-50 text-red-700'
                          }`}
                        >
                          {u.isActive ? t('users.active') : t('users.inactive')}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-xs uppercase text-slate-600">
                        {u.preferredLanguage}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-500">
                        {u.lastLoginAt ? new Date(u.lastLoginAt).toLocaleString() : '—'}
                      </td>
                      <td className="px-4 py-3 text-right space-x-2 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => setViewingUser(u)}
                          className="rounded-md border border-slate-300 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                        >
                          {t('users.view')}
                        </button>
                        {canModifyTarget && (
                          <button
                            type="button"
                            onClick={() => openEditModal(u)}
                            className="rounded-md border border-indigo-200 px-2.5 py-1 text-xs font-medium text-indigo-700 hover:bg-indigo-50"
                          >
                            {t('common.edit')}
                          </button>
                        )}
                        {canDeleteTarget && (
                          <button
                            type="button"
                            disabled={deleteMutation.isPending}
                            onClick={() => handleDelete(u)}
                            className="rounded-md border border-red-200 px-2.5 py-1 text-xs font-medium text-red-600 hover:bg-red-50 disabled:opacity-50"
                          >
                            {t('common.delete')}
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {pagination && (
          <Pagination
            pagination={pagination}
            onPageChange={setPage}
            onLimitChange={(nextLimit) => {
              setLimit(nextLimit);
              setPage(1);
            }}
          />
        )}
      </div>

      {/* View User Modal */}
      {viewingUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-xl bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <h2 className="text-lg font-bold text-slate-900">{t('users.viewUser')}</h2>
              <button
                type="button"
                onClick={() => setViewingUser(null)}
                className="rounded-md p-1 text-slate-500 hover:bg-slate-100"
              >
                ✕
              </button>
            </div>
            <dl className="divide-y divide-slate-100 px-6 py-2 text-sm">
              <div className="flex justify-between py-3">
                <dt className="text-slate-500">{t('profile.name')}</dt>
                <dd className="font-medium text-slate-900">
                  {viewingUser.firstName} {viewingUser.lastName}
                </dd>
              </div>
              <div className="flex justify-between py-3">
                <dt className="text-slate-500">{t('profile.email')}</dt>
                <dd className="font-medium text-slate-900">{viewingUser.email}</dd>
              </div>
              <div className="flex justify-between py-3">
                <dt className="text-slate-500">{t('profile.role')}</dt>
                <dd className="font-medium text-slate-900">{viewingUser.role}</dd>
              </div>
              <div className="flex justify-between py-3">
                <dt className="text-slate-500">{t('exams.status')}</dt>
                <dd className="font-medium text-slate-900">
                  {viewingUser.isActive ? t('users.active') : t('users.inactive')}
                </dd>
              </div>
              <div className="flex justify-between py-3">
                <dt className="text-slate-500">{t('common.language')}</dt>
                <dd className="font-medium uppercase text-slate-900">
                  {viewingUser.preferredLanguage}
                </dd>
              </div>
              <div className="flex justify-between py-3">
                <dt className="text-slate-500">{t('users.lastLogin')}</dt>
                <dd className="text-slate-700">
                  {viewingUser.lastLoginAt
                    ? new Date(viewingUser.lastLoginAt).toLocaleString()
                    : '—'}
                </dd>
              </div>
              <div className="flex justify-between py-3">
                <dt className="text-slate-500">{t('users.createdAt')}</dt>
                <dd className="text-slate-700">
                  {viewingUser.createdAt
                    ? new Date(viewingUser.createdAt).toLocaleString()
                    : '—'}
                </dd>
              </div>
            </dl>
            <div className="flex justify-end border-t border-slate-200 px-6 py-4">
              <button
                type="button"
                onClick={() => setViewingUser(null)}
                className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                {t('common.cancel')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Edit User Modal */}
      {editingUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-lg rounded-xl bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <h2 className="text-lg font-bold text-slate-900">{t('users.editUser')}</h2>
              <button
                type="button"
                onClick={() => setEditingUser(null)}
                className="rounded-md p-1 text-slate-500 hover:bg-slate-100"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleEditSubmit} className="space-y-4 p-6">
              {editError && (
                <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                  {editError}
                </div>
              )}

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    {t('profile.firstName')} *
                  </label>
                  <input
                    type="text"
                    required
                    value={editFirstName}
                    onChange={(e) => setEditFirstName(e.target.value)}
                    className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    {t('profile.lastName')} *
                  </label>
                  <input
                    type="text"
                    required
                    value={editLastName}
                    onChange={(e) => setEditLastName(e.target.value)}
                    className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700">
                  {t('profile.email')} *
                </label>
                <input
                  type="email"
                  required
                  value={editEmail}
                  onChange={(e) => setEditEmail(e.target.value)}
                  className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    {t('profile.role')}
                  </label>
                  <select
                    value={editRoleId}
                    onChange={(e) => setEditRoleId(e.target.value)}
                    disabled={editingUser.role === 'ROOT'}
                    className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none disabled:bg-slate-100"
                  >
                    {selectableRoles.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    {t('common.language')}
                  </label>
                  <select
                    value={editLanguage}
                    onChange={(e) => setEditLanguage(e.target.value as SupportedLanguage)}
                    className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                  >
                    <option value="en">English</option>
                    <option value="gu">ગુજરાતી</option>
                  </select>
                </div>
              </div>

              <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-700">
                <input
                  type="checkbox"
                  checked={editIsActive}
                  disabled={editingUser.id === currentUser?.id}
                  onChange={(e) => setEditIsActive(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-indigo-600"
                />
                {t('users.active')}
              </label>

              <div className="flex justify-end gap-3 border-t border-slate-200 pt-4">
                <button
                  type="button"
                  onClick={() => setEditingUser(null)}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  {t('common.cancel')}
                </button>
                <button
                  type="submit"
                  disabled={updateMutation.isPending}
                  className="rounded-lg bg-indigo-600 px-5 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
                >
                  {updateMutation.isPending ? t('common.loading') : t('common.save')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

