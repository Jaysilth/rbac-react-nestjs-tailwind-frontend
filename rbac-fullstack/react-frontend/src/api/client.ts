import {
  ApiProblemDetail,
  AuditLogResponse,
  AuthResponse,
  PermissionResponse,
  RoleResponse,
  UserResponse,
  UserStatus,
} from '../types/rbac';

const API_BASE = import.meta.env.VITE_API_BASE_URL || '';

export class ApiError extends Error {
  status: number;
  problem: ApiProblemDetail;

  constructor(status: number, problem: ApiProblemDetail) {
    super(problem.detail || problem.title || `Request failed (${status})`);
    this.status = status;
    this.problem = problem;
  }
}

async function request<T>(
  path: string,
  options: {
    method?: string;
    token?: string | null;
    body?: unknown;
  } = {},
): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (options.token) {
    headers['Authorization'] = `Bearer ${options.token}`;
  }

  const res = await fetch(`${API_BASE}${path}`, {
    method: options.method || 'GET',
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });

  if (res.status === 204) {
    return undefined as T;
  }

  const text = await res.text();
  const data = text ? JSON.parse(text) : {};

  if (!res.ok) {
    throw new ApiError(res.status, data as ApiProblemDetail);
  }

  return data as T;
}

export const rbacApi = {
  login: (email: string, password: string) =>
    request<AuthResponse>('/api/auth/login', {
      method: 'POST',
      body: { email, password },
    }),

  me: (token: string) =>
    request<UserResponse>('/api/auth/me', { token }),

  listUsers: (token: string) =>
    request<UserResponse[]>('/api/users', { token }),

  createUser: (
    token: string,
    payload: {
      email: string;
      displayName: string;
      password: string;
      roleSlugs?: string[];
      permissionCodes?: string[];
      durationMinutes?: number;
      confirmSensitive?: boolean;
    },
  ) =>
    request<UserResponse>('/api/users', {
      method: 'POST',
      token,
      body: payload,
    }),

  updateUser: (token: string, id: number, payload: { displayName?: string; status?: UserStatus }) =>
    request<UserResponse>(`/api/users/${id}`, {
      method: 'PATCH',
      token,
      body: payload,
    }),

  assignRoles: (token: string, userId: number, roleSlugs: string[]) =>
    request<UserResponse>(`/api/users/${userId}/roles`, {
      method: 'PUT',
      token,
      body: { roleSlugs },
    }),

  grantDirectPermission: (
    token: string,
    userId: number,
    payload: {
      permissionCode: string;
      durationMinutes?: number;
      confirmSensitive?: boolean;
    },
  ) =>
    request<UserResponse>(`/api/users/${userId}/permissions`, {
      method: 'POST',
      token,
      body: payload,
    }),

  revokeDirectPermission: (token: string, userId: number, permissionCode: string) =>
    request<UserResponse>(`/api/users/${userId}/permissions/${encodeURIComponent(permissionCode)}`, {
      method: 'DELETE',
      token,
    }),

  deleteUser: (token: string, userId: number) =>
    request<void>(`/api/users/${userId}`, {
      method: 'DELETE',
      token,
    }),

  listRoles: (token: string) =>
    request<RoleResponse[]>('/api/rbac/roles', { token }),

  listPermissions: (token: string) =>
    request<PermissionResponse[]>('/api/rbac/permissions', { token }),

  createRole: (
    token: string,
    payload: {
      slug: string;
      name: string;
      description?: string;
      permissionCodes?: string[];
      parentRoleSlugs?: string[];
    },
  ) =>
    request<RoleResponse>('/api/rbac/roles', {
      method: 'POST',
      token,
      body: payload,
    }),

  listAuditLogs: (token: string, filters?: { actorEmail?: string; targetUserId?: string }) => {
    const query = new URLSearchParams();
    if (filters?.actorEmail) query.set('actorEmail', filters.actorEmail);
    if (filters?.targetUserId) query.set('targetUserId', filters.targetUserId);
    const qs = query.toString();
    return request<AuditLogResponse[]>(`/api/audit/logs${qs ? `?${qs}` : ''}`, { token });
  },

  revertAuditLog: (token: string, logId: number) =>
    request<AuditLogResponse>(`/api/audit/logs/${logId}/revert`, {
      method: 'POST',
      token,
    }),

  revertByActor: (token: string, actorEmail: string) =>
    request<AuditLogResponse[]>(`/api/audit/revert-by-actor?actorEmail=${encodeURIComponent(actorEmail)}`, {
      method: 'POST',
      token,
    }),
};
