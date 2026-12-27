import React, { createContext, useCallback, useContext, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Ban,
  CheckCircle2,
  Clock,
  Info,
  Loader2,
  Lock,
  Sparkles,
  Users,
  X,
  XCircle,
} from 'lucide-react';

export function formatRupees(paise: number): string {
  const val = paise / 100;
  return `₹${paise % 100 === 0 ? val.toFixed(0) : val.toFixed(2)}`;
}

export function formatTimeOnlyIST(iso: string): string {
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  }).format(new Date(iso));
}

export function cn(...classes: (string | false | null | undefined)[]) {
  return classes.filter(Boolean).join(' ');
}

// ---- BUTTON ----
type ButtonVariant = 'primary' | 'secondary' | 'purple' | 'green' | 'danger' | 'ghost';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  loading?: boolean;
  fullWidth?: boolean;
  size?: 'sm' | 'md';
}

const VARIANT_STYLES: Record<ButtonVariant, string> = {
  primary: 'bg-[#FFC83D] text-[#111111] border-[2.5px] border-[#111111] neo-shadow-sm',
  secondary: 'bg-white text-[#111111] border-[2.5px] border-[#111111] neo-shadow-sm',
  purple: 'bg-[#6C4CF1] text-white border-[2.5px] border-[#111111] neo-shadow-sm',
  green: 'bg-[#C9E265] text-[#111111] border-[2.5px] border-[#111111] neo-shadow-sm',
  danger: 'bg-[#FF4D7D] text-[#111111] border-[2.5px] border-[#111111] neo-shadow-sm',
  ghost: 'bg-transparent text-[#111111] border-2 border-transparent hover:bg-[#EFECE3]',
};

export function Button({
  variant = 'primary',
  loading = false,
  fullWidth = false,
  size = 'md',
  className,
  children,
  disabled,
  type = 'button',
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={cn(
        'inline-flex items-center justify-center gap-2 rounded-xl font-bold transition-all disabled:cursor-not-allowed disabled:opacity-60',
        variant !== 'ghost' && 'neo-press',
        size === 'sm' ? 'min-h-[44px] px-3.5 text-xs' : 'min-h-[48px] px-4 text-sm',
        fullWidth && 'w-full',
        VARIANT_STYLES[variant],
        className
      )}
      {...rest}
    >
      {loading && <Loader2 className="h-4 w-4 animate-spin" />}
      {children}
    </button>
  );
}

// ---- CARD ----
export function Card({
  color = '#FFFFFF',
  className,
  children,
  onClick,
}: {
  color?: string;
  className?: string;
  children: React.ReactNode;
  onClick?: () => void;
}) {
  const Tag = onClick ? 'button' : 'div';
  return (
    <Tag
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      style={{ backgroundColor: color }}
      className={cn(
        'w-full rounded-[20px] border-[2.5px] border-[#111111] p-4 text-left neo-shadow',
        onClick && 'neo-press cursor-pointer',
        className
      )}
    >
      {children}
    </Tag>
  );
}

// ---- INPUT ----
interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  shakeKey?: number;
}

