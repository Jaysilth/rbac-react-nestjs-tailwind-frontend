import React, { useCallback, useEffect, useMemo, useState } from 'react';
import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import * as Tooltip from '@radix-ui/react-tooltip';
import { motion } from 'motion/react';
import { toast } from 'sonner';
import {
  Activity,
  Building2,
  CalendarDays,
  CheckCircle2,
  Clock,
  Eye,
  EyeOff,
  FolderKanban,
  KeyRound,
  LogOut,
  Moon,
  MoreHorizontal,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Sun,
  Trash2,
  UserCheck,
  UserPlus,
  Users,
} from 'lucide-react';
import { ApiError, rbacApi } from './api/client';
import { CountdownBadge } from './components/CountdownBadge';
import { NewUserModal } from './components/NewUserModal';
import { SensitiveWarningModal } from './components/SensitiveWarningModal';
import { cn, getInitials } from './lib/utils';
import {
  AuditLogResponse,
  PermissionResponse,
  RoleResponse,
  UserResponse,
  UserStatus,
} from './types/rbac';

const DEMO_ACCOUNTS = [
  { label: 'Admin (Alice)', email: 'admin@example.com', password: 'Admin123!' },
  { label: 'Manager (Bob)', email: 'manager@example.com', password: 'Manager123!' },
  { label: 'Viewer (Carol)', email: 'viewer@example.com', password: 'Viewer123!' },
  { label: 'Member (Dana)', email: 'member@example.com', password: 'Member123!' },
];

interface PermissionMeta {
  title: string;
  description: string;
  highRisk?: boolean;
}

const PERMISSION_META: Record<string, PermissionMeta> = {
  'users:read': {
    title: 'View Users',
    description: 'Browse user accounts, roles, and directory status.',
  },
  'users:create': {
    title: 'Create Users',
    description: 'Provision new user accounts and initial role assignments.',
  },
  'users:update': {
    title: 'Update Users',
    description: 'Edit account profiles or status flags.',
  },
  'users:delete': {
    title: 'Delete Users',
    description: 'Permanently remove user accounts from the directory.',
    highRisk: true,
  },
  'roles:read': {
    title: 'View Roles',
    description: 'Inspect role definitions, inheritance, and permission mappings.',
  },
  'roles:assign': {
    title: 'Assign Roles & Grants',
    description: 'Grant temporary direct permissions or change user role assignments.',
    highRisk: true,
  },
  'roles:manage': {
    title: 'Manage Roles & Policies',
    description: 'Create, modify, or delete roles and access control rules.',
    highRisk: true,
  },
  'ceo_room:enter': {
    title: 'Executive Room Access',
    description: 'Enter restricted executive workspace areas.',
  },
};

function getPermissionMeta(code: string): PermissionMeta {
  if (PERMISSION_META[code]) {
    return PERMISSION_META[code];
  }
  const [resource, action] = code.split(':');
  const cleanResource = resource
    ? resource.replace(/[_-]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())
    : code;
  const cleanAction = action
    ? action.replace(/[_-]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())
    : '';
  return {
    title: cleanAction ? `${cleanAction} ${cleanResource}` : cleanResource,
    description: 'Custom access capability',
    highRisk: ['roles:manage', 'roles:assign', 'users:delete'].includes(code),
  };
}

function formatUserRolesLabel(user: UserResponse, availableRoles: RoleResponse[]): string {
  if (!user.directRoles || user.directRoles.length === 0) {
    return 'No role';
  }
  const roleNames = user.directRoles.map((slug) => {
    const match = availableRoles.find((r) => r.slug === slug);
    if (match?.name) {
      return match.name;
    }
    return slug
      .replace(/[_-]+/g, ' ')
      .replace(/\b\w/g, (c) => c.toUpperCase());
  });
  return roleNames.join(', ');
}

function isTokenExpired(jwt: string | null): boolean {
  if (!jwt) return true;
  try {
    const payloadBase64 = jwt.split('.')[1];
    if (!payloadBase64) return true;
    const base64 = payloadBase64.replace(/-/g, '+').replace(/_/g, '/');
    const payload = JSON.parse(atob(base64));
    if (typeof payload.exp !== 'number') return false;
    return Date.now() >= payload.exp * 1000;
  } catch {
    return true;
  }
}

function splitPermissionResourceAction(
  rawCode: string,
  cleanTitle: string,
): { code: string; resource: string; action: string } {
  const slugify = (val: string) =>
    val
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '');

  const trimmedCode = rawCode.trim().toLowerCase();
  if (trimmedCode.includes(':')) {
    const [resPart, actPart] = trimmedCode.split(':');
    const resource = slugify(resPart) || 'workspace';
    const action = slugify(actPart) || 'access';
    return {
      code: `${resource}:${action}`,
      resource,
      action,
    };
  }

  if (trimmedCode) {
    const resource = slugify(trimmedCode) || 'workspace';
    return {
      code: `${resource}:access`,
      resource,
      action: 'access',
    };
  }

  const words = cleanTitle
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  if (words.length >= 2) {
    const action = slugify(words[0]) || 'access';
    const resource = slugify(words.slice(1).join('_')) || 'workspace';
    return {
      code: `${resource}:${action}`,
      resource,
      action,
    };
  }

  const fallbackRes = slugify(words[0] || 'workspace') || 'workspace';
  return {
    code: `${fallbackRes}:access`,
    resource: fallbackRes,
    action: 'access',
  };
}

