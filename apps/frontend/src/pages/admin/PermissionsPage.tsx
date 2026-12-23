import { useEffect, useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { AxiosError } from 'axios';
import type { PermissionDto } from '@mock-exam/shared-types';
import { rolesService } from '../../services/roles.service';
import { Alert } from '../../components/ui/Alert';
import { Button } from '../../components/ui/Button';
import { PageLoader } from '../../components/ui/PageLoader';
import { Select } from '../../components/ui/Select';

export function PermissionsPage() {
  const { t } = useTranslation();
  const queryClient = useQueryClient();

  const [selectedRoleId, setSelectedRoleId] = useState<string>('');
  const [checkedIds, setCheckedIds] = useState<Set<string>>(new Set());
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const { data: roles = [], isLoading: rolesLoading } = useQuery({
    queryKey: ['roles'],
    queryFn: () => rolesService.listRoles(),
  });

  const { data: permissions = [], isLoading: permsLoading } = useQuery({
    queryKey: ['permissions'],
    queryFn: () => rolesService.listPermissions(),
  });

  useEffect(() => {
    if (!selectedRoleId && roles.length > 0) {
      setSelectedRoleId(roles[0]!.id);
    }
  }, [roles, selectedRoleId]);

  useEffect(() => {
    const role = roles.find((r) => r.id === selectedRoleId);
    if (role) {
      setCheckedIds(new Set(role.permissionIds));
    }
  }, [roles, selectedRoleId]);

  const grouped = useMemo(
    () =>
      permissions.reduce<Record<string, PermissionDto[]>>((acc, perm) => {
        acc[perm.module] = acc[perm.module] ?? [];
        acc[perm.module]!.push(perm);
        return acc;
      }, {}),
    [permissions]
  );

  const toggle = (permId: string) => {
    setCheckedIds((prev) => {
      const next = new Set(prev);
      if (next.has(permId)) next.delete(permId);
      else next.add(permId);
      return next;
    });
  };

  const handleSave = async () => {
    if (!selectedRoleId) return;
    setSaving(true);
    setMessage(null);
    setError(null);
    try {
      await rolesService.updateRolePermissions(selectedRoleId, Array.from(checkedIds));
      await queryClient.invalidateQueries({ queryKey: ['roles'] });
      setMessage(t('permissions.saved'));
    } catch (err) {
      if (err instanceof AxiosError) {
        setError(
          (err.response?.data as { message?: string } | undefined)?.message ??
            t('errors.generic')
        );
      } else {
        setError(t('errors.generic'));
      }
    } finally {
      setSaving(false);
    }
  };

  if (rolesLoading || permsLoading) {
    return <PageLoader />;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">{t('permissions.title')}</h1>
        <p className="text-sm text-slate-600">{t('permissions.subtitle')}</p>
      </div>

      {message ? <Alert variant="success">{message}</Alert> : null}
      {error ? <Alert variant="error">{error}</Alert> : null}

      <div className="space-y-6 rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <Select
            label={t('permissions.selectRole')}
            value={selectedRoleId}
            onChange={(e) => setSelectedRoleId(e.target.value)}
            className="w-auto min-w-[180px] font-medium"
            options={roles.map((role) => ({ value: role.id, label: role.name }))}
          />

          <Button onClick={handleSave} isLoading={saving}>
            {saving ? t('common.loading') : t('permissions.saveChanges')}
          </Button>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {Object.entries(grouped).map(([moduleName, modulePerms]) => (
            <div key={moduleName} className="rounded-lg border border-slate-200 p-4">
              <h2 className="mb-3 text-xs font-bold uppercase tracking-wide text-indigo-700">
                {moduleName}
              </h2>
              <div className="space-y-2">
                {modulePerms.map((perm) => (
                  <label
                    key={perm.id}
                    className="flex cursor-pointer items-start gap-2.5 text-sm"
                  >
                    <input
                      type="checkbox"
                      checked={checkedIds.has(perm.id)}
                      onChange={() => toggle(perm.id)}
                      className="mt-0.5 h-4 w-4 rounded border-slate-300 text-indigo-600"
                    />
                    <span>
                      <span className="block font-medium text-slate-800">{perm.name}</span>
                      {perm.description ? (
                        <span className="block text-xs text-slate-500">{perm.description}</span>
                      ) : null}
                    </span>
                  </label>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