export function Input({ label, error, shakeKey = 0, className, id, ...rest }: InputProps) {
  const inputId = id || (label ? `inp-${label.toLowerCase().replace(/\s+/g, '-')}` : undefined);
  return (
    <div key={shakeKey} className={cn('space-y-1.5', error && 'animate-shake')}>
      {label && (
        <label htmlFor={inputId} className="block text-xs font-bold text-[#111111]">
          {label}
        </label>
      )}
      <input
        id={inputId}
        className={cn(
          'min-h-[46px] w-full rounded-xl border-[2.5px] border-[#111111] bg-white px-3.5 text-sm font-medium text-[#111111] placeholder:text-[#7A7770] focus:outline-none focus:ring-2 focus:ring-[#6C4CF1]',
          error && 'border-[#FF4D7D] bg-[#FFF1F4]',
          className
        )}
        {...rest}
      />
      {error && (
        <div className="flex items-center gap-1 text-xs font-bold text-[#C81E4B]">
          <AlertCircle className="h-3.5 w-3.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}
    </div>
  );
}

// ---- CHIP ----
export function Chip({
  label,
  selected,
  accentColor = '#FFC83D',
  onClick,
  icon,
}: {
  label: string;
  selected: boolean;
  accentColor?: string;
  onClick: () => void;
  icon?: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      style={{ backgroundColor: selected ? accentColor : '#FFFFFF' }}
      className={cn(
        'neo-press inline-flex min-h-[44px] items-center gap-1.5 rounded-full border-[2.5px] border-[#111111] px-4 text-xs font-bold text-[#111111]',
        selected ? 'neo-shadow-sm' : 'opacity-90 hover:opacity-100'
      )}
    >
      {icon}
      <span>{label}</span>
    </button>
  );
}

// ---- BADGE (ALWAYS ICON + TEXT, NEVER COLOR ALONE) ----
const BADGE_MAP: Record<string, { label: string; bg: string; text: string; icon: React.FC<{ className?: string }> }> = {
  OPEN: { label: 'Open', bg: '#C9E265', text: '#111111', icon: Sparkles },
  FULL: { label: 'Full', bg: '#FFC83D', text: '#111111', icon: Users },
  COMPLETED: { label: 'Completed', bg: '#E6E3DB', text: '#111111', icon: CheckCircle2 },
  CANCELLED: { label: 'Cancelled', bg: '#FFD6DF', text: '#111111', icon: XCircle },
  EXPIRED: { label: 'Expired', bg: '#E6E3DB', text: '#4A4842', icon: Clock },
  PENDING: { label: 'Pending', bg: '#FFF2C6', text: '#111111', icon: Clock },
  PENDING_ADMIN: { label: 'ID Review', bg: '#FFF2C6', text: '#111111', icon: Clock },
  ACCEPTED: { label: 'Accepted', bg: '#C9E265', text: '#111111', icon: CheckCircle2 },
  VERIFIED: { label: 'Verified', bg: '#C9E265', text: '#111111', icon: CheckCircle2 },
  DECLINED: { label: 'Declined', bg: '#FFD6DF', text: '#111111', icon: XCircle },
  REJECTED: { label: 'Rejected', bg: '#FFD6DF', text: '#111111', icon: XCircle },
  SUSPENDED: { label: 'Suspended', bg: '#FF4D7D', text: '#111111', icon: Ban },
  FEMALE_ONLY: { label: 'Female only', bg: '#FF4D7D', text: '#111111', icon: Lock },
  PAID: { label: 'Paid', bg: '#C9E265', text: '#111111', icon: CheckCircle2 },
  UNPAID: { label: 'Unpaid', bg: '#FFF2C6', text: '#111111', icon: Clock },
  LATE: { label: 'Late Cancel', bg: '#FF4D7D', text: '#111111', icon: AlertTriangle },
  READ_ONLY: { label: 'Read-only', bg: '#E6E3DB', text: '#111111', icon: Lock },
};

export function Badge({ status, labelOverride }: { status: string; labelOverride?: string }) {
  const cfg = BADGE_MAP[status] || { label: status, bg: '#EFECE3', text: '#111111', icon: Info };
  const Icon = cfg.icon;
  return (
    <span
      style={{ backgroundColor: cfg.bg, color: cfg.text }}
      className="inline-flex shrink-0 items-center gap-1 rounded-full border-2 border-[#111111] px-2.5 py-0.5 text-[11px] font-bold"
    >
      <Icon className="h-3 w-3 shrink-0" />
      <span>{labelOverride || cfg.label}</span>
    </span>
  );
}

// ---- BOTTOM SHEET / MODAL ----
export function BottomSheet({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
}) {
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#111111]/60 backdrop-blur-[2px] sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[90vh] w-full max-w-lg flex-col overflow-hidden rounded-t-[26px] border-[3px] border-[#111111] bg-[#FAF7F0] neo-shadow-lg sm:rounded-[26px]"
      >
        <div className="mx-auto mt-2.5 h-1.5 w-12 rounded-full bg-[#111111]/25 sm:hidden" />
        <div className="flex items-center justify-between gap-3 border-b-[2.5px] border-[#111111] bg-white px-5 py-3.5">
          <h3 className="truncate font-display text-lg font-extrabold text-[#111111]">{title}</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="neo-press inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border-2 border-[#111111] bg-[#FAF7F0] text-[#111111]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="overflow-y-auto p-5">{children}</div>
      </div>
    </div>
  );
}

// ---- TOAST ----
type ToastKind = 'success' | 'error' | 'info';
interface ToastItem {
  id: number;
  message: string;
  kind: ToastKind;
}

const ToastContext = createContext<{
  showToast: (message: string, kind?: ToastKind) => void;
}>({ showToast: () => {} });

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const showToast = useCallback((message: string, kind: ToastKind = 'info') => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev.slice(-2), { id, message, kind }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3400);
  }, []);

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      <div className="pointer-events-none fixed top-4 left-1/2 z-[60] flex w-[calc(100%-2rem)] max-w-md -translate-x-1/2 flex-col gap-2">
        {toasts.map((t) => (
          <div
            key={t.id}
            style={{
              backgroundColor:
                t.kind === 'success' ? '#C9E265' : t.kind === 'error' ? '#FF4D7D' : '#FFC83D',
            }}
            className="pointer-events-auto flex items-center gap-2 rounded-xl border-[2.5px] border-[#111111] px-4 py-3 text-xs font-bold text-[#111111] neo-shadow"
          >
            {t.kind === 'success' ? (
              <CheckCircle2 className="h-4 w-4 shrink-0" />
            ) : t.kind === 'error' ? (
              <AlertTriangle className="h-4 w-4 shrink-0" />
            ) : (
              <Info className="h-4 w-4 shrink-0" />
            )}
            <span className="flex-1">{t.message}</span>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  return useContext(ToastContext);
}

// ---- SKELETON / EMPTY / ERROR ----
export function SkeletonCard() {
  return (
    <div className="animate-skeleton rounded-[20px] border-[2.5px] border-[#111111] bg-white p-4 neo-shadow-sm">
      <div className="h-4 w-28 rounded-full bg-[#E6E3DB]" />
      <div className="mt-3 h-6 w-3/4 rounded-lg bg-[#E6E3DB]" />
      <div className="mt-3 flex gap-2">
        <div className="h-6 w-20 rounded-full bg-[#EFECE3]" />
        <div className="h-6 w-24 rounded-full bg-[#EFECE3]" />
      </div>
    </div>
  );
}

export function EmptyState({
  title,
  message,
  action,
}: {
  title: string;
  message: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="rounded-[20px] border-[2.5px] border-dashed border-[#111111] bg-white p-6 text-center">
      <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl border-2 border-[#111111] bg-[#FFF2C6]">
        <Info className="h-5 w-5 text-[#111111]" />
      </div>
      <h4 className="font-display text-lg font-extrabold text-[#111111]">{title}</h4>
      <p className="mx-auto mt-1 max-w-sm text-sm text-[#4A4842]">{message}</p>
      {action && <div className="mt-4 flex flex-wrap justify-center gap-2">{action}</div>}
    </div>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div className="rounded-[20px] border-[2.5px] border-[#111111] bg-[#FFF1F4] p-5 text-center neo-shadow-sm">
      <AlertTriangle className="mx-auto h-6 w-6 text-[#C81E4B]" />
      <p className="mt-2 text-sm font-bold text-[#111111]">{message}</p>
      <div className="mt-3">
        <Button variant="secondary" size="sm" onClick={onRetry}>
          Retry
        </Button>
      </div>
    </div>
  );
}
