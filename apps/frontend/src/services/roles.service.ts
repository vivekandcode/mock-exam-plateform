import type {
  ApiResponse,
  PermissionDto,
  RoleWithPermissionsDto,
} from '@mock-exam/shared-types';
import { apiClient } from './api';

export const rolesService = {
  async listRoles(): Promise<RoleWithPermissionsDto[]> {
    const { data } = await apiClient.get<ApiResponse<RoleWithPermissionsDto[]>>('/roles');
    return data.data ?? [];
  },

  async listPermissions(): Promise<PermissionDto[]> {
    const { data } = await apiClient.get<ApiResponse<PermissionDto[]>>('/roles/permissions');
    return data.data ?? [];
  },

  async updateRolePermissions(
    roleId: string,
    permissionIds: string[]
  ): Promise<RoleWithPermissionsDto> {
    const { data } = await apiClient.put<ApiResponse<RoleWithPermissionsDto>>(
      `/roles/${roleId}/permissions`,
      { permissionIds }
    );
    if (!data.data) throw new Error(data.message);
    return data.data;
  },
};
