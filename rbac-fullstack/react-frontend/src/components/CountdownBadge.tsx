import React, { useEffect, useState } from 'react';
import { Clock, Infinity as InfinityIcon } from 'lucide-react';
import { cn } from '../lib/utils';

interface CountdownBadgeProps {
  expiresAt?: string | null;
  onExpired?: () => void;
}

function formatRemaining(expiresAt?: string | null): {
  label: string;
  expired: boolean;
  permanent: boolean;
} {
  if (!expiresAt) {
    return { label: 'Permanent', expired: false, permanent: true };
  }
  const targetMs = new Date(expiresAt).getTime();
  if (Number.isNaN(targetMs)) {
    return { label: 'Timed', expired: false, permanent: false };
  }
  const diffMs = targetMs - Date.now();
  if (diffMs <= 0) {
    return { label: 'Expired', expired: true, permanent: false };
  }
  const totalSeconds = Math.floor(diffMs / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  return {
    label:
      hours > 0
        ? `${hours}h ${String(minutes).padStart(2, '0')}m ${String(seconds).padStart(2, '0')}s`
        : `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`,
    expired: false,
    permanent: false,
  };
}

export const CountdownBadge: React.FC<CountdownBadgeProps> = ({ expiresAt, onExpired }) => {
  const [state, setState] = useState(() => formatRemaining(expiresAt));

  useEffect(() => {
    setState(formatRemaining(expiresAt));
    if (!expiresAt) return;

    const timer = window.setInterval(() => {
      const next = formatRemaining(expiresAt);
      setState(next);
      if (next.expired) {
        window.clearInterval(timer);
        onExpired?.();
      }
    }, 1000);

    return () => window.clearInterval(timer);
  }, [expiresAt, onExpired]);

  if (state.permanent) {
    return (
      <span
        className={cn(
          'inline-flex items-center gap-1.5 rounded-full border border-border-hairline bg-brand-soft px-2.5 py-0.5 font-mono text-[11px] font-medium text-brand',
        )}
      >
        <InfinityIcon className="h-3 w-3" />
        Permanent
      </span>
    );
  }

  if (state.expired) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-500/35 bg-rose-500/12 px-2.5 py-0.5 font-mono text-[11px] font-medium text-rose-600 dark:text-rose-300">
        <Clock className="h-3 w-3" />
        Expired
      </span>
    );
  }

  return (
    <span
      title={expiresAt ? `Expires at ${new Date(expiresAt).toLocaleString()}` : undefined}
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border border-emerald-500/35 bg-mint-soft px-2.5 py-0.5 font-mono text-[11px] font-semibold tabular-nums text-mint',
      )}
    >
      <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-current" />
      <Clock className="h-3 w-3" />
      {state.label}
    </span>
  );
};

export default CountdownBadge;
