import React from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { motion, AnimatePresence } from 'motion/react';
import { ShieldAlert, X } from 'lucide-react';
import { cn } from '../lib/utils';

interface SensitiveWarningModalProps {
  isOpen: boolean;
  targetEmail: string;
  sensitivePermissions: string[];
  warningMessage: string;
  durationMinutes?: number;
  submitting?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}

const MODAL_PERMISSION_TITLES: Record<string, string> = {
  'users:read': 'View Users',
  'users:create': 'Create Users',
  'users:update': 'Update Users',
  'users:delete': 'Delete Users',
  'roles:read': 'View Roles',
  'roles:assign': 'Assign Roles & Grants',
  'roles:manage': 'Manage Roles & Policies',
  'ceo_room:enter': 'Executive Room Access',
};

function getPermissionTitle(code: string): string {
  if (MODAL_PERMISSION_TITLES[code]) {
    return MODAL_PERMISSION_TITLES[code];
  }
  const [resource, action] = code.split(':');
  const cleanResource = resource
    ? resource.replace(/[_-]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())
    : code;
  const cleanAction = action
    ? action.replace(/[_-]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())
    : '';
  return cleanAction ? `${cleanAction} (${cleanResource})` : cleanResource;
}

export const SensitiveWarningModal: React.FC<SensitiveWarningModalProps> = ({
  isOpen,
  targetEmail,
  sensitivePermissions,
  warningMessage,
  durationMinutes,
  submitting = false,
  onCancel,
  onConfirm,
}) => {
  const durationText =
    durationMinutes && durationMinutes > 0 ? `${durationMinutes} min` : 'Permanent';

  return (
    <Dialog.Root
      open={isOpen}
      onOpenChange={(open) => {
        if (!open && !submitting) {
          onCancel();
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
                  initial={{ opacity: 0, scale: 0.96, y: 8 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.96, y: 8 }}
                  transition={{ type: 'spring', stiffness: 420, damping: 30 }}
                  className={cn(
                    'pointer-events-auto w-full max-w-md rounded-2xl border border-border-hairline bg-panel p-6 text-ink-primary shadow-2xl focus:outline-none',
                  )}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand">
                        <ShieldAlert className="h-5 w-5" />
                      </div>
                      <div>
                        <Dialog.Title className="text-base font-bold tracking-tight text-ink-primary">
                          Elevated Privilege Escalation
                        </Dialog.Title>
                        <Dialog.Description className="text-xs text-ink-secondary">
                          High-severity security confirmation required
                        </Dialog.Description>
                      </div>
                    </div>

                    <Dialog.Close asChild>
                      <button
                        type="button"
                        disabled={submitting}
                        aria-label="Close modal"
                        className="rounded-full p-1.5 text-ink-secondary transition hover:bg-subtle hover:text-ink-primary disabled:opacity-50"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </Dialog.Close>
                  </div>

                  <p
                    title={warningMessage}
                    className="mt-4 text-xs leading-relaxed text-ink-secondary"
                  >
                    {warningMessage}
                  </p>

                  <div className="mt-4 space-y-2.5 rounded-xl border border-border-hairline bg-subtle p-3.5 text-xs">
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-ink-secondary">Target Account</span>
                      <span className="truncate font-mono font-medium text-ink-primary">
                        {targetEmail}
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-3">
                      <span className="text-ink-secondary">Grant Window</span>
                      <span className="font-mono font-medium text-ink-primary">
                        {durationText}
                      </span>
                    </div>

                    <div className="flex items-start justify-between gap-3">
                      <span className="text-ink-secondary">Scope</span>
                      <div className="flex flex-wrap justify-end gap-1.5">
                        {sensitivePermissions.map((perm) => (
                          <span
                            key={perm}
                            title={perm}
                            className="rounded-full border border-border-hairline bg-brand-soft px-2.5 py-0.5 text-xs font-medium text-brand"
                          >
                            {getPermissionTitle(perm)}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="mt-6 flex items-center justify-end gap-2.5">
                    <button
                      type="button"
                      onClick={onCancel}
                      disabled={submitting}
                      className="rounded-full border border-border-hairline bg-panel px-4 py-2 text-xs font-semibold text-ink-primary transition hover:bg-subtle disabled:opacity-50"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={onConfirm}
                      disabled={submitting}
                      className="rounded-full bg-brand px-4 py-2 text-xs font-semibold text-white transition hover:opacity-90 disabled:opacity-50"
                    >
                      {submitting ? 'Authorizing...' : 'Authorize Grant'}
                    </button>
                  </div>
                </motion.div>
              </div>
            </Dialog.Content>
          </Dialog.Portal>
        )}
      </AnimatePresence>
    </Dialog.Root>
  );
};

export default SensitiveWarningModal;
