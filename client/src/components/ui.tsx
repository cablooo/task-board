import type { Label, Member, Priority } from '@shared/types';
import { Loader2, X } from 'lucide-react';
import { useEffect, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { cx } from '../lib/cx';
import { PRIORITY_META } from '../lib/priority';

type Variant = 'primary' | 'plain' | 'danger' | 'ghost';

export function Button({
  variant = 'plain',
  size = 'md',
  loading,
  className,
  children,
  disabled,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: 'sm' | 'md'; loading?: boolean }) {
  return (
    <button
      {...rest}
      disabled={disabled || loading}
      className={cx(
        'inline-flex items-center justify-center gap-2 rounded-lg font-semibold disabled:cursor-not-allowed disabled:opacity-50',
        variant !== 'ghost' && 'press border-2 border-ink shadow-brut-sm',
        size === 'sm' ? 'h-8 px-3 text-sm' : 'h-10 px-4',
        variant === 'primary' && 'bg-lemon',
        variant === 'plain' && 'bg-paper',
        variant === 'danger' && 'bg-coral',
        variant === 'ghost' && 'text-ink-soft hover:bg-ink/5',
        className,
      )}
    >
      {loading && <Loader2 className="size-4 animate-spin" />}
      {children}
    </button>
  );
}

export function Avatar({ member, size = 'md' }: { member: Member; size?: 'sm' | 'md' }) {
  return (
    <span
      title={member.name}
      className={cx(
        'inline-grid shrink-0 place-items-center rounded-full border-2 border-ink font-mono font-semibold',
        size === 'sm' ? 'size-6 text-[9px]' : 'size-8 text-[11px]',
      )}
      style={{ background: member.color }}
    >
      {member.initials}
    </span>
  );
}

export function LabelChip({ label, active = true, onClick }: { label: Label; active?: boolean; onClick?: () => void }) {
  const Tag = onClick ? 'button' : 'span';
  return (
    <Tag
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      aria-pressed={onClick ? active : undefined}
      className={cx(
        'inline-flex items-center rounded-md border-2 border-ink px-1.5 py-px font-mono text-[11px] font-medium',
        !active && 'opacity-35 hover:opacity-70',
        onClick && 'cursor-pointer',
      )}
      style={{ background: label.color }}
    >
      {label.name}
    </Tag>
  );
}

export function PriorityIcon({ priority }: { priority: Priority }) {
  const { icon: Icon, className, label } = PRIORITY_META[priority];
  return (
    <span title={`${label} priority`} className={cx('inline-flex', className)}>
      <Icon className="size-4" strokeWidth={2.5} />
    </span>
  );
}

export function Modal({ title, onClose, children, wide }: { title: ReactNode; onClose: () => void; children: ReactNode; wide?: boolean }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-start sm:p-6 sm:pt-[8vh]" role="dialog" aria-modal="true">
      <button aria-label="Close dialog" className="animate-fade absolute inset-0 bg-ink/40" onClick={onClose} />
      <div
        className={cx(
          'animate-pop relative max-h-[92dvh] w-full overflow-y-auto rounded-t-2xl border-2 border-ink bg-paper shadow-brut-lg sm:rounded-2xl',
          wide ? 'sm:max-w-4xl' : 'sm:max-w-md',
        )}
      >
        <div className="sticky top-0 z-10 flex items-start justify-between gap-4 border-b-2 border-ink bg-paper px-6 py-4">
          <div className="min-w-0 flex-1">{title}</div>
          <button onClick={onClose} aria-label="Close" className="grid size-8 shrink-0 place-items-center rounded-md border-2 border-ink hover:bg-canvas">
            <X className="size-4" />
          </button>
        </div>
        <div className="p-6">{children}</div>
      </div>
    </div>
  );
}

export function Spinner() {
  return (
    <div className="flex min-h-[50vh] items-center justify-center" role="status" aria-label="Loading">
      <Loader2 className="size-6 animate-spin" />
    </div>
  );
}
