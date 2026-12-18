export type UserStatus = 'ACTIVE' | 'SUSPENDED' | 'DEACTIVATED';

export interface ActiveDirectGrantView {
  permissionCode: string;
  grantedByEmail: string | null;
  grantedAt: string | null;
  expiresAt: string | null;
}

export interface UserResponse {
  id: number;
  email: string;
  displayName: string;
  status: UserStatus;
  directRoles: string[];
  directPermissions: string[];
  activeDirectGrants: ActiveDirectGrantView[];
  effectivePermissions: string[];
  createdAt: string;
  updatedAt: string;
}

export interface AuthResponse {
  token: string;
  tokenType: string;
  userId: number;
  email: string;
  displayName: string;
  roles: string[];
  directPermissions: string[];
  effectivePermissions: string[];
}

export interface PermissionResponse {
  id: number;
  code: string;
  resource: string;
  action: string;
  description: string | null;
}

export interface RoleResponse {
  id: number;
  slug: string;
  name: string;
  description: string | null;
  systemRole: boolean;
  directPermissions: string[];
  parentRoles: string[];
  effectivePermissions: string[];
  createdAt: string;
}

export type AuditAction =
  | 'ROLES_ASSIGNED'
  | 'DIRECT_PERMISSION_GRANTED'
  | 'DIRECT_PERMISSION_REVOKED'
  | 'DIRECT_PERMISSION_EXPIRED'
  | 'DIRECT_PERMISSIONS_REPLACED';

export interface AuditLogResponse {
  id: number;
  occurredAt: string;
  actorEmail: string;
  targetUserId: number;
  targetEmail: string;
  action: AuditAction;
  detail: string | null;
  previousState: string | null;
  newState: string | null;
  reverted: boolean;
  revertedAt: string | null;
  revertedBy: string | null;
}

export interface ApiProblemDetail {
  status?: number;
  title?: string;
  detail?: string;
  requiresConfirmation?: boolean;
  sensitivePermissions?: string[];
  remediation?: string;
}