function formatAuditActionLabel(action: string): string {
  return action
    .toLowerCase()
    .split('_')
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

function parseAuditDetail(detail: string): { summary: string; expiredText: string | null } {
  let expiredText: string | null = null;
  let cleaned = detail.replace(/\s*\(expiresAt=([^)]+)\)/g, (_match, isoStr: string) => {
    const parsed = new Date(isoStr.trim());
    expiredText = Number.isNaN(parsed.getTime())
      ? `expired ${isoStr.trim()}`
      : `expired ${parsed.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
    return '';
  });

  cleaned = cleaned.replace(
    /\[([a-z0-9_:-]+)\]|'([a-z0-9_:-]+)'/gi,
    (_m, bracketCode?: string, quoteCode?: string) => {
      const code = bracketCode || quoteCode || '';
      return getPermissionMeta(code).title;
    },
  );

  return { summary: cleaned.trim(), expiredText };
}

function filterUsersList(
  list: UserResponse[],
  query: string,
  status: 'ALL' | UserStatus,
): UserResponse[] {
  const q = query.trim().toLowerCase();
  return list.filter((u) => {
    const matchesStatus = status === 'ALL' || u.status === status;
    const matchesQuery =
      !q ||
      u.displayName.toLowerCase().includes(q) ||
      u.email.toLowerCase().includes(q) ||
      u.directRoles.some((r) => r.toLowerCase().includes(q));
    return matchesStatus && matchesQuery;
  });
}

function defaultExpiryDateInput(days = 7): string {
  const d = new Date(Date.now() + days * 24 * 60 * 60 * 1000);
  return d.toISOString().slice(0, 10);
}

function computeExpiryPayload(
  permanent: boolean,
  expiryDate: string,
  expiryDays: string,
): { durationMinutes?: number; label: string } {
  if (permanent) {
    return { label: 'Permanent' };
  }
  if (expiryDate) {
    const target = new Date(`${expiryDate}T23:59:59`);
    if (!Number.isNaN(target.getTime())) {
      const diffMs = Math.max(60_000, target.getTime() - Date.now());
      const days = Math.max(1, Math.ceil(diffMs / (24 * 60 * 60 * 1000)));
      return {
        durationMinutes: days * 1440,
        label: `${days}d (until ${expiryDate})`,
      };
    }
  }
  const parsedDays = Math.max(1, Number(expiryDays) || 7);
  return {
    durationMinutes: parsedDays * 1440,
    label: `${parsedDays} day${parsedDays === 1 ? '' : 's'}`,
  };
}

type AdminTabKey =
  | 'directory'
  | 'grants'
  | 'roles'
  | 'permissions'
  | 'audit'
  | 'profile';

type NonAdminTabKey = 'overview' | 'team' | 'grants' | 'roles-access' | 'profile';

type ThemeMode = 'dark' | 'light';
type CatalogViewMode = 'cards' | 'table';

const CATALOG_PAGE_SIZE = 10;

function paginateList<T>(items: T[], page: number, pageSize: number) {
  const totalItems = items.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const safePage = Math.min(Math.max(1, page), totalPages);
  const startIndex = (safePage - 1) * pageSize;
  const endIndex = Math.min(startIndex + pageSize, totalItems);
  return {
    items: items.slice(startIndex, endIndex),
    page: safePage,
    totalPages,
    totalItems,
    startIndex,
    endIndex,
  };
}

function ViewModeToggle({
  value,
  onChange,
}: {
  value: CatalogViewMode;
  onChange: (next: CatalogViewMode) => void;
}) {
  return (
    <div className="inline-flex rounded-full border border-border-hairline bg-subtle p-0.5 text-xs">
      <button
        type="button"
        onClick={() => onChange('cards')}
        className={cn(
          'rounded-full px-3 py-1 font-medium transition',
          value === 'cards'
            ? 'bg-panel text-brand shadow-sm'
            : 'text-ink-secondary hover:text-ink-primary',
        )}
      >
        Cards
      </button>
      <button
        type="button"
        onClick={() => onChange('table')}
        className={cn(
          'rounded-full px-3 py-1 font-medium transition',
          value === 'table'
            ? 'bg-panel text-brand shadow-sm'
            : 'text-ink-secondary hover:text-ink-primary',
        )}
      >
        Table
      </button>
    </div>
  );
}

function PaginationBar({
  page,
  totalPages,
  totalItems,
  startIndex,
  endIndex,
  onPageChange,
}: {
  page: number;
  totalPages: number;
  totalItems: number;
  startIndex: number;
  endIndex: number;
  onPageChange: (page: number) => void;
}) {
  if (totalItems === 0) return null;

  return (
    <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-border-hairline pt-3 text-xs text-ink-secondary">
      <div>
        Showing <span className="font-semibold text-ink-primary">{startIndex + 1}</span>–
        <span className="font-semibold text-ink-primary">{endIndex}</span> of{' '}
        <span className="font-semibold text-ink-primary">{totalItems}</span>
      </div>

      <div className="flex items-center gap-2">
        <button
          type="button"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
          className="rounded-full border border-border-hairline bg-subtle px-3 py-1 font-medium text-ink-primary disabled:opacity-40"
        >
          Prev
        </button>
        <span className="font-mono text-[11px]">
          {page} / {totalPages}
        </span>
        <button
          type="button"
          disabled={page >= totalPages}
          onClick={() => onPageChange(page + 1)}
          className="rounded-full border border-border-hairline bg-subtle px-3 py-1 font-medium text-ink-primary disabled:opacity-40"
        >
          Next
        </button>
      </div>
    </div>
  );
}

export function App() {
  const [theme, setTheme] = useState<ThemeMode>(() => {
    const saved = localStorage.getItem('rbac_theme');
    return saved === 'light' || saved === 'dark' ? saved : 'light';
  });

  useEffect(() => {
    localStorage.setItem('rbac_theme', theme);
    document.documentElement.classList.toggle('dark', theme === 'dark');
  }, [theme]);

  const isLight = theme === 'light';

  const [token, setToken] = useState<string | null>(() => {
    const saved = localStorage.getItem('rbac_jwt');
    if (saved && isTokenExpired(saved)) {
      localStorage.removeItem('rbac_jwt');
      return null;
    }
    return saved;
  });
  const [currentUser, setCurrentUser] = useState<UserResponse | null>(null);
  const [adminTab, setAdminTab] = useState<AdminTabKey>('directory');
  const [nonAdminTab, setNonAdminTab] = useState<NonAdminTabKey>('overview');

  // Login form state
  const [email, setEmail] = useState('admin@example.com');
  const [password, setPassword] = useState('Admin123!');
  const [showLoginPassword, setShowLoginPassword] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);

  // Data state
  const [users, setUsers] = useState<UserResponse[]>([]);
  const [roles, setRoles] = useState<RoleResponse[]>([]);
  const [permissions, setPermissions] = useState<PermissionResponse[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogResponse[]>([]);
  const [customPermMetaMap, setCustomPermMetaMap] = useState<Record<string, PermissionMeta>>({});
  const [loadingData, setLoadingData] = useState(false);

  // Search & status filters
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | UserStatus>('ALL');

  // Catalog view, filter & pagination state (fixed 10 per page)
  const [catalogViewMode, setCatalogViewMode] = useState<CatalogViewMode>('cards');
  const [rolesSearch, setRolesSearch] = useState('');
  const [rolesPage, setRolesPage] = useState(1);
  const [permsSearch, setPermsSearch] = useState('');
  const [permsRiskFilter, setPermsRiskFilter] = useState<'ALL' | 'SENSITIVE'>('ALL');
  const [permsPage, setPermsPage] = useState(1);
  const [rolePermSearch, setRolePermSearch] = useState('');
  const [rolePermPage, setRolePermPage] = useState(1);

  // Self-profile display name editing
  const [profileDisplayName, setProfileDisplayName] = useState('');
  const [editingProfileName, setEditingProfileName] = useState(false);
  const [savingProfileName, setSavingProfileName] = useState(false);

  useEffect(() => {
    if (currentUser) {
      setProfileDisplayName(currentUser.displayName);
    }
  }, [currentUser]);

  // Direct Grants state
  const [grantTargetUserId, setGrantTargetUserId] = useState<number | null>(null);
  const [grantPermCode, setGrantPermCode] = useState('users:read');
  const [grantPermanent, setGrantPermanent] = useState(false);
  const [grantExpiryDays, setGrantExpiryDays] = useState('7');
  const [grantExpiryDate, setGrantExpiryDate] = useState(() => defaultExpiryDateInput(7));
  const [submittingAction, setSubmittingAction] = useState(false);

  // Custom Role creation state
  const [newRoleSlug, setNewRoleSlug] = useState('');
  const [newRoleName, setNewRoleName] = useState('');
  const [newRoleDescription, setNewRoleDescription] = useState('');
  const [newRoleParentSlug, setNewRoleParentSlug] = useState('');
  const [newRoleSelectedPerms, setNewRoleSelectedPerms] = useState<string[]>(['users:read']);

  // Role Permissions assignment state
  const [selectedRoleSlugForPerms, setSelectedRoleSlugForPerms] = useState<string>('member');
  const [roleDraftPerms, setRoleDraftPerms] = useState<string[]>([]);

  // Custom Permission creation state
  const [newPermCode, setNewPermCode] = useState('');
  const [newPermName, setNewPermName] = useState('');
  const [newPermDescription, setNewPermDescription] = useState('');
  const [newPermHighRisk, setNewPermHighRisk] = useState(false);

  // Two-step delete confirmation
  const [confirmDeleteUserId, setConfirmDeleteUserId] = useState<number | null>(null);

  // High-severity 428 confirmation modal
  const [warningModal, setWarningModal] = useState<{
    open: boolean;
    userId: number;
    targetEmail: string;
    permissionCode: string;
    durationMinutes?: number;
    sensitivePermissions: string[];
    message: string;
  } | null>(null);

  const [showCreateUser, setShowCreateUser] = useState(false);
  const [auditActorFilter, setAuditActorFilter] = useState('');

  const resolvePermMeta = useCallback(
    (code: string): PermissionMeta => customPermMetaMap[code] || getPermissionMeta(code),
    [customPermMetaMap],
  );

  const availablePermissionCodes = useMemo(() => {
    if (permissions.length > 0) {
      return permissions.map((p) => p.code);
    }
    const merged = new Set<string>([
      ...Object.keys(PERMISSION_META),
      ...Object.keys(customPermMetaMap),
    ]);
    return Array.from(merged);
  }, [permissions, customPermMetaMap]);

  const filteredRoles = useMemo(() => {
    const q = rolesSearch.trim().toLowerCase();
    if (!q) return roles;
    return roles.filter(
      (r) =>
        r.name.toLowerCase().includes(q) ||
        r.slug.toLowerCase().includes(q) ||
        (r.description || '').toLowerCase().includes(q),
    );
  }, [roles, rolesSearch]);

  const pagedRoles = useMemo(
    () => paginateList(filteredRoles, rolesPage, CATALOG_PAGE_SIZE),
    [filteredRoles, rolesPage],
  );

  const filteredPermissionCodes = useMemo(() => {
    const q = permsSearch.trim().toLowerCase();
    return availablePermissionCodes.filter((code) => {
      const meta = resolvePermMeta(code);
      if (permsRiskFilter === 'SENSITIVE' && !meta.highRisk) return false;
      if (!q) return true;
      return (
        code.toLowerCase().includes(q) ||
        meta.title.toLowerCase().includes(q) ||
        meta.description.toLowerCase().includes(q)
      );
    });
  }, [availablePermissionCodes, permsSearch, permsRiskFilter, resolvePermMeta]);

  const pagedPermissionCodes = useMemo(
    () => paginateList(filteredPermissionCodes, permsPage, CATALOG_PAGE_SIZE),
    [filteredPermissionCodes, permsPage],
  );

  const filteredRolePermCodes = useMemo(() => {
    const q = rolePermSearch.trim().toLowerCase();
    if (!q) return availablePermissionCodes;
    return availablePermissionCodes.filter((code) => {
      const meta = resolvePermMeta(code);
      return code.toLowerCase().includes(q) || meta.title.toLowerCase().includes(q);
    });
  }, [availablePermissionCodes, rolePermSearch, resolvePermMeta]);

  const pagedRolePermCodes = useMemo(
    () => paginateList(filteredRolePermCodes, rolePermPage, CATALOG_PAGE_SIZE),
    [filteredRolePermCodes, rolePermPage],
  );

  const effectivePerms = useMemo(
    () => new Set(currentUser?.effectivePermissions || []),
    [currentUser],
  );
  const userRoles = useMemo(() => currentUser?.directRoles || [], [currentUser]);
  const isAdmin = useMemo(() => userRoles.includes('admin'), [userRoles]);

  const handleLogout = useCallback(() => {
    localStorage.removeItem('rbac_jwt');
    setToken(null);
    setCurrentUser(null);
    setUsers([]);
    setRoles([]);
    setPermissions([]);
    setAuditLogs([]);
    setConfirmDeleteUserId(null);
    setAdminTab('directory');
    setNonAdminTab('overview');
  }, []);

  useEffect(() => {
    if (!token) return;
    if (isTokenExpired(token)) {
      handleLogout();
      return;
    }

    const checkInterval = window.setInterval(() => {
      if (isTokenExpired(token)) {
        toast.error('Session expired due to inactivity. Please sign in again.');
        handleLogout();
      }
    }, 30_000);

    return () => window.clearInterval(checkInterval);
  }, [token, handleLogout]);

  const refreshAll = useCallback(async () => {
    if (!token) return;
    if (isTokenExpired(token)) {
      toast.error('Your session has expired. Please sign in again.');
      handleLogout();
      return;
    }
    setLoadingData(true);
    try {
      const me = await rbacApi.me(token);
      setCurrentUser(me);
      const permSet = new Set(me.effectivePermissions);
      const rolesList = me.directRoles || [];
      const adminFlag = rolesList.includes('admin');

      if (permSet.has('users:read')) {
        const userList = await rbacApi.listUsers(token);
        setUsers(userList);
        if (userList.length > 0 && grantTargetUserId === null) {
          setGrantTargetUserId(userList[0].id);
        }
      } else {
        setUsers([me]);
        setGrantTargetUserId(me.id);
      }

      const canInspectRolesOrGrants =
        permSet.has('roles:read') ||
        permSet.has('roles:manage') ||
        permSet.has('roles:assign');

      if (canInspectRolesOrGrants) {
        const [roleList, permList] = await Promise.all([
          rbacApi.listRoles(token).catch(() => []),
          rbacApi.listPermissions(token).catch(() => []),
        ]);
        setRoles(roleList);
        setPermissions(permList);
        if (roleList.length > 0) {
          const currentSelected =
            roleList.find((r) => r.slug === selectedRoleSlugForPerms) || roleList[0];
          setSelectedRoleSlugForPerms(currentSelected.slug);
          setRoleDraftPerms(currentSelected.effectivePermissions || []);
        }
      }

      if (adminFlag) {
        const logs = await rbacApi.listAuditLogs(
          token,
          auditActorFilter.trim() ? { actorEmail: auditActorFilter.trim() } : undefined,
        );
        setAuditLogs(logs);
      }
    } catch (err) {
      if (
        err instanceof ApiError &&
        (err.status === 401 || err.status === 403 || isTokenExpired(token))
      ) {
        toast.error('Your session has expired. Please sign in again.');
        handleLogout();
      } else {
        toast.error(err instanceof Error ? err.message : 'Failed to load workspace data');
      }
    } finally {
      setLoadingData(false);
    }
  }, [token, grantTargetUserId, auditActorFilter, selectedRoleSlugForPerms, handleLogout]);

  useEffect(() => {
    if (token) {
      refreshAll();
    }
  }, [token, refreshAll]);

  useEffect(() => {
    const found = roles.find((r) => r.slug === selectedRoleSlugForPerms);
    if (found) {
      setRoleDraftPerms(found.effectivePermissions || []);
    }
  }, [roles, selectedRoleSlugForPerms]);

  const filteredUsers = useMemo(
    () => filterUsersList(users, searchQuery, statusFilter),
    [users, searchQuery, statusFilter],
  );

  const selectedGrantUser = useMemo(
    () => users.find((u) => u.id === grantTargetUserId) || users[0] || null,
    [users, grantTargetUserId],
  );

  const selectedGrantMeta = useMemo(
    () => resolvePermMeta(grantPermCode),
    [resolvePermMeta, grantPermCode],
  );

  const kpiStats = useMemo(() => {
    const activeTimedGrants = users.reduce(
      (sum, u) => sum + u.activeDirectGrants.filter((g) => Boolean(g.expiresAt)).length,
      0,
    );
    const highRiskGrants = users.reduce(
      (sum, u) =>
        sum +
        u.activeDirectGrants.filter((g) => resolvePermMeta(g.permissionCode).highRisk).length,
      0,
    );
    return {
      totalAccounts: users.length,
      activeTimedGrants,
      highRiskGrants,
      recentAuditEvents: auditLogs.length,
    };
  }, [users, auditLogs, resolvePermMeta]);

  const formatLoginErrorMessage = (err: unknown): string => {
    const raw = err instanceof Error ? err.message : 'Login failed';
    const normalized = raw.toLowerCase();
    if (normalized.includes('suspended')) {
      return 'Dear user, your account has been suspended, contact admin.';
    }
    if (normalized.includes('deactivated')) {
      return 'Dear user, your account has been deactivated, contact admin.';
    }
    if (err instanceof ApiError && err.status === 403) {
      return 'Dear user, your account cannot sign in due to its current status, contact admin.';
    }
    return raw;
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthLoading(true);
    try {
      const res = await rbacApi.login(email, password);
      localStorage.setItem('rbac_jwt', res.token);
      setToken(res.token);
      toast.success('Signed in to Apptics Workspace.');
    } catch (err) {
      toast.error(formatLoginErrorMessage(err));
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSaveProfileDisplayName = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !currentUser) return;
    const trimmed = profileDisplayName.trim();
    if (!trimmed) {
      toast.error('Display name cannot be empty.');
      return;
    }
    if (trimmed === currentUser.displayName) {
      setEditingProfileName(false);
      return;
    }
    setSavingProfileName(true);
    try {
      await rbacApi.updateUser(token, currentUser.id, { displayName: trimmed });
      setEditingProfileName(false);
      toast.success('Updated your display name.');
      await refreshAll();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to update display name');
    } finally {
      setSavingProfileName(false);
    }
  };

  const handleUpdateUserStatus = async (target: UserResponse, nextStatus: UserStatus) => {
    if (!token || target.status === nextStatus) return;
    setSubmittingAction(true);
    try {
      await rbacApi.updateUser(token, target.id, { status: nextStatus });

      if (
        (nextStatus === 'SUSPENDED' || nextStatus === 'DEACTIVATED') &&
        target.activeDirectGrants.length > 0
      ) {
        await Promise.allSettled(
          target.activeDirectGrants.map((grant) =>
            rbacApi.revokeDirectPermission(token, target.id, grant.permissionCode),
          ),
        );
        toast.success(
          `Updated ${target.displayName} to ${nextStatus} and revoked ${target.activeDirectGrants.length} direct grant(s).`,
        );
      } else {
        toast.success(`Updated ${target.displayName} status to ${nextStatus}.`);
      }

      await refreshAll();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to update user status');
    } finally {
      setSubmittingAction(false);
    }
  };

  const handleDeleteUser = async (user: UserResponse) => {
    if (!token) return;
    setSubmittingAction(true);
    try {
      await rbacApi.deleteUser(token, user.id);
      setConfirmDeleteUserId(null);
      toast.success(`Removed account ${user.email}.`);
      if (grantTargetUserId === user.id) {
        setGrantTargetUserId(null);
      }
      await refreshAll();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to delete user');
    } finally {
      setSubmittingAction(false);
    }
  };

  const handleGrantDirectPermission = async (confirmSensitive = false) => {
    if (!token || !selectedGrantUser) return;
    setSubmittingAction(true);
    const expiryInfo = computeExpiryPayload(grantPermanent, grantExpiryDate, grantExpiryDays);
    const permLabel = resolvePermMeta(grantPermCode).title;

    try {
      await rbacApi.grantDirectPermission(token, selectedGrantUser.id, {
        permissionCode: grantPermCode,
        durationMinutes: expiryInfo.durationMinutes,
        confirmSensitive,
      });
      setWarningModal(null);
      toast.success(
        `Granted "${permLabel}" to ${selectedGrantUser.displayName} (${expiryInfo.label}).`,
      );
      await refreshAll();
    } catch (err) {
      if (err instanceof ApiError && err.status === 428 && err.problem.requiresConfirmation) {
        setWarningModal({
          open: true,
          userId: selectedGrantUser.id,
          targetEmail: selectedGrantUser.email,
          permissionCode: grantPermCode,
          durationMinutes: expiryInfo.durationMinutes,
          sensitivePermissions: err.problem.sensitivePermissions || [grantPermCode],
          message: err.problem.detail || err.message,
        });
      } else {
        setWarningModal(null);
        toast.error(err instanceof Error ? err.message : 'Failed to grant direct permission');
      }
    } finally {
      setSubmittingAction(false);
    }
  };

  const handleRevokePermission = async (userId: number, permissionCode: string) => {
    if (!token) return;
    setSubmittingAction(true);
    const permLabel = resolvePermMeta(permissionCode).title;
    try {
      await rbacApi.revokeDirectPermission(token, userId, permissionCode);
      toast.success(`Revoked "${permLabel}".`);
      await refreshAll();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to revoke permission');
    } finally {
      setSubmittingAction(false);
    }
  };

  const handleCreateUser = async (payload: {
    email: string;
    displayName: string;
    password: string;
    roleSlug: string;
  }) => {
    if (!token) return;
    setSubmittingAction(true);
    try {
      const created = await rbacApi.createUser(token, {
        email: payload.email,
        displayName: payload.displayName,
        password: payload.password,
        roleSlugs: [payload.roleSlug],
      });
      setShowCreateUser(false);
      setGrantTargetUserId(created.id);
      toast.success(`Created account for ${payload.displayName}.`);
      await refreshAll();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to create user');
    } finally {
      setSubmittingAction(false);
    }
  };

  const handleCreateCustomRole = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    const cleanName = newRoleName.trim();
    const cleanSlug =
      newRoleSlug.trim() ||
      cleanName
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '_')
        .replace(/^_+|_+$/g, '');
    if (!cleanName || !cleanSlug) {
      toast.error('Please provide a role name.');
      return;
    }

    setSubmittingAction(true);
    try {
      const parentList = newRoleParentSlug ? [newRoleParentSlug] : [];
      const parentObj = roles.find((r) => r.slug === newRoleParentSlug);
      const mergedPerms = Array.from(
        new Set([...(parentObj?.effectivePermissions || []), ...newRoleSelectedPerms]),
      );

      const res = await fetch('/api/rbac/roles', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          slug: cleanSlug,
          name: cleanName,
          description: newRoleDescription.trim() || `Custom role for ${cleanName}`,
          parentRoleSlugs: parentList,
          permissionCodes: mergedPerms,
        }),
      });

      const data = await res.json().catch(() => null);
      if (!res.ok) {
        throw new Error(data?.detail || data?.message || `Failed to create role (${res.status})`);
      }

      if (parentObj && typeof data?.id === 'number') {
        await fetch(`/api/rbac/roles/${data.id}/parents`, {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ parentRoleSlugs: parentList }),
        }).catch(() => null);
      }

      setNewRoleName('');
      setNewRoleSlug('');
      setNewRoleDescription('');
      setNewRoleParentSlug('');
      setNewRoleSelectedPerms(['users:read']);
      await refreshAll();
      setSelectedRoleSlugForPerms(data?.slug || cleanSlug);
      toast.success(`Created role "${cleanName}".`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to create custom role');
    } finally {
      setSubmittingAction(false);
    }
  };

  const handleSaveRolePermissions = async () => {
    if (!token || !selectedRoleSlugForPerms) return;
    const targetRole = roles.find((r) => r.slug === selectedRoleSlugForPerms);
    if (!targetRole) return;

    setSubmittingAction(true);
    try {
      const res = await fetch(`/api/rbac/roles/${targetRole.id}/permissions`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ permissionCodes: roleDraftPerms }),
      });

      const data = await res.json().catch(() => null);
      if (!res.ok) {
        throw new Error(
          data?.detail || data?.message || `Failed to save role permissions (${res.status})`,
        );
      }

      await refreshAll();
      toast.success(`Saved permissions for ${targetRole.name}.`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to save role permissions');
    } finally {
      setSubmittingAction(false);
    }
  };

  const handleCreateCustomPermission = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    const cleanTitle =
      newPermName.trim() || (newPermCode.trim() ? getPermissionMeta(newPermCode.trim()).title : '');

    if (!newPermCode.trim() && !cleanTitle) {
      toast.error('Please enter a permission name or key.');
      return;
    }

    const { code, resource, action } = splitPermissionResourceAction(newPermCode, cleanTitle);

    setSubmittingAction(true);
    try {
      const descriptionText = newPermDescription.trim() || 'Custom workspace permission.';
      const meta: PermissionMeta = {
        title: cleanTitle,
        description: descriptionText,
        highRisk: newPermHighRisk,
      };

      const res = await fetch('/api/rbac/permissions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          resource,
          action,
          code,
          name: cleanTitle,
          description: descriptionText,
          highRisk: newPermHighRisk,
        }),
      });

      const data = await res.json().catch(() => null);
      if (!res.ok) {
        const fieldErrors =
          data?.errors && typeof data.errors === 'object'
            ? Object.values(data.errors).join(', ')
            : '';
        throw new Error(
          fieldErrors || data?.detail || data?.message || `Failed to create permission (${res.status})`,
        );
      }

      setCustomPermMetaMap((prev) => ({ ...prev, [code]: meta }));
      setGrantPermCode(code);
      setNewPermCode('');
      setNewPermName('');
      setNewPermDescription('');
      setNewPermHighRisk(false);
      await refreshAll();
      toast.success(`Added permission "${cleanTitle}".`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to create permission');
    } finally {
      setSubmittingAction(false);
    }
  };

  const handleRevertLog = async (logId: number) => {
    if (!token) return;
    setSubmittingAction(true);
    try {
      await rbacApi.revertAuditLog(token, logId);
      toast.success(`Reverted audit log #${logId}.`);
      await refreshAll();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to revert audit entry');
    } finally {
      setSubmittingAction(false);
    }
  };

  const handleRevertAllByActor = async () => {
    if (!token || !auditActorFilter.trim()) return;
    setSubmittingAction(true);
    try {
      const reverted = await rbacApi.revertByActor(token, auditActorFilter.trim());
      toast.success(
        `Reverted ${reverted.length} action(s) performed by ${auditActorFilter.trim()}.`,
      );
      await refreshAll();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to revert actor changes');
    } finally {
      setSubmittingAction(false);
    }
  };

  const toggleTheme = () => {
    setTheme((prev) => {
      const next: ThemeMode = prev === 'dark' ? 'light' : 'dark';
      document.documentElement.classList.toggle('dark', next === 'dark');
      return next;
    });
  };

  const renderPermissionPill = (code: string, compact = false) => {
    const meta = resolvePermMeta(code);
    return (
      <Tooltip.Root key={code} delayDuration={150}>
        <Tooltip.Trigger asChild>
          <span
            className={cn(
              'inline-flex cursor-default items-center gap-1.5 rounded-full border border-border-hairline bg-brand-soft font-medium text-brand transition',
              compact ? 'px-2.5 py-0.5 text-[11px]' : 'px-3 py-1 text-xs',
            )}
          >
            <span>{meta.title}</span>
            {meta.highRisk && (
              <span className="rounded-full border border-emerald-500/35 bg-mint-soft px-1.5 py-0.2 text-[10px] font-semibold text-mint">
                Sensitive
              </span>
            )}
          </span>
        </Tooltip.Trigger>
        <Tooltip.Portal>
          <Tooltip.Content
            side="top"
            sideOffset={6}
            className="z-50 max-w-xs rounded-xl border border-border-hairline bg-panel px-3 py-2 text-xs text-ink-primary shadow-xl"
          >
            <div className="font-semibold">{meta.title}</div>
            <p className="mt-1 text-ink-secondary">{meta.description}</p>
            <Tooltip.Arrow className="fill-panel" />
          </Tooltip.Content>
        </Tooltip.Portal>
      </Tooltip.Root>
    );
  };

  const renderStatusPill = (status: UserStatus) => {
    const dotClass =
      status === 'ACTIVE'
        ? 'bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.75)]'
        : status === 'SUSPENDED'
          ? 'bg-amber-500 shadow-[0_0_8px_rgba(245,158,11,0.7)]'
          : 'bg-rose-500 shadow-[0_0_8px_rgba(244,63,94,0.7)]';

    const badgeClass =
      status === 'ACTIVE'
        ? 'border-emerald-500/30 bg-mint-soft text-mint'
        : status === 'SUSPENDED'
          ? 'border-amber-500/35 bg-amber-500/12 text-amber-700 dark:text-amber-300'
          : 'border-rose-500/35 bg-rose-500/12 text-rose-700 dark:text-rose-300';

    return (
      <span
        className={cn(
          'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-mono text-[11px] font-semibold',
          badgeClass,
        )}
      >
        <span className={cn('h-1.5 w-1.5 rounded-full', dotClass)} />
        {status}
      </span>
    );
  };

  const renderUserProfilePanel = (profileUser: UserResponse) => (
    <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
      <div className="rounded-2xl border border-border-hairline bg-panel p-6">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold">Account Profile</h2>
            <p className="mt-1 text-xs text-ink-secondary">
              Personal identity, role assignment, and account status.
            </p>
          </div>
          {isAdmin && adminTab === 'profile' && (
            <button
              type="button"
              onClick={() => setAdminTab('directory')}
              className="rounded-full border border-border-hairline bg-subtle px-3.5 py-1.5 text-xs font-medium text-ink-primary transition hover:bg-brand-soft hover:text-brand"
            >
              Back to Directory
            </button>
          )}
        </div>

        <dl className="mt-4 space-y-3 text-sm">
          <div className="rounded-xl border border-border-hairline bg-subtle px-4 py-2.5">
            <div className="flex items-center justify-between gap-2">
              <dt className="text-ink-secondary">Display Name</dt>
              {!editingProfileName ? (
                <div className="flex items-center gap-2.5">
                  <dd className="font-semibold text-ink-primary">{profileUser.displayName}</dd>
                  {currentUser && profileUser.id === currentUser.id && (
                    <button
                      type="button"
                      onClick={() => {
                        setProfileDisplayName(profileUser.displayName);
                        setEditingProfileName(true);
                      }}
                      className="rounded-full border border-border-hairline bg-panel px-2.5 py-0.5 text-[11px] font-semibold text-ink-primary transition hover:border-brand hover:text-brand"
                    >
                      Edit
                    </button>
                  )}
                </div>
              ) : (
                <form
                  onSubmit={handleSaveProfileDisplayName}
                  className="flex flex-wrap items-center justify-end gap-1.5"
                >
                  <input
                    type="text"
                    value={profileDisplayName}
                    onChange={(e) => setProfileDisplayName(e.target.value)}
                    aria-label="Display name"
                    className="rounded-full border border-border-hairline bg-panel px-3 py-1 text-xs font-medium text-ink-primary focus:border-brand focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={savingProfileName}
                    className="rounded-full bg-brand px-3 py-1 text-[11px] font-semibold text-white transition hover:opacity-90 disabled:opacity-50"
                  >
                    {savingProfileName ? 'Saving...' : 'Save'}
                  </button>
                  <button
                    type="button"
                    disabled={savingProfileName}
                    onClick={() => {
                      setProfileDisplayName(profileUser.displayName);
                      setEditingProfileName(false);
                    }}
                    className="rounded-full border border-border-hairline bg-panel px-2.5 py-1 text-[11px] font-medium text-ink-secondary transition hover:text-ink-primary"
                  >
                    Cancel
                  </button>
                </form>
              )}
            </div>
          </div>

          <div className="flex justify-between rounded-xl border border-border-hairline bg-subtle px-4 py-2.5">
            <dt className="text-ink-secondary">Email</dt>
            <dd className="font-mono text-xs text-ink-primary">{profileUser.email}</dd>
          </div>
          <div className="flex justify-between rounded-xl border border-border-hairline bg-subtle px-4 py-2.5">
            <dt className="text-ink-secondary">Account Status</dt>
            <dd>{renderStatusPill(profileUser.status)}</dd>
          </div>
          <div className="flex justify-between rounded-xl border border-border-hairline bg-subtle px-4 py-2.5">
            <dt className="text-ink-secondary">Assigned Role</dt>
            <dd className="font-mono text-xs font-semibold text-brand">
              {profileUser.directRoles.join(', ')}
            </dd>
          </div>
        </dl>
      </div>

      <div className="rounded-2xl border border-border-hairline bg-panel p-6">
        <h2 className="text-base font-bold">Active Direct Access</h2>
        <p className="mt-1 text-xs text-ink-secondary">
          Direct permissions currently active on this account.
        </p>

        <div className="mt-4 space-y-2.5">
          {profileUser.activeDirectGrants.length === 0 ? (
            <div className="rounded-xl border border-border-hairline bg-subtle p-4 text-xs text-ink-secondary">
              No active direct access grants on this account.
            </div>
          ) : (
            profileUser.activeDirectGrants.map((g) => (
              <div
                key={g.permissionCode}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border-hairline bg-subtle px-4 py-3"
              >
                <div className="text-xs font-semibold text-ink-primary">
                  {resolvePermMeta(g.permissionCode).title}
                </div>
                {profileUser.status === 'ACTIVE' ? (
                  <CountdownBadge expiresAt={g.expiresAt} onExpired={refreshAll} />
                ) : (
                  <span className="rounded-full border border-border-hairline bg-panel px-2.5 py-0.5 text-[10px] font-medium text-ink-secondary">
                    {profileUser.status === 'SUSPENDED' ? 'Suspended' : 'Deactivated'}
                  </span>
                )}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );

  if (!token) {
    return (
      <Tooltip.Provider>
        <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-canvas p-4 text-ink-primary">
          <div
            aria-hidden="true"
            className={cn(
              'pointer-events-none absolute -top-32 left-1/2 h-96 w-[44rem] -translate-x-1/2 rounded-full blur-3xl',
              isLight
                ? 'bg-gradient-to-r from-sky-200/75 via-blue-100/80 to-emerald-100/75'
                : 'bg-gradient-to-r from-blue-900/25 via-indigo-900/20 to-emerald-900/20',
            )}
          />

          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.24 }}
            className="relative w-full max-w-md rounded-2xl border border-border-hairline bg-panel p-8 shadow-xl"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-soft text-brand">
                  <ShieldCheck className="h-7 w-7" />
                </div>
                <div>
                  <span className="inline-flex items-center rounded-full bg-brand-soft px-2.5 py-0.5 text-[11px] font-semibold text-brand">
                    Apptics RBAC
                  </span>
                  <h1 className="mt-1 text-xl font-bold">Workspace Sign In</h1>
                  <p className="text-xs text-ink-secondary">Sign in to access your workspace</p>
                </div>
              </div>

              <button
                type="button"
                onClick={toggleTheme}
                title={isLight ? 'Switch to dark mode' : 'Switch to light mode'}
                aria-label="Toggle color theme"
                className="inline-flex items-center gap-1.5 rounded-full border border-border-hairline bg-subtle px-3 py-2 text-xs font-medium text-ink-primary transition hover:border-brand"
              >
                {isLight ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4 text-mint" />}
                <span>{isLight ? 'Dark' : 'Light'}</span>
              </button>
            </div>

            <form onSubmit={handleLogin} className="mt-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-ink-secondary">Email</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-border-hairline bg-subtle px-3.5 py-2.5 text-sm text-ink-primary focus:border-brand focus:bg-panel focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-ink-secondary">Password</label>
                <div className="relative mt-1">
                  <input
                    type={showLoginPassword ? 'text' : 'password'}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full rounded-xl border border-border-hairline bg-subtle py-2.5 pl-3.5 pr-10 text-sm text-ink-primary focus:border-brand focus:bg-panel focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowLoginPassword((prev) => !prev)}
                    title={showLoginPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2.5 top-2.5 rounded-lg p-1 text-ink-secondary hover:text-ink-primary"
                  >
                    {showLoginPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={authLoading}
                className="w-full rounded-full bg-brand py-2.5 text-sm font-semibold text-white transition hover:opacity-90 disabled:opacity-50"
              >
                {authLoading ? 'Signing in...' : 'Sign In'}
              </button>
            </form>

            <div className="mt-6 border-t border-border-hairline pt-4">
              <p className="mb-2 text-xs font-semibold text-ink-secondary">
                Quick-Fill Demo Accounts:
              </p>
              <div className="grid grid-cols-2 gap-2">
                {DEMO_ACCOUNTS.map((acc) => (
                  <button
                    key={acc.email}
                    type="button"
                    onClick={() => {
                      setEmail(acc.email);
                      setPassword(acc.password);
                    }}
                    className="rounded-xl border border-border-hairline bg-subtle px-3 py-2 text-left text-xs text-ink-primary transition hover:border-brand hover:bg-brand-soft"
                  >
                    <div className="font-semibold">{acc.label}</div>
                    <div className="truncate text-[11px] text-ink-secondary">{acc.email}</div>
                  </button>
                ))}
              </div>
            </div>
          </motion.div>
        </div>
      </Tooltip.Provider>
    );
  }

  if (!isAdmin && currentUser) {
    const canViewUsers = effectivePerms.has('users:read');
    const canCreateUsers = effectivePerms.has('users:create');
    const canUpdateUsers = effectivePerms.has('users:update');
    const canManageGrants = effectivePerms.has('roles:assign');
    const canManageRoles = effectivePerms.has('roles:manage');
    const primaryRoleLabel =
      userRoles.length > 0 ? formatUserRolesLabel(currentUser, roles) : 'Team Member';

    const nonAdminNav: Array<{ key: NonAdminTabKey; label: string; icon: React.ReactNode }> = [
      { key: 'overview', label: 'My Workspace', icon: <Building2 className="h-4 w-4" /> },
      ...(canViewUsers
        ? [{ key: 'team' as const, label: 'Team Directory', icon: <Users className="h-4 w-4" /> }]
        : []),
      ...(canManageGrants
        ? [
            {
              key: 'grants' as const,
              label: 'Direct Grants',
              icon: <CalendarDays className="h-4 w-4" />,
            },
          ]
        : []),
      ...(canManageRoles
        ? [
            {
              key: 'roles-access' as const,
              label: 'Roles & Permissions',
              icon: <KeyRound className="h-4 w-4" />,
            },
          ]
        : []),
      { key: 'profile', label: 'Account Profile', icon: <UserCheck className="h-4 w-4" /> },
    ];

    const activeNonAdminTab: NonAdminTabKey = nonAdminNav.some((item) => item.key === nonAdminTab)
      ? nonAdminTab
      : 'overview';

    return (
      <Tooltip.Provider>
        <div className="min-h-screen bg-canvas text-ink-primary">
          <aside className="fixed inset-y-0 left-0 z-30 flex w-60 flex-col justify-between border-r border-border-hairline bg-panel p-4">
            <div className="space-y-6">
              <div className="flex items-center gap-2.5 px-2">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-soft text-brand">
                  <FolderKanban className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <div className="truncate text-sm font-bold text-ink-primary">Apptics Hub</div>
                  <div className="truncate text-[11px] text-ink-secondary">{primaryRoleLabel}</div>
                </div>
              </div>

              <nav className="space-y-1">
                <div className="px-2.5 pb-1.5 text-[10px] font-semibold uppercase tracking-wider text-ink-secondary">
                  Navigation
                </div>
                {nonAdminNav.map((item) => {
                  const active = activeNonAdminTab === item.key;
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => setNonAdminTab(item.key)}
                      className={cn(
                        'relative flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-semibold transition',
                        active
                          ? 'text-brand'
                          : 'text-ink-secondary hover:bg-subtle hover:text-ink-primary',
                      )}
                    >
                      {active && (
                        <motion.span
                          layoutId="nonAdminSidebarPill"
                          transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                          className="absolute inset-0 -z-0 rounded-xl bg-brand-soft"
                        />
                      )}
                      <span className="relative z-10">{item.icon}</span>
                      <span className="relative z-10 truncate">{item.label}</span>
                    </button>
                  );
                })}
              </nav>
            </div>

            <div className="space-y-2.5 border-t border-border-hairline pt-3">
              <button
                type="button"
                onClick={() => setNonAdminTab('profile')}
                className="flex w-full items-center gap-2.5 rounded-xl border border-border-hairline bg-subtle p-2.5 text-left transition hover:border-brand"
              >
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-blue-600 to-emerald-500 text-xs font-bold text-white">
                  {getInitials(currentUser.displayName)}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-xs font-semibold text-ink-primary">
                    {currentUser.displayName}
                  </div>
                  <div className="truncate text-[11px] text-ink-secondary">{primaryRoleLabel}</div>
                </div>
              </button>

              <button
                type="button"
                onClick={handleLogout}
                className="flex w-full items-center justify-center gap-1.5 rounded-full border border-border-hairline bg-panel px-3 py-1.5 text-xs font-medium text-ink-secondary transition hover:border-rose-400 hover:text-rose-600 dark:hover:text-rose-300"
              >
                <LogOut className="h-3.5 w-3.5" />
                Sign Out
              </button>
            </div>
          </aside>

          <div className="flex min-h-screen flex-1 flex-col pl-60">
            <header className="sticky top-0 z-20 flex flex-wrap items-center justify-between gap-4 border-b border-border-hairline bg-panel/90 px-6 py-3.5 backdrop-blur-md">
              <div>
                <h1 className="text-lg font-bold">Welcome back, {currentUser.displayName}</h1>
                <p className="text-xs text-ink-secondary">
                  Manage your workspace based on your active role permissions.
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={toggleTheme}
                  title={isLight ? 'Switch to dark mode' : 'Switch to light mode'}
                  aria-label="Toggle color theme"
                  className="inline-flex items-center gap-1.5 rounded-full border border-border-hairline bg-subtle px-3 py-2 text-xs font-medium text-ink-primary transition hover:border-brand"
                >
                  {isLight ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4 text-mint" />}
                  <span className="hidden sm:inline">{isLight ? 'Dark' : 'Light'}</span>
                </button>
                <button
                  type="button"
                  onClick={refreshAll}
                  disabled={loadingData}
                  title="Refresh"
                  className="rounded-full border border-border-hairline bg-subtle p-2 text-ink-primary transition hover:border-brand"
                >
                  <RefreshCw className={cn('h-4 w-4', loadingData && 'animate-spin')} />
                </button>
              </div>
            </header>

            <main className="mx-auto w-full max-w-6xl flex-1 space-y-6 p-6">
              {activeNonAdminTab === 'overview' && (
                <>
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                    <div className="rounded-2xl border border-border-hairline bg-panel p-4">
                      <div className="text-xs font-medium text-ink-secondary">Account Status</div>
                      <div className="mt-2">{renderStatusPill(currentUser.status)}</div>
                    </div>
                    <div className="rounded-2xl border border-border-hairline bg-panel p-4">
                      <div className="text-xs font-medium text-ink-secondary">Workspace Role</div>
                      <div className="mt-2 text-sm font-bold text-brand">{primaryRoleLabel}</div>
                    </div>
                    <div className="rounded-2xl border border-border-hairline bg-panel p-4">
                      <div className="text-xs font-medium text-ink-secondary">
                        Active Direct Grants
                      </div>
                      <div className="mt-2 font-mono text-2xl font-bold text-ink-primary">
                        {currentUser.activeDirectGrants.length}
                      </div>
                    </div>
                  </div>

                  <div className="rounded-2xl border border-border-hairline bg-panel p-6">
                    <h2 className="text-base font-bold">Effective Permissions</h2>
                    <p className="mt-1 text-xs text-ink-secondary">
                      Permissions currently active for your account via your assigned role and grants.
                    </p>
                    <div className="mt-4 flex flex-wrap gap-2">
                      {currentUser.effectivePermissions.length === 0 ? (
                        <span className="text-xs text-ink-secondary">
                          No active permissions assigned.
                        </span>
                      ) : (
                        currentUser.effectivePermissions.map((code) => renderPermissionPill(code))
                      )}
                    </div>
                  </div>

                  {renderUserProfilePanel(currentUser)}
                </>
              )}

              {activeNonAdminTab === 'team' && canViewUsers && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h2 className="text-base font-bold">Team Directory</h2>
                      <p className="text-xs text-ink-secondary">
                        Showing {filteredUsers.length} team member(s)
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <div className="relative">
                        <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-ink-secondary" />
                        <input
                          type="text"
                          placeholder="Search people..."
                          value={searchQuery}
                          onChange={(e) => setSearchQuery(e.target.value)}
                          className="rounded-full border border-border-hairline bg-panel py-2 pl-8 pr-3.5 text-xs text-ink-primary focus:border-brand focus:outline-none"
                        />
                      </div>
                      {canCreateUsers && (
                        <button
                          type="button"
                          onClick={() => setShowCreateUser(true)}
                          className="inline-flex items-center gap-1.5 rounded-full bg-brand px-4 py-2 text-xs font-semibold text-white transition hover:opacity-90"
                        >
                          <UserPlus className="h-4 w-4" />
                          Add Member
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="max-h-[520px] overflow-auto rounded-2xl border border-border-hairline bg-panel">
                    <table className="w-full text-left text-sm">
                      <thead className="sticky top-0 z-10 border-b border-border-hairline bg-panel text-[11px] font-semibold uppercase tracking-wider text-ink-secondary">
                        <tr>
                          <th className="px-4 py-3">Member</th>
                          <th className="px-4 py-3">Status</th>
                          <th className="px-4 py-3">Role</th>
                          {canUpdateUsers && <th className="px-4 py-3 text-right">Status Action</th>}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border-hairline">
                        {filteredUsers.map((u) => (
                          <tr key={u.id} className="hover:bg-subtle">
                            <td className="px-4 py-3.5">
                              <div className="flex items-center gap-3">
                                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-blue-600 to-emerald-500 text-xs font-bold text-white">
                                  {getInitials(u.displayName)}
                                </div>
                                <div>
                                  <div className="font-semibold text-ink-primary">
                                    {u.displayName}
                                  </div>
                                  <div className="text-xs text-ink-secondary">{u.email}</div>
                                </div>
                              </div>
                            </td>
                            <td className="px-4 py-3.5">{renderStatusPill(u.status)}</td>
                            <td className="px-4 py-3.5 text-xs font-medium text-ink-secondary">
                              {formatUserRolesLabel(u, roles)}
                            </td>
                            {canUpdateUsers && (
                              <td className="px-4 py-3.5 text-right">
                                {u.id === currentUser.id ? (
                                  <span className="text-xs text-ink-secondary">—</span>
                                ) : (
                                  <select
                                    disabled={submittingAction}
                                    value={u.status}
                                    onChange={(e) =>
                                      handleUpdateUserStatus(u, e.target.value as UserStatus)
                                    }
                                    className="rounded-full border border-border-hairline bg-subtle px-3 py-1 font-mono text-xs text-ink-primary focus:border-brand focus:outline-none"
                                  >
                                    <option value="ACTIVE">ACTIVE</option>
                                    <option value="SUSPENDED">SUSPENDED</option>
                                    <option value="DEACTIVATED">DEACTIVATED</option>
                                  </select>
                                )}
                              </td>
                            )}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {activeNonAdminTab === 'grants' && canManageGrants && (
                <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                  <div className="rounded-2xl border border-border-hairline bg-panel p-6 lg:sticky lg:top-20 lg:col-span-5 lg:self-start">
                    <h2 className="text-base font-bold">Grant Direct Permission</h2>
                    <p className="mt-1 text-xs text-ink-secondary">
                      Select an account, choose a permission, and set expiration.
                    </p>
                    <div className="mt-4 space-y-4 text-xs">
                      <div>
                        <label className="block font-semibold text-ink-secondary">Target User</label>
                        <select
                          value={selectedGrantUser?.id ?? ''}
                          onChange={(e) => setGrantTargetUserId(Number(e.target.value))}
                          className="mt-1 w-full rounded-xl border border-border-hairline bg-subtle px-3.5 py-2 text-sm text-ink-primary focus:border-brand focus:outline-none"
                        >
                          {users.map((u) => (
                            <option key={u.id} value={u.id}>
                              {u.displayName} — {formatUserRolesLabel(u, roles)}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block font-semibold text-ink-secondary">Permission</label>
                        <select
                          value={grantPermCode}
                          onChange={(e) => setGrantPermCode(e.target.value)}
                          className="mt-1 w-full rounded-xl border border-border-hairline bg-subtle px-3.5 py-2 text-sm text-ink-primary focus:border-brand focus:outline-none"
                        >
                          {availablePermissionCodes.map((code) => (
                            <option key={code} value={code}>
                              {resolvePermMeta(code).title}
                            </option>
                          ))}
                        </select>
                      </div>
                      <label className="flex items-center justify-between rounded-xl border border-border-hairline bg-subtle px-3.5 py-2.5">
                        <span>Permanent (no expiry)</span>
                        <input
                          type="checkbox"
                          checked={grantPermanent}
                          onChange={(e) => setGrantPermanent(e.target.checked)}
                          className="h-4 w-4 accent-brand"
                        />
                      </label>
                      {!grantPermanent && (
                        <div className="grid grid-cols-2 gap-3">
                          <input
                            type="date"
                            value={grantExpiryDate}
                            onChange={(e) => setGrantExpiryDate(e.target.value)}
                            className="rounded-xl border border-border-hairline bg-subtle px-3 py-2 text-xs text-ink-primary"
                          />
                          <input
                            type="number"
                            min={1}
                            value={grantExpiryDays}
                            onChange={(e) => setGrantExpiryDays(e.target.value)}
                            className="rounded-xl border border-border-hairline bg-subtle px-3 py-2 text-xs text-ink-primary"
                          />
                        </div>
                      )}
                      <button
                        type="button"
                        disabled={submittingAction || !selectedGrantUser}
                        onClick={() => handleGrantDirectPermission(false)}
                        className="inline-flex w-full items-center justify-center gap-1.5 rounded-full bg-brand px-4 py-2.5 text-xs font-semibold text-white transition hover:opacity-90 disabled:opacity-50"
                      >
                        <Plus className="h-4 w-4" />
                        Grant Direct Permission
                      </button>
                    </div>
                  </div>

                  <div className="rounded-2xl border border-border-hairline bg-panel p-6 lg:col-span-7">
                    <h2 className="text-base font-bold">Active Direct Grants</h2>
                    <div className="mt-4 max-h-[520px] space-y-3 overflow-y-auto pr-1">
                      {users.flatMap((u) =>
                        u.activeDirectGrants.map((g) => ({ user: u, grant: g })),
                      ).length === 0 ? (
                        <div className="rounded-xl border border-border-hairline bg-subtle p-6 text-xs text-ink-secondary">
                          No active direct permission grants.
                        </div>
                      ) : (
                        users.flatMap((u) =>
                          u.activeDirectGrants.map((g) => (
                            <div
                              key={`${u.id}-${g.permissionCode}`}
                              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border-hairline bg-subtle px-4 py-3"
                            >
                              <div>
                                <div className="text-xs font-semibold text-ink-primary">
                                  {resolvePermMeta(g.permissionCode).title}
                                </div>
                                <div className="text-xs text-ink-secondary">
                                  {u.displayName} ({u.email})
                                </div>
                              </div>
                              <div className="flex items-center gap-2">
                                {u.status === 'ACTIVE' ? (
                                  <CountdownBadge expiresAt={g.expiresAt} onExpired={refreshAll} />
                                ) : (
                                  <span className="rounded-full border border-border-hairline bg-panel px-2.5 py-0.5 text-[10px] font-medium text-ink-secondary">
                                    {u.status === 'SUSPENDED' ? 'Suspended' : 'Deactivated'}
                                  </span>
                                )}
                                <button
                                  type="button"
                                  disabled={submittingAction}
                                  onClick={() => handleRevokePermission(u.id, g.permissionCode)}
                                  className="rounded-full border border-rose-500/35 bg-rose-500/10 px-3 py-1 text-[11px] font-semibold text-rose-600 transition hover:bg-rose-500/20 dark:text-rose-300"
                                >
                                  Revoke
                                </button>
                              </div>
                            </div>
                          )),
                        )
                      )}
                    </div>
                  </div>
                </div>
              )}

              {activeNonAdminTab === 'roles-access' && canManageRoles && (
                <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                  <form
                    onSubmit={handleCreateCustomRole}
                    className="space-y-4 rounded-2xl border border-border-hairline bg-panel p-6 lg:col-span-5"
                  >
                    <h2 className="text-base font-bold">Create Custom Role</h2>
                    <div className="space-y-3 text-xs">
                      <div>
                        <label className="block font-semibold text-ink-secondary">Role Name</label>
                        <input
                          type="text"
                          required
                          placeholder="e.g. Support Lead"
                          value={newRoleName}
                          onChange={(e) => setNewRoleName(e.target.value)}
                          className="mt-1 w-full rounded-xl border border-border-hairline bg-subtle px-3.5 py-2 text-sm text-ink-primary focus:border-brand focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="block font-semibold text-ink-secondary">Description</label>
                        <input
                          type="text"
                          placeholder="Role summary"
                          value={newRoleDescription}
                          onChange={(e) => setNewRoleDescription(e.target.value)}
                          className="mt-1 w-full rounded-xl border border-border-hairline bg-subtle px-3.5 py-2 text-xs text-ink-primary focus:border-brand focus:outline-none"
                        />
                      </div>
                    </div>
                    <button
                      type="submit"
                      disabled={submittingAction}
                      className="inline-flex w-full items-center justify-center gap-1.5 rounded-full bg-brand px-4 py-2.5 text-xs font-semibold text-white transition hover:opacity-90 disabled:opacity-50"
                    >
                      <Plus className="h-4 w-4" />
                      Create Role
                    </button>
                  </form>

                  <div className="rounded-2xl border border-border-hairline bg-panel p-6 lg:col-span-7">
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border-hairline pb-4">
                      <div>
                        <h2 className="text-base font-bold">Assign Role Permissions</h2>
                        <p className="text-xs text-ink-secondary">
                          Select a role and save its permissions.
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={submittingAction || !selectedRoleSlugForPerms}
                        onClick={handleSaveRolePermissions}
                        className="inline-flex items-center gap-1.5 rounded-full bg-brand px-4 py-2 text-xs font-semibold text-white transition hover:opacity-90 disabled:opacity-50"
                      >
                        <CheckCircle2 className="h-4 w-4" />
                        Save Role Permissions
                      </button>
                    </div>

                    <div className="mt-4">
                      <select
                        value={selectedRoleSlugForPerms}
                        onChange={(e) => setSelectedRoleSlugForPerms(e.target.value)}
                        className="mb-4 w-full rounded-xl border border-border-hairline bg-subtle px-3.5 py-2 text-xs text-ink-primary focus:border-brand focus:outline-none"
                      >
                        {roles.map((r) => (
                          <option key={r.slug} value={r.slug}>
                            {r.name} ({r.slug})
                          </option>
                        ))}
                      </select>

                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        {availablePermissionCodes.map((code) => {
                          const checked = roleDraftPerms.includes(code);
                          return (
                            <label
                              key={code}
                              className="flex cursor-pointer items-center justify-between rounded-xl border border-border-hairline bg-subtle px-3.5 py-2.5 text-xs"
                            >
                              <span className="font-medium text-ink-primary">
                                {resolvePermMeta(code).title}
                              </span>
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={(e) =>
                                  setRoleDraftPerms((prev) =>
                                    e.target.checked
                                      ? [...prev, code]
                                      : prev.filter((item) => item !== code),
                                  )
                                }
                                className="h-4 w-4 accent-brand"
                              />
                            </label>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {activeNonAdminTab === 'profile' && renderUserProfilePanel(currentUser)}
            </main>
          </div>

          <NewUserModal
            isOpen={showCreateUser}
            roles={roles}
            submitting={submittingAction}
            onClose={() => setShowCreateUser(false)}
            onCreate={handleCreateUser}
          />

          {warningModal && (
            <SensitiveWarningModal
              isOpen={warningModal.open}
              targetEmail={warningModal.targetEmail}
              sensitivePermissions={warningModal.sensitivePermissions}
              warningMessage={warningModal.message}
              durationMinutes={warningModal.durationMinutes}
              submitting={submittingAction}
              onCancel={() => setWarningModal(null)}
              onConfirm={() => handleGrantDirectPermission(true)}
            />
          )}
        </div>
      </Tooltip.Provider>
    );
  }

  const adminNavItems: Array<{ key: AdminTabKey; label: string; icon: React.ReactNode }> = [
    { key: 'directory', label: 'Directory', icon: <Users className="h-4 w-4" /> },
    { key: 'grants', label: 'Direct Grants', icon: <CalendarDays className="h-4 w-4" /> },
    { key: 'roles', label: 'Roles', icon: <KeyRound className="h-4 w-4" /> },
    { key: 'permissions', label: 'Permissions', icon: <Shield className="h-4 w-4" /> },
    { key: 'audit', label: 'Audit Trail', icon: <Activity className="h-4 w-4" /> },
    { key: 'profile', label: 'Account Profile', icon: <UserCheck className="h-4 w-4" /> },
  ];

  const activeRoleForPerms =
    roles.find((r) => r.slug === selectedRoleSlugForPerms) || roles[0] || null;

  return (
    <Tooltip.Provider>
      <div className="min-h-screen bg-canvas text-ink-primary">
        <aside className="fixed inset-y-0 left-0 z-30 flex w-60 flex-col justify-between border-r border-border-hairline bg-panel p-4">
          <div className="space-y-6">
            <div className="flex items-center gap-2.5 px-2">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-soft text-brand">
                <Shield className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <div className="truncate text-sm font-bold text-ink-primary">RBAC Console</div>
                <div className="truncate text-[11px] text-ink-secondary">Administrator</div>
              </div>
            </div>

            <nav className="space-y-1">
              <div className="px-2.5 pb-1.5 text-[10px] font-semibold uppercase tracking-wider text-ink-secondary">
                Workspace
              </div>
              {adminNavItems.map((item) => {
                const active = adminTab === item.key;
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => setAdminTab(item.key)}
                    className={cn(
                      'relative flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-semibold transition',
                      active
                        ? 'text-brand'
                        : 'text-ink-secondary hover:bg-subtle hover:text-ink-primary',
                    )}
                  >
                    {active && (
                      <motion.span
                        layoutId="adminSidebarActivePill"
                        transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                        className="absolute inset-0 -z-0 rounded-xl bg-brand-soft"
                      />
                    )}
                    <span className="relative z-10">{item.icon}</span>
                    <span className="relative z-10 truncate">{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </div>

          {currentUser && (
            <div className="space-y-2.5 border-t border-border-hairline pt-3">
              <button
                type="button"
                onClick={() => setAdminTab('profile')}
                className="flex w-full items-center gap-2.5 rounded-xl border border-border-hairline bg-subtle p-2.5 text-left transition hover:border-brand"
              >
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-blue-600 to-emerald-500 text-xs font-bold text-white">
                  {getInitials(currentUser.displayName)}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-xs font-semibold text-ink-primary">
                    {currentUser.displayName}
                  </div>
                  <div className="truncate font-mono text-[10px] text-brand">
                    {currentUser.directRoles.join(', ')}
                  </div>
                </div>
              </button>

              <button
                type="button"
                onClick={handleLogout}
                className="flex w-full items-center justify-center gap-1.5 rounded-full border border-border-hairline bg-panel px-3 py-1.5 text-xs font-medium text-ink-secondary transition hover:border-rose-400 hover:text-rose-600 dark:hover:text-rose-300"
              >
                <LogOut className="h-3.5 w-3.5" />
                Sign Out
              </button>
            </div>
          )}
        </aside>

        <div className="flex min-h-screen flex-1 flex-col pl-60">
          <header className="sticky top-0 z-20 flex flex-wrap items-center justify-between gap-4 border-b border-border-hairline bg-panel/90 px-6 py-3.5 backdrop-blur-md">
            <div>
              <h1 className="text-lg font-bold">
                {adminTab === 'directory' && 'Directory Accounts'}
                {adminTab === 'grants' && 'Direct Permission Grants (Day & Date Expiry)'}
                {adminTab === 'roles' && 'Roles & Permissions Matrix'}
                {adminTab === 'permissions' && 'Permissions Catalog & Creation'}
                {adminTab === 'audit' && 'Audit Trail & Rollback'}
                {adminTab === 'profile' && 'Account Profile'}
              </h1>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={toggleTheme}
                title={isLight ? 'Switch to dark mode' : 'Switch to light mode'}
                aria-label="Toggle color theme"
                className="inline-flex items-center gap-1.5 rounded-full border border-border-hairline bg-subtle px-3 py-2 text-xs font-medium text-ink-primary transition hover:border-brand"
              >
                {isLight ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4 text-mint" />}
                <span className="hidden sm:inline">{isLight ? 'Dark' : 'Light'}</span>
              </button>

              <button
                type="button"
                onClick={refreshAll}
                disabled={loadingData}
                title="Refresh"
                className="rounded-full border border-border-hairline bg-subtle p-2 text-ink-primary transition hover:border-brand"
              >
                <RefreshCw className={cn('h-4 w-4', loadingData && 'animate-spin')} />
              </button>
            </div>
          </header>

          <main className="mx-auto w-full max-w-7xl flex-1 space-y-6 p-6">
            {adminTab === 'directory' && (
              <>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                  <div className="rounded-2xl border border-border-hairline bg-panel p-4">
                    <div className="flex items-center justify-between text-xs font-medium text-ink-secondary">
                      <span>Total Accounts</span>
                      <Users className="h-4 w-4 text-brand" />
                    </div>
                    <div className="mt-2 font-mono text-2xl font-bold text-ink-primary">
                      {kpiStats.totalAccounts}
                    </div>
                  </div>

                  <div className="rounded-2xl border border-border-hairline bg-panel p-4">
                    <div className="flex items-center justify-between text-xs font-medium text-ink-secondary">
                      <span>Active Timed Grants</span>
                      <Clock className="h-4 w-4 text-mint" />
                    </div>
                    <div className="mt-2 font-mono text-2xl font-bold text-ink-primary">
                      {kpiStats.activeTimedGrants}
                    </div>
                  </div>

                  <div className="rounded-2xl border border-border-hairline bg-panel p-4">
                    <div className="flex items-center justify-between text-xs font-medium text-ink-secondary">
                      <span>High-Risk Grants</span>
                      <ShieldAlert className="h-4 w-4 text-amber-500" />
                    </div>
                    <div className="mt-2 font-mono text-2xl font-bold text-ink-primary">
                      {kpiStats.highRiskGrants}
                    </div>
                  </div>

                  <div className="rounded-2xl border border-border-hairline bg-panel p-4">
                    <div className="flex items-center justify-between text-xs font-medium text-ink-secondary">
                      <span>Recent Audit Events</span>
                      <Activity className="h-4 w-4 text-brand" />
                    </div>
                    <div className="mt-2 font-mono text-2xl font-bold text-ink-primary">
                      {kpiStats.recentAuditEvents}
                    </div>
                  </div>
                </div>

                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h2 className="text-base font-bold">Directory Accounts</h2>
                      <p className="text-xs text-ink-secondary">
                        Showing {filteredUsers.length} of {users.length} account(s)
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <div className="relative">
                        <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-ink-secondary" />
                        <input
                          type="text"
                          placeholder="Search accounts..."
                          value={searchQuery}
                          onChange={(e) => setSearchQuery(e.target.value)}
                          className="rounded-full border border-border-hairline bg-panel py-2 pl-8 pr-3.5 text-xs text-ink-primary focus:border-brand focus:outline-none"
                        />
                      </div>
                      <select
                        value={statusFilter}
                        onChange={(e) => setStatusFilter(e.target.value as 'ALL' | UserStatus)}
                        className="rounded-full border border-border-hairline bg-panel px-3.5 py-2 text-xs text-ink-primary focus:border-brand focus:outline-none"
                      >
                        <option value="ALL">All statuses</option>
                        <option value="ACTIVE">ACTIVE</option>
                        <option value="SUSPENDED">SUSPENDED</option>
                        <option value="DEACTIVATED">DEACTIVATED</option>
                      </select>
                      {effectivePerms.has('users:create') && (
                        <button
                          type="button"
                          onClick={() => setShowCreateUser(true)}
                          className="inline-flex items-center gap-1.5 rounded-full bg-brand px-4 py-2 text-xs font-semibold text-white transition hover:opacity-90"
                        >
                          <UserPlus className="h-4 w-4" />
                          New User
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="overflow-hidden rounded-2xl border border-border-hairline bg-panel">
                    <table className="w-full text-left text-sm">
                      <thead className="border-b border-border-hairline bg-subtle text-[11px] font-semibold uppercase tracking-wider text-ink-secondary">
                        <tr>
                          <th className="px-4 py-3">User</th>
                          <th className="px-4 py-3">Status</th>
                          <th className="px-4 py-3">Roles</th>
                          <th className="px-4 py-3">Direct Grants</th>
                          <th className="px-4 py-3 text-right">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border-hairline">
                        {filteredUsers.map((u) => {
                          const isConfirmingThisDelete = confirmDeleteUserId === u.id;
                          return (
                            <tr key={u.id} className="hover:bg-subtle">
                              <td className="px-4 py-3.5">
                                <div className="flex items-center gap-3">
                                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-blue-600 to-emerald-500 text-xs font-bold text-white">
                                    {getInitials(u.displayName)}
                                  </div>
                                  <div>
                                    <div className="font-semibold text-ink-primary">
                                      {u.displayName}
                                    </div>
                                    <div className="text-xs text-ink-secondary">{u.email}</div>
                                  </div>
                                </div>
                              </td>
                              <td className="px-4 py-3.5">{renderStatusPill(u.status)}</td>
                              <td className="px-4 py-3.5">
                                <div className="flex flex-wrap gap-1">
                                  {u.directRoles.map((r) => (
                                    <span
                                      key={r}
                                      className="rounded-full border border-border-hairline bg-brand-soft px-2.5 py-0.5 font-mono text-[11px] font-medium text-brand"
                                    >
                                      {r}
                                    </span>
                                  ))}
                                </div>
                              </td>
                              <td className="px-4 py-3.5">
                                {u.activeDirectGrants.length === 0 ? (
                                  <span className="text-xs text-ink-secondary">None</span>
                                ) : (
                                  <div className="space-y-1.5">
                                    {u.activeDirectGrants.map((g) => (
                                      <div
                                        key={g.permissionCode}
                                        className="flex flex-wrap items-center gap-1.5"
                                      >
                                        {renderPermissionPill(g.permissionCode, true)}
                                        {u.status === 'ACTIVE' ? (
                                          <CountdownBadge
                                            expiresAt={g.expiresAt}
                                            onExpired={refreshAll}
                                          />
                                        ) : (
                                          <span className="rounded-full border border-border-hairline bg-subtle px-2 py-0.5 text-[10px] font-medium text-ink-secondary">
                                            {u.status === 'SUSPENDED' ? 'Suspended' : 'Deactivated'}
                                          </span>
                                        )}
                                        {effectivePerms.has('roles:assign') && (
                                          <button
                                            type="button"
                                            onClick={() =>
                                              handleRevokePermission(u.id, g.permissionCode)
                                            }
                                            className="rounded-full px-2 py-0.5 text-[11px] font-medium text-rose-600 transition hover:bg-rose-500/10 dark:text-rose-300"
                                          >
                                            Revoke
                                          </button>
                                        )}
                                      </div>
                                    ))}
                                  </div>
                                )}
                              </td>
                              <td className="px-4 py-3.5 text-right">
                                {isConfirmingThisDelete ? (
                                  <div className="inline-flex items-center gap-1">
                                    <button
                                      type="button"
                                      disabled={submittingAction}
                                      onClick={() => handleDeleteUser(u)}
                                      className="rounded-full bg-rose-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-rose-500"
                                    >
                                      Confirm
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setConfirmDeleteUserId(null)}
                                      className="rounded-full border border-border-hairline bg-panel px-2.5 py-1 text-[11px] text-ink-secondary"
                                    >
                                      Cancel
                                    </button>
                                  </div>
                                ) : (
                                  <DropdownMenu.Root>
                                    <DropdownMenu.Trigger asChild>
                                      <button
                                        type="button"
                                        aria-label={`Actions for ${u.email}`}
                                        className="rounded-full p-1.5 text-ink-secondary transition hover:bg-subtle hover:text-ink-primary"
                                      >
                                        <MoreHorizontal className="h-4 w-4" />
                                      </button>
                                    </DropdownMenu.Trigger>
                                    <DropdownMenu.Portal>
                                      <DropdownMenu.Content
                                        align="end"
                                        sideOffset={4}
                                        className="z-40 w-48 rounded-xl border border-border-hairline bg-panel p-1.5 text-xs text-ink-primary shadow-xl"
                                      >
                                        <DropdownMenu.Item
                                          onSelect={() => {
                                            setGrantTargetUserId(u.id);
                                            setAdminTab('grants');
                                          }}
                                          className="cursor-pointer rounded-lg px-2.5 py-1.5 font-medium outline-none hover:bg-subtle"
                                        >
                                          Manage direct grants
                                        </DropdownMenu.Item>
                                        {effectivePerms.has('users:update') &&
                                          u.id !== currentUser?.id && (
                                            <>
                                              <DropdownMenu.Separator className="my-1 h-px bg-border-hairline" />
                                              {(
                                                ['ACTIVE', 'SUSPENDED', 'DEACTIVATED'] as UserStatus[]
                                              ).map((st) => (
                                                <DropdownMenu.Item
                                                  key={st}
                                                  disabled={u.status === st || submittingAction}
                                                  onSelect={() => handleUpdateUserStatus(u, st)}
                                                  className="cursor-pointer rounded-lg px-2.5 py-1.5 font-mono text-[11px] outline-none hover:bg-subtle disabled:opacity-40"
                                                >
                                                  Set {st}
                                                </DropdownMenu.Item>
                                              ))}
                                            </>
                                          )}
                                        {effectivePerms.has('users:delete') &&
                                          u.id !== currentUser?.id && (
                                            <>
                                              <DropdownMenu.Separator className="my-1 h-px bg-border-hairline" />
                                              <DropdownMenu.Item
                                                onSelect={() => setConfirmDeleteUserId(u.id)}
                                                className="flex cursor-pointer items-center gap-1.5 rounded-lg px-2.5 py-1.5 font-medium text-rose-600 outline-none hover:bg-rose-500/10 dark:text-rose-300"
                                              >
                                                <Trash2 className="h-3.5 w-3.5" />
                                                Delete Account
                                              </DropdownMenu.Item>
                                            </>
                                          )}
                                      </DropdownMenu.Content>
                                    </DropdownMenu.Portal>
                                  </DropdownMenu.Root>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              </>
            )}

            {adminTab === 'grants' && (
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                <div className="rounded-2xl border border-border-hairline bg-panel p-6 lg:sticky lg:top-20 lg:col-span-5 lg:self-start">
                  <h2 className="text-base font-bold">Grant Direct Permission</h2>
                  <div className="mt-4 space-y-4 text-xs">
                    <div>
                      <label className="block font-semibold text-ink-secondary">Target User</label>
                      <select
                        value={selectedGrantUser?.id ?? ''}
                        onChange={(e) => setGrantTargetUserId(Number(e.target.value))}
                        className="mt-1 w-full rounded-xl border border-border-hairline bg-subtle px-3.5 py-2 text-sm text-ink-primary focus:border-brand focus:outline-none"
                      >
                        {users.map((u) => (
                          <option key={u.id} value={u.id}>
                            {u.displayName} — {formatUserRolesLabel(u, roles)}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block font-semibold text-ink-secondary">Permission</label>
                      <select
                        value={grantPermCode}
                        onChange={(e) => setGrantPermCode(e.target.value)}
                        className="mt-1 w-full rounded-xl border border-border-hairline bg-subtle px-3.5 py-2 text-sm text-ink-primary focus:border-brand focus:outline-none"
                      >
                        {availablePermissionCodes.map((code) => (
                          <option key={code} value={code}>
                            {resolvePermMeta(code).title}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="rounded-xl border border-brand/25 bg-brand-soft/60 p-3.5">
                      <div className="font-semibold text-brand">{selectedGrantMeta.title}</div>
                      <p className="mt-1 text-ink-secondary">{selectedGrantMeta.description}</p>
                    </div>
                    <label className="flex items-center justify-between rounded-xl border border-border-hairline bg-subtle px-3.5 py-2.5">
                      <span>Permanent (no expiry)</span>
                      <input
                        type="checkbox"
                        checked={grantPermanent}
                        onChange={(e) => setGrantPermanent(e.target.checked)}
                        className="h-4 w-4 accent-brand"
                      />
                    </label>
                    {!grantPermanent && (
                      <div className="grid grid-cols-2 gap-3">
                        <input
                          type="date"
                          value={grantExpiryDate}
                          onChange={(e) => setGrantExpiryDate(e.target.value)}
                          className="rounded-xl border border-border-hairline bg-subtle px-3 py-2 text-xs text-ink-primary"
                        />
                        <input
                          type="number"
                          min={1}
                          value={grantExpiryDays}
                          onChange={(e) => setGrantExpiryDays(e.target.value)}
                          className="rounded-xl border border-border-hairline bg-subtle px-3 py-2 text-xs text-ink-primary"
                        />
                      </div>
                    )}
                    <button
                      type="button"
                      disabled={submittingAction || !selectedGrantUser}
                      onClick={() => handleGrantDirectPermission(false)}
                      className="inline-flex w-full items-center justify-center gap-1.5 rounded-full bg-brand px-4 py-2.5 text-xs font-semibold text-white"
                    >
                      <Plus className="h-4 w-4" />
                      Grant Direct Permission
                    </button>
                  </div>
                </div>

                <div className="rounded-2xl border border-border-hairline bg-panel p-6 lg:col-span-7">
                  <h2 className="text-base font-bold">Active Direct Grants Across Accounts</h2>
                  <div className="mt-4 max-h-[520px] space-y-3 overflow-y-auto pr-1">
                    {users.flatMap((u) =>
                      u.activeDirectGrants.map((g) => (
                        <div
                          key={`${u.id}-${g.permissionCode}`}
                          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border-hairline bg-subtle px-4 py-3"
                        >
                          <div>
                            <div className="text-xs font-semibold text-ink-primary">
                              {resolvePermMeta(g.permissionCode).title}
                            </div>
                            <div className="text-xs text-ink-secondary">
                              {u.displayName} ({u.email})
                            </div>
                          </div>
                          <div className="flex items-center gap-2">
                            {u.status === 'ACTIVE' ? (
                              <CountdownBadge expiresAt={g.expiresAt} onExpired={refreshAll} />
                            ) : (
                              <span className="rounded-full border border-border-hairline bg-panel px-2.5 py-0.5 text-[10px] font-medium text-ink-secondary">
                                {u.status === 'SUSPENDED' ? 'Suspended' : 'Deactivated'}
                              </span>
                            )}
                            <button
                              type="button"
                              disabled={submittingAction}
                              onClick={() => handleRevokePermission(u.id, g.permissionCode)}
                              className="rounded-full border border-rose-500/35 bg-rose-500/10 px-3 py-1 text-[11px] font-semibold text-rose-600"
                            >
                              Revoke
                            </button>
                          </div>
                        </div>
                      )),
                    )}
                  </div>
                </div>
              </div>
            )}

            {adminTab === 'roles' && (
              <div className="space-y-6">
                <form
                  onSubmit={handleCreateCustomRole}
                  className="rounded-2xl border border-border-hairline bg-panel p-6"
                >
                  <div className="mb-4">
                    <h2 className="text-base font-bold">Create Custom Role</h2>
                    <p className="text-xs text-ink-secondary">
                      Define a new role, optional slug, parent inheritance, and summary.
                    </p>
                  </div>
                  <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-5">
                    <input
                      type="text"
                      required
                      placeholder="Role Name"
                      value={newRoleName}
                      onChange={(e) => setNewRoleName(e.target.value)}
                      className="rounded-xl border border-border-hairline bg-subtle px-3.5 py-2 text-sm"
                    />
                    <input
                      type="text"
                      placeholder="Role Slug (optional)"
                      value={newRoleSlug}
                      onChange={(e) => setNewRoleSlug(e.target.value)}
                      className="rounded-xl border border-border-hairline bg-subtle px-3.5 py-2 font-mono text-xs"
                    />
                    <input
                      type="text"
                      placeholder="Description"
                      value={newRoleDescription}
                      onChange={(e) => setNewRoleDescription(e.target.value)}
                      className="rounded-xl border border-border-hairline bg-subtle px-3.5 py-2 text-xs"
                    />
                    <select
                      value={newRoleParentSlug}
                      onChange={(e) => setNewRoleParentSlug(e.target.value)}
                      className="rounded-xl border border-border-hairline bg-subtle px-3.5 py-2 text-xs"
                    >
                      <option value="">No parent role</option>
                      {roles.map((r) => (
                        <option key={r.slug} value={r.slug}>
                          {r.name} ({r.slug})
                        </option>
                      ))}
                    </select>
                    <button
                      type="submit"
                      disabled={submittingAction}
                      className="rounded-full bg-brand px-4 py-2.5 text-xs font-semibold text-white transition hover:opacity-90 disabled:opacity-50"
                    >
                      Create Role
                    </button>
                  </div>
                </form>

                <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                  <div className="rounded-2xl border border-border-hairline bg-panel p-5 lg:col-span-5">
                    <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                      <input
                        type="text"
                        placeholder="Search roles..."
                        value={rolesSearch}
                        onChange={(e) => {
                          setRolesSearch(e.target.value);
                          setRolesPage(1);
                        }}
                        className="rounded-full border border-border-hairline bg-subtle px-3.5 py-1.5 text-xs"
                      />
                      <ViewModeToggle
                        value={catalogViewMode}
                        onChange={(mode) => {
                          setCatalogViewMode(mode);
                          setRolesPage(1);
                          setRolePermPage(1);
                        }}
                      />
                    </div>

                    {catalogViewMode === 'cards' ? (
                      <div className="max-h-[480px] space-y-3 overflow-auto rounded-xl border border-border-hairline p-3">
                        {pagedRoles.items.map((role) => {
                          const isSelected = role.slug === selectedRoleSlugForPerms;
                          return (
                            <button
                              key={role.id}
                              type="button"
                              onClick={() => {
                                setSelectedRoleSlugForPerms(role.slug);
                                setRolePermPage(1);
                              }}
                              className={cn(
                                'w-full rounded-2xl border p-4 text-left transition-all duration-200 ease-out hover:-translate-y-0.5 hover:shadow-md',
                                isSelected
                                  ? 'border-brand bg-brand-soft/80 shadow-sm'
                                  : 'border-border-hairline bg-subtle/50 hover:border-brand/50 hover:bg-panel',
                              )}
                            >
                              <div className="flex items-center justify-between gap-2">
                                <h3 className="font-bold text-ink-primary">{role.name}</h3>
                                <span className="rounded-full bg-panel px-2.5 py-0.5 font-mono text-[11px] text-brand">
                                  {role.effectivePermissions.length} perms
                                </span>
                              </div>
                              <div className="mt-1 font-mono text-[11px] text-ink-secondary">
                                {role.slug}
                              </div>
                              <p className="mt-1.5 text-xs text-ink-secondary">
                                {role.description}
                              </p>
                            </button>
                          );
                        })}
                      </div>
                    ) : (
                      <div className="max-h-[480px] overflow-auto rounded-xl border border-border-hairline">
                        <table className="w-full text-left text-xs">
                          <thead className="sticky top-0 z-10 border-b border-border-hairline bg-panel text-[11px] uppercase text-ink-secondary">
                            <tr>
                              <th className="px-3.5 py-2.5">Role</th>
                              <th className="px-3.5 py-2.5 text-center">Perms</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-border-hairline">
                            {pagedRoles.items.map((role) => {
                              const isSelected = role.slug === selectedRoleSlugForPerms;
                              return (
                                <tr
                                  key={role.id}
                                  onClick={() => {
                                    setSelectedRoleSlugForPerms(role.slug);
                                    setRolePermPage(1);
                                  }}
                                  className={cn(
                                    'cursor-pointer transition',
                                    isSelected ? 'bg-brand-soft/75' : 'hover:bg-subtle/60',
                                  )}
                                >
                                  <td className="px-3.5 py-2.5">
                                    <div className="font-semibold text-ink-primary">{role.name}</div>
                                    <div className="font-mono text-[11px] text-brand">
                                      {role.slug}
                                    </div>
                                  </td>
                                  <td className="px-3.5 py-2.5 text-center font-mono">
                                    {role.effectivePermissions.length}
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    )}

                    <PaginationBar {...pagedRoles} onPageChange={setRolesPage} />
                  </div>

                  <div className="rounded-2xl border border-border-hairline bg-panel p-6 lg:col-span-7">
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border-hairline pb-4">
                      <div>
                        <h2 className="text-base font-bold">
                          {activeRoleForPerms?.name ?? 'Role'} Permissions
                        </h2>
                        <p className="text-xs text-ink-secondary">
                          {roleDraftPerms.length} selected for{' '}
                          <span className="font-mono text-brand">
                            {activeRoleForPerms?.slug ?? 'role'}
                          </span>
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={submittingAction || !activeRoleForPerms}
                        onClick={handleSaveRolePermissions}
                        className="inline-flex items-center gap-1.5 rounded-full bg-brand px-4 py-2 text-xs font-semibold text-white transition hover:opacity-90 disabled:opacity-50"
                      >
                        <CheckCircle2 className="h-4 w-4" />
                        Save Role Permissions
                      </button>
                    </div>

                    <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
                      <input
                        type="text"
                        placeholder="Filter permissions..."
                        value={rolePermSearch}
                        onChange={(e) => {
                          setRolePermSearch(e.target.value);
                          setRolePermPage(1);
                        }}
                        className="rounded-full border border-border-hairline bg-subtle px-3.5 py-1.5 text-xs"
                      />
                      <div className="flex items-center gap-2 text-xs">
                        <button
                          type="button"
                          onClick={() =>
                            setRoleDraftPerms((prev) =>
                              Array.from(new Set([...prev, ...filteredRolePermCodes])),
                            )
                          }
                          className="rounded-full border border-border-hairline bg-subtle px-3 py-1 hover:border-brand"
                        >
                          Select filtered ({filteredRolePermCodes.length})
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const removeSet = new Set(filteredRolePermCodes);
                            setRoleDraftPerms((prev) => prev.filter((c) => !removeSet.has(c)));
                          }}
                          className="rounded-full border border-border-hairline bg-subtle px-3 py-1 hover:border-brand"
                        >
                          Clear filtered
                        </button>
                      </div>
                    </div>

                    {catalogViewMode === 'cards' ? (
                      <div className="mt-4 max-h-[460px] overflow-y-auto overflow-x-hidden rounded-xl border border-border-hairline p-3 overscroll-contain">
                        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                          {pagedRolePermCodes.items.map((code) => {
                            const checked = roleDraftPerms.includes(code);
                            const meta = resolvePermMeta(code);
                            return (
                              <label
                                key={code}
                                className={cn(
                                  'flex cursor-pointer items-center justify-between rounded-xl border p-3.5 text-xs transition-all duration-150 ease-out hover:-translate-y-0.5 hover:shadow-md',
                                  checked
                                    ? 'border-brand/60 bg-brand-soft/60'
                                    : 'border-border-hairline bg-subtle hover:border-brand/50 hover:bg-panel',
                                )}
                              >
                                <div className="min-w-0 pr-2">
                                  <div className="truncate font-semibold text-ink-primary">
                                    {meta.title}
                                  </div>
                                  <div className="truncate font-mono text-[10px] text-ink-secondary">
                                    {code}
                                  </div>
                                </div>
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={(e) =>
                                    setRoleDraftPerms((prev) =>
                                      e.target.checked
                                        ? [...prev, code]
                                        : prev.filter((item) => item !== code),
                                    )
                                  }
                                  className="h-4 w-4 accent-brand"
                                />
                              </label>
                            );
                          })}
                        </div>
                      </div>
                    ) : (
                      <div className="mt-4 max-h-[460px] overflow-y-auto overflow-x-auto rounded-xl border border-border-hairline overscroll-contain">
                        <table className="w-full text-left text-xs">
                          <thead className="sticky top-0 z-10 border-b border-border-hairline bg-panel text-[11px] uppercase text-ink-secondary">
                            <tr>
                              <th className="w-20 px-4 py-2.5">Assigned</th>
                              <th className="px-4 py-2.5">Permission</th>
                              <th className="w-40 px-4 py-2.5">Code</th>
                              <th className="w-24 px-4 py-2.5">Severity</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-border-hairline">
                            {pagedRolePermCodes.items.map((code) => {
                              const meta = resolvePermMeta(code);
                              const checked = roleDraftPerms.includes(code);
                              return (
                                <tr
                                  key={code}
                                  onClick={() =>
                                    setRoleDraftPerms((prev) =>
                                      checked
                                        ? prev.filter((item) => item !== code)
                                        : [...prev, code],
                                    )
                                  }
                                  className="cursor-pointer hover:bg-subtle/60"
                                >
                                  <td className="px-4 py-3" onClick={(e) => e.stopPropagation()}>
                                    <input
                                      type="checkbox"
                                      checked={checked}
                                      onChange={(e) =>
                                        setRoleDraftPerms((prev) =>
                                          e.target.checked
                                            ? [...prev, code]
                                            : prev.filter((item) => item !== code),
                                        )
                                      }
                                      className="h-4 w-4 accent-brand"
                                    />
                                  </td>
                                  <td className="px-4 py-3 font-semibold">{meta.title}</td>
                                  <td className="px-4 py-3 font-mono text-ink-secondary">{code}</td>
                                  <td className="px-4 py-3">
                                    {meta.highRisk ? 'Sensitive' : 'Standard'}
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    )}

                    <PaginationBar {...pagedRolePermCodes} onPageChange={setRolePermPage} />
                  </div>
                </div>
              </div>
            )}

            {adminTab === 'permissions' && (
              <div className="space-y-6">
                <form
                  onSubmit={handleCreateCustomPermission}
                  className="rounded-2xl border border-border-hairline bg-panel p-6"
                >
                  <div className="mb-4">
                    <h2 className="text-base font-bold">Create New Permission</h2>
                    <p className="text-xs text-ink-secondary">
                      Define a permission name, optional key, summary, and sensitivity flag.
                    </p>
                  </div>
                  <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-5">
                    <input
                      type="text"
                      required
                      placeholder="Permission Name"
                      value={newPermName}
                      onChange={(e) => setNewPermName(e.target.value)}
                      className="rounded-xl border border-border-hairline bg-subtle px-3.5 py-2 text-sm"
                    />
                    <input
                      type="text"
                      placeholder="Permission Key (optional)"
                      value={newPermCode}
                      onChange={(e) => setNewPermCode(e.target.value)}
                      className="rounded-xl border border-border-hairline bg-subtle px-3.5 py-2 font-mono text-xs"
                    />
                    <input
                      type="text"
                      placeholder="Description"
                      value={newPermDescription}
                      onChange={(e) => setNewPermDescription(e.target.value)}
                      className="rounded-xl border border-border-hairline bg-subtle px-3.5 py-2 text-xs"
                    />
                    <label className="flex items-center justify-between rounded-xl border border-border-hairline bg-subtle px-3.5 py-2 text-xs">
                      <span>High-Severity</span>
                      <input
                        type="checkbox"
                        checked={newPermHighRisk}
                        onChange={(e) => setNewPermHighRisk(e.target.checked)}
                        className="h-4 w-4 accent-brand"
                      />
                    </label>
                    <button
                      type="submit"
                      disabled={submittingAction}
                      className="rounded-full bg-brand px-4 py-2.5 text-xs font-semibold text-white transition hover:opacity-90 disabled:opacity-50"
                    >
                      Create Permission
                    </button>
                  </div>
                </form>

                <div className="rounded-2xl border border-border-hairline bg-panel p-5">
                  <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        type="text"
                        placeholder="Search permissions..."
                        value={permsSearch}
                        onChange={(e) => {
                          setPermsSearch(e.target.value);
                          setPermsPage(1);
                        }}
                        className="rounded-full border border-border-hairline bg-subtle px-3.5 py-1.5 text-xs"
                      />
                      <select
                        value={permsRiskFilter}
                        onChange={(e) => {
                          setPermsRiskFilter(e.target.value as 'ALL' | 'SENSITIVE');
                          setPermsPage(1);
                        }}
                        className="rounded-full border border-border-hairline bg-subtle px-3 py-1.5 text-xs"
                      >
                        <option value="ALL">All severities</option>
                        <option value="SENSITIVE">Sensitive only</option>
                      </select>
                    </div>
                    <ViewModeToggle
                      value={catalogViewMode}
                      onChange={(mode) => {
                        setCatalogViewMode(mode);
                        setPermsPage(1);
                      }}
                    />
                  </div>

                  {catalogViewMode === 'cards' ? (
                    <div className="max-h-[460px] overflow-auto rounded-xl border border-border-hairline p-3">
                      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                        {pagedPermissionCodes.items.map((code) => {
                          const meta = resolvePermMeta(code);
                          return (
                            <div
                              key={code}
                              className="rounded-2xl border border-border-hairline bg-subtle/50 p-4 transition-all duration-200 ease-out hover:-translate-y-1 hover:scale-[1.015] hover:border-brand/50 hover:bg-panel hover:shadow-lg hover:shadow-brand/10"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <h3 className="font-bold">{meta.title}</h3>
                                <span className="rounded-full bg-brand-soft px-2.5 py-0.5 font-mono text-xs text-brand">
                                  {code}
                                </span>
                              </div>
                              <p className="mt-1 text-xs text-ink-secondary">{meta.description}</p>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ) : (
                    <div className="max-h-[460px] overflow-auto rounded-xl border border-border-hairline">
                      <table className="w-full text-left text-xs">
                        <thead className="sticky top-0 z-10 border-b border-border-hairline bg-panel text-[11px] uppercase text-ink-secondary">
                          <tr>
                            <th className="w-48 px-4 py-2.5">Permission</th>
                            <th className="w-44 px-4 py-2.5">Code</th>
                            <th className="w-28 px-4 py-2.5 text-center">Severity</th>
                            <th className="px-4 py-2.5">Description</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-border-hairline">
                          {pagedPermissionCodes.items.map((code) => {
                            const meta = resolvePermMeta(code);
                            return (
                              <tr key={code} className="hover:bg-subtle/60">
                                <td className="px-4 py-2.5 font-semibold">{meta.title}</td>
                                <td className="px-4 py-2.5 font-mono text-brand">{code}</td>
                                <td className="px-4 py-2.5 text-center">
                                  {meta.highRisk ? 'Sensitive' : 'Standard'}
                                </td>
                                <td className="px-4 py-2.5 text-ink-secondary">
                                  {meta.description}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}

                  <PaginationBar {...pagedPermissionCodes} onPageChange={setPermsPage} />
                </div>
              </div>
            )}

            {adminTab === 'audit' && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border-hairline bg-panel p-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="text"
                      placeholder="Filter by actor email"
                      value={auditActorFilter}
                      onChange={(e) => setAuditActorFilter(e.target.value)}
                      className="rounded-full border border-border-hairline bg-subtle px-4 py-2 text-xs"
                    />
                    <button
                      type="button"
                      onClick={refreshAll}
                      className="rounded-full border border-border-hairline bg-subtle px-4 py-2 text-xs"
                    >
                      Filter Logs
                    </button>
                  </div>
                  {auditActorFilter.trim() && (
                    <button
                      type="button"
                      disabled={submittingAction}
                      onClick={handleRevertAllByActor}
                      className="inline-flex items-center gap-1.5 rounded-full bg-rose-600 px-4 py-2 text-xs font-semibold text-white"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      Revert All by {auditActorFilter.trim()}
                    </button>
                  )}
                </div>

                <div className="max-h-[520px] overflow-auto rounded-2xl border border-border-hairline bg-panel">
                  <table className="w-full text-left text-xs">
                    <thead className="sticky top-0 z-10 border-b border-border-hairline bg-panel text-[11px] uppercase text-ink-secondary">
                      <tr>
                        <th className="px-4 py-3">ID</th>
                        <th className="px-4 py-3">When</th>
                        <th className="px-4 py-3">Actor</th>
                        <th className="px-4 py-3">Target</th>
                        <th className="px-4 py-3">Action &amp; Detail</th>
                        <th className="px-4 py-3 text-right">Rollback</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border-hairline">
                      {auditLogs.map((log) => {
                        const parsed = parseAuditDetail(log.detail);
                        return (
                          <tr key={log.id} className="hover:bg-subtle">
                            <td className="px-4 py-3 font-mono">#{log.id}</td>
                            <td className="px-4 py-3">
                              {new Date(log.occurredAt).toLocaleString()}
                            </td>
                            <td className="px-4 py-3 font-semibold">{log.actorEmail}</td>
                            <td className="px-4 py-3">{log.targetEmail}</td>
                            <td className="px-4 py-3">
                              <span className="rounded-full bg-brand-soft px-2.5 py-0.5 text-[11px] font-semibold text-brand">
                                {formatAuditActionLabel(log.action)}
                              </span>
                              <div className="mt-1">{parsed.summary}</div>
                            </td>
                            <td className="px-4 py-3 text-right">
                              {log.reverted ? (
                                <span className="text-ink-secondary">Reverted</span>
                              ) : (
                                <button
                                  type="button"
                                  disabled={submittingAction}
                                  onClick={() => handleRevertLog(log.id)}
                                  className="rounded-full border border-border-hairline bg-subtle px-3 py-1"
                                >
                                  Undo
                                </button>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {adminTab === 'profile' && currentUser && renderUserProfilePanel(currentUser)}
          </main>
        </div>

        <NewUserModal
          isOpen={showCreateUser}
          roles={roles}
          submitting={submittingAction}
          onClose={() => setShowCreateUser(false)}
          onCreate={handleCreateUser}
        />

        {warningModal && (
          <SensitiveWarningModal
            isOpen={warningModal.open}
            targetEmail={warningModal.targetEmail}
            sensitivePermissions={warningModal.sensitivePermissions}
            warningMessage={warningModal.message}
            durationMinutes={warningModal.durationMinutes}
            submitting={submittingAction}
            onCancel={() => setWarningModal(null)}
            onConfirm={() => handleGrantDirectPermission(true)}
          />
        )}
      </div>
    </Tooltip.Provider>
  );
}

export default App;
