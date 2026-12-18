import React, { useMemo, useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { motion, AnimatePresence } from 'motion/react';
import { Eye, EyeOff, ShieldCheck, UserPlus, X } from 'lucide-react';
import { cn } from '../lib/utils';
import { RoleResponse } from '../types/rbac';

interface NewUserModalProps {
  isOpen: boolean;
  roles: RoleResponse[];
  submitting?: boolean;
  onClose: () => void;
  onCreate: (payload: {
    email: string;
    displayName: string;
    password: string;
    roleSlug: string;
  }) => Promise<void>;
}

const ROLE_PERMISSION_LABELS: Record<string, string> = {
  'users:read': 'View Users',
  'users:create': 'Create Users',
  'users:update': 'Update Users',
  'users:delete': 'Delete Users',
  'roles:read': 'View Roles',
  'roles:assign': 'Assign Roles & Grants',
  'roles:manage': 'Manage Roles & Policies',
  'ceo_room:enter': 'Executive Room Access',
};

function formatPermissionTitle(code: string): string {
  if (ROLE_PERMISSION_LABELS[code]) {
    return ROLE_PERMISSION_LABELS[code];
  }
  const [resource, action] = code.split(':');
  const cleanResource = resource
    ? resource.replace(/[_-]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())
    : code;
  const cleanAction = action
    ? action.replace(/[_-]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())
    : '';
  return cleanAction ? `${cleanAction} ${cleanResource}` : cleanResource;
}

function getPasswordStrength(pw: string): { label: string; score: number; barClass: string } {
  if (!pw) return { label: 'Enter password', score: 0, barClass: 'w-0 bg-slate-400' };
  let points = 0;
  if (pw.length >= 8) points += 1;
  if (/[A-Z]/.test(pw)) points += 1;
  if (/[0-9]/.test(pw)) points += 1;
  if (/[^A-Za-z0-9]/.test(pw)) points += 1;

  if (points <= 1) return { label: 'Weak', score: 1, barClass: 'w-1/4 bg-rose-500' };
  if (points === 2) return { label: 'Fair', score: 2, barClass: 'w-2/4 bg-amber-500' };
  if (points === 3) return { label: 'Good', score: 3, barClass: 'w-3/4 bg-sky-500' };
  return { label: 'Strong', score: 4, barClass: 'w-full bg-emerald-500' };
}

export const NewUserModal: React.FC<NewUserModalProps> = ({
  isOpen,
  roles,
  submitting = false,
  onClose,
  onCreate,
}) => {
  const [email, setEmail] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [roleSlug, setRoleSlug] = useState('member');

  const roleOptions = useMemo(
    () =>
      roles.length > 0
        ? roles
        : [
            {
              id: 1,
              slug: 'member',
              name: 'Member',
              description: 'Standard member account',
              parentRoles: [],
              effectivePermissions: [],
            },
          ],
    [roles],
  );

  const selectedRoleObj = useMemo(
    () => roleOptions.find((r) => r.slug === roleSlug) || roleOptions[0],
    [roleOptions, roleSlug],
  );

  const strength = useMemo(() => getPasswordStrength(password), [password]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await onCreate({ email, displayName, password, roleSlug });
    setEmail('');
    setDisplayName('');
    setPassword('');
    setRoleSlug('member');
  };

  return (
    <Dialog.Root
      open={isOpen}
      onOpenChange={(open) => {
        if (!open && !submitting) {
          onClose();
        }
      }}
    >
      <AnimatePresence>
        {isOpen && (
          <Dialog.Portal forceMount>
            <Dialog.Overlay asChild forceMount>
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.18 }}
                className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs"
              />
            </Dialog.Overlay>

            <Dialog.Content asChild forceMount>
              <div className="fixed inset-0 z-50 flex items-center justify-center p-4 pointer-events-none">
                <motion.div
                  initial={{ opacity: 0, scale: 0.96, y: 10 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.96, y: 10 }}
                  transition={{ type: 'spring', stiffness: 400, damping: 28 }}
                  className="pointer-events-auto w-full max-w-lg rounded-2xl border border-border-hairline bg-panel p-6 text-ink-primary shadow-2xl focus:outline-none"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-soft text-brand">
                        <UserPlus className="h-5 w-5" />
                      </div>
                      <div>
                        <Dialog.Title className="text-base font-bold text-ink-primary">
                          Provision New Account
                        </Dialog.Title>
                        <Dialog.Description className="text-xs text-ink-secondary">
                          Create an active user account and assign an initial role
                        </Dialog.Description>
                      </div>
                    </div>
                    <Dialog.Close asChild>
                      <button
                        type="button"
                        disabled={submitting}
                        aria-label="Close dialog"
                        className="rounded-full p-1.5 text-ink-secondary transition hover:bg-subtle hover:text-ink-primary"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </Dialog.Close>
                  </div>

                  <form onSubmit={handleSubmit} className="mt-5 space-y-4">
                    <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                      <div>
                        <label className="block text-xs font-semibold text-ink-secondary">
                          Email Address
                        </label>
                        <input
                          type="email"
                          required
                          placeholder="name@example.com"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          className="mt-1 w-full rounded-xl border border-border-hairline bg-subtle px-3.5 py-2 text-sm text-ink-primary focus:border-brand focus:bg-panel focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-ink-secondary">
                          Display Name
                        </label>
                        <input
                          type="text"
                          required
                          placeholder="Alex Rivera"
                          value={displayName}
                          onChange={(e) => setDisplayName(e.target.value)}
                          className="mt-1 w-full rounded-xl border border-border-hairline bg-subtle px-3.5 py-2 text-sm text-ink-primary focus:border-brand focus:bg-panel focus:outline-none"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                      <div>
                        <label className="block text-xs font-semibold text-ink-secondary">
                          Initial Password
                        </label>
                        <div className="relative mt-1">
                          <input
                            type={showPassword ? 'text' : 'password'}
                            required
                            autoComplete="new-password"
                            placeholder="Min 8 characters"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            className="w-full rounded-xl border border-border-hairline bg-subtle py-2 pl-3.5 pr-9 text-sm text-ink-primary focus:border-brand focus:bg-panel focus:outline-none"
                          />
                          <button
                            type="button"
                            onClick={() => setShowPassword((p) => !p)}
                            className="absolute right-2.5 top-2 rounded-lg p-0.5 text-ink-secondary hover:text-ink-primary"
                          >
                            {showPassword ? (
                              <EyeOff className="h-4 w-4" />
                            ) : (
                              <Eye className="h-4 w-4" />
                            )}
                          </button>
                        </div>
                        <div className="mt-2">
                          <div className="h-1.5 w-full overflow-hidden rounded-full bg-subtle">
                            <div
                              className={cn(
                                'h-full transition-all duration-300',
                                strength.barClass,
                              )}
                            />
                          </div>
                          <div className="mt-1 flex justify-between text-[11px] text-ink-secondary">
                            <span>Password strength</span>
                            <span className="font-medium text-ink-primary">{strength.label}</span>
                          </div>
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-ink-secondary">
                          Initial Role
                        </label>
                        <select
                          value={roleSlug}
                          onChange={(e) => setRoleSlug(e.target.value)}
                          className="mt-1 w-full rounded-xl border border-border-hairline bg-subtle px-3.5 py-2 text-sm text-ink-primary focus:border-brand focus:bg-panel focus:outline-none"
                        >
                          {roleOptions.map((r) => (
                            <option key={r.slug} value={r.slug}>
                              {r.name}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    {selectedRoleObj && (
                      <div className="rounded-xl border border-border-hairline bg-subtle p-3.5">
                        <div className="flex items-center gap-2 text-xs font-semibold text-ink-primary">
                          <ShieldCheck className="h-4 w-4 text-brand" />
                          <span>Role Preview: {selectedRoleObj.name}</span>
                        </div>
                        <p className="mt-1 text-xs text-ink-secondary">
                          {selectedRoleObj.description || 'Standard role access policy.'}
                        </p>
                        {selectedRoleObj.effectivePermissions.length > 0 && (
                          <div className="mt-2.5 flex flex-wrap gap-1.5">
                            {selectedRoleObj.effectivePermissions.map((code) => (
                              <span
                                key={code}
                                className="rounded-full border border-border-hairline bg-brand-soft px-2.5 py-0.5 text-[11px] font-medium text-brand"
                              >
                                {formatPermissionTitle(code)}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    )}

                    <div className="flex justify-end gap-2.5 pt-2">
                      <button
                        type="button"
                        disabled={submitting}
                        onClick={onClose}
                        className="rounded-full border border-border-hairline bg-panel px-4 py-2 text-xs font-semibold text-ink-primary transition hover:bg-subtle"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        disabled={submitting}
                        className="rounded-full bg-brand px-4 py-2 text-xs font-semibold text-white transition hover:opacity-90 disabled:opacity-50"
                      >
                        {submitting ? 'Creating...' : 'Create Account'}
                      </button>
                    </div>
                  </form>
                </motion.div>
              </div>
            </Dialog.Content>
          </Dialog.Portal>
        )}
      </AnimatePresence>
    </Dialog.Root>
  );
};

export default NewUserModal;
