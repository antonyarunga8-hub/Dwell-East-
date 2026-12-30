'use client';

import { createContext, useCallback, useContext, useEffect, useId, useRef, useState, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react';

const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ');

type Variant = 'primary' | 'secondary' | 'ghost' | 'accent' | 'danger';
const VARIANTS: Record<Variant, string> = {
  primary: 'bg-primary text-on-primary hover:bg-primary-dark',
  secondary: 'bg-surface text-ink border border-line hover:border-secondary',
  ghost: 'text-ink hover:bg-mint/50',
  accent: 'bg-accent text-[#202D2A] hover:brightness-95',
  danger: 'bg-danger text-on-danger hover:brightness-95',
};

export function Button({ variant = 'primary', size = 'md', loading, className, children, disabled, ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: 'sm' | 'md' | 'lg'; loading?: boolean }) {
  return (
    <button
      {...rest}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={cx(
        'inline-flex items-center justify-center gap-2 rounded-full font-semibold transition-[background,border,filter,transform] duration-150 active:scale-[0.98] disabled:opacity-55 disabled:pointer-events-none',
        size === 'sm' ? 'h-9 px-4 text-sm' : size === 'lg' ? 'h-13 px-7 text-base' : 'h-11 px-5 text-[15px]',
        VARIANTS[variant],
        className,
      )}
    >
      {loading && <span className="size-4 animate-spin rounded-full border-2 border-current border-r-transparent" aria-hidden />}
      {children}
    </button>
  );
}

export function Field({ label, error, hint, children, id }: { label: string; error?: string; hint?: string; children: (props: { id: string; 'aria-invalid'?: boolean; 'aria-describedby'?: string }) => ReactNode; id?: string }) {
  const auto = useId();
  const fid = id ?? auto;
  return (
    <div>
      <label htmlFor={fid} className="field-label">{label}</label>
      {children({ id: fid, 'aria-invalid': error ? true : undefined, 'aria-describedby': error || hint ? `${fid}-msg` : undefined })}
      {(error || hint) && <p id={`${fid}-msg`} className={cx('mt-1.5 text-sm', error ? 'text-danger' : 'text-muted')}>{error ?? hint}</p>}
    </div>
  );
}

export const Input = (p: InputHTMLAttributes<HTMLInputElement>) => <input {...p} className={cx('field', p.className)} />;
export const Textarea = (p: TextareaHTMLAttributes<HTMLTextAreaElement>) => <textarea rows={4} {...p} className={cx('field resize-y', p.className)} />;
export const Select = (p: SelectHTMLAttributes<HTMLSelectElement>) => <select {...p} className={cx('field appearance-none bg-[length:16px] bg-[right_12px_center] bg-no-repeat pr-9', p.className)} style={{ backgroundImage: "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%2378837E' stroke-width='2'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E\")", ...p.style }} />;

type Tone = 'neutral' | 'green' | 'orange' | 'red' | 'mint';
const TONES: Record<Tone, string> = {
  neutral: 'bg-line/70 text-ink', green: 'bg-primary text-on-primary', orange: 'bg-accent-soft text-accent-ink', red: 'bg-danger/12 text-danger', mint: 'bg-mint text-primary-dark',
};
export const Badge = ({ tone = 'neutral', children, className }: { tone?: Tone; children: ReactNode; className?: string }) => (
  <span className={cx('inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold', TONES[tone], className)}>{children}</span>
);

export function EmptyState({ title, body, action, icon = '◌' }: { title: string; body: ReactNode; action?: ReactNode; icon?: string }) {
  return (
    <div className="card flex flex-col items-center px-6 py-14 text-center">
      <div className="mb-4 grid size-14 place-items-center rounded-full bg-mint text-2xl text-primary" aria-hidden>{icon}</div>
      <h3 className="text-xl font-bold">{title}</h3>
      <div className="mt-2 max-w-md text-muted">{body}</div>
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div role="alert" className="card border-danger/30 bg-danger/5 px-5 py-4 text-sm">
      <p className="font-semibold text-danger">Something went wrong</p>
      <p className="mt-1 text-ink/80">{message}</p>
      {onRetry && <Button size="sm" variant="secondary" className="mt-3" onClick={onRetry}>Try again</Button>}
    </div>
  );
}

export const Skeleton = ({ className }: { className?: string }) => <div className={cx('skeleton', className)} aria-hidden />;

export function Modal({ open, onClose, title, children, wide }: { open: boolean; onClose: () => void; title: string; children: ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => e.target === ref.current && onClose()}
      className={cx('m-auto w-[calc(100%-2rem)] rounded-[var(--radius-xl)] bg-surface p-0 text-ink shadow-2xl backdrop:bg-[#103A35]/50 backdrop:backdrop-blur-sm', wide ? 'max-w-3xl' : 'max-w-lg')}
      aria-label={title}
    >
      {open && (
        <div className="animate-rise p-6 md:p-8">
          <div className="mb-5 flex items-start justify-between gap-4">
            <h2 className="text-2xl font-bold">{title}</h2>
            <button onClick={onClose} className="-m-2 rounded-full p-2 text-muted hover:bg-line/60" aria-label="Close dialog">✕</button>
          </div>
          {children}
        </div>
      )}
    </dialog>
  );
}

// ---------------- Toasts ----------------
type Toast = { id: number; message: string; tone: 'success' | 'error' | 'info' };
const ToastCtx = createContext<(message: string, tone?: Toast['tone']) => void>(() => undefined);
export const useToast = () => useContext(ToastCtx);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const push = useCallback((message: string, tone: Toast['tone'] = 'info') => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t.slice(-3), { id, message, tone }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 5000);
  }, []);
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-4 z-50 flex flex-col items-center gap-2 px-4">
        {toasts.map((t) => (
          <div key={t.id} role="status" className={cx('animate-rise pointer-events-auto max-w-md rounded-2xl px-5 py-3 text-sm font-medium shadow-lg', t.tone === 'success' ? 'bg-primary text-on-primary' : t.tone === 'error' ? 'bg-danger text-on-danger' : 'bg-ink text-bg')}>
            {t.message}
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}

export function Tabs<T extends string>({ value, onChange, items }: { value: T; onChange: (v: T) => void; items: { value: T; label: string; count?: number }[] }) {
  return (
    <div role="tablist" className="flex gap-1 overflow-x-auto rounded-full border border-line bg-surface p-1">
      {items.map((i) => (
        <button key={i.value} role="tab" aria-selected={value === i.value} onClick={() => onChange(i.value)} className={cx('whitespace-nowrap rounded-full px-4 py-1.5 text-sm font-semibold transition', value === i.value ? 'bg-primary text-on-primary' : 'text-muted hover:text-ink')}>
          {i.label}{i.count != null && <span className="ml-1.5 font-normal">{i.count}</span>}
        </button>
      ))}
    </div>
  );
}

export { cx };
