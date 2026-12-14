"use client";

import { Check, ChevronRight, X } from "lucide-react";
import Link from "next/link";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from "react";

export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(" ");

// ---------------------------------------------------------------- buttons

type Variant = "primary" | "secondary" | "danger" | "ghost" | "line" | "success";
const VARIANTS: Record<Variant, string> = {
  primary: "bg-slate-900 text-white hover:bg-slate-700 active:bg-slate-800",
  secondary: "bg-white text-slate-800 ring-1 ring-inset ring-slate-300 hover:bg-slate-50 active:bg-slate-100",
  danger: "bg-white text-red-600 ring-1 ring-inset ring-red-200 hover:bg-red-50 active:bg-red-100",
  ghost: "text-slate-600 hover:bg-slate-100 active:bg-slate-200",
  line: "bg-[#06C755] text-white hover:bg-[#05b34c] active:bg-[#049a41]",
  success: "bg-emerald-600 text-white hover:bg-emerald-700 active:bg-emerald-800",
};
// Phones get larger tap targets (44px for md); desktop tightens to the usual sizes.
const SIZES = {
  sm: "h-9 px-3 text-sm sm:h-8 sm:px-2.5 sm:text-xs",
  md: "h-11 px-4 text-[15px] sm:h-10 sm:text-sm",
  lg: "h-12 px-5 text-base",
};

export function Button({
  variant = "primary",
  size = "md",
  className,
  type = "button",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: keyof typeof SIZES }) {
  return (
    <button
      type={type}
      {...props}
      className={cx(
        "inline-flex shrink-0 select-none items-center justify-center gap-1.5 whitespace-nowrap rounded-xl font-semibold transition-colors",
        "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 disabled:pointer-events-none disabled:opacity-40",
        SIZES[size],
        VARIANTS[variant],
        className,
      )}
    />
  );
}

export function IconButton({ label, className, ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      {...props}
      className={cx(
        "inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-slate-600 transition-colors hover:bg-slate-100 active:bg-slate-200 sm:h-9 sm:w-9",
        "focus-visible:outline-2 focus-visible:outline-slate-900 disabled:opacity-30",
        className,
      )}
    />
  );
}

// ---------------------------------------------------------------- badges & cards

export type Tone = "gray" | "green" | "amber" | "red" | "blue" | "violet";
const TONES: Record<Tone, string> = {
  gray: "bg-slate-100 text-slate-700",
  green: "bg-emerald-50 text-emerald-700 ring-emerald-600/15",
  amber: "bg-amber-50 text-amber-800 ring-amber-600/20",
  red: "bg-red-50 text-red-700 ring-red-600/15",
  blue: "bg-sky-50 text-sky-700 ring-sky-600/15",
  violet: "bg-violet-50 text-violet-700 ring-violet-600/15",
};

export function Badge({ tone = "gray", children, className }: { tone?: Tone; children: ReactNode; className?: string }) {
  return (
    <span className={cx("inline-flex h-6 items-center whitespace-nowrap rounded-full px-2.5 text-xs font-semibold ring-1 ring-inset ring-transparent", TONES[tone], className)}>
      {children}
    </span>
  );
}

export function Card({
  title,
  actions,
  children,
  className,
  flush,
}: {
  title?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
  /** No inner padding: for lists and tables that run edge to edge. */
  flush?: boolean;
}) {
  return (
    <section className={cx("overflow-hidden rounded-2xl bg-white ring-1 ring-slate-200", className)}>
      {(title || actions) && (
        <header className="flex min-h-14 items-center justify-between gap-3 border-b border-slate-100 px-4 py-2 sm:px-5">
          <h2 className="text-[15px] font-bold text-slate-900">{title}</h2>
          {actions && <div className="flex items-center gap-2">{actions}</div>}
        </header>
      )}
      <div className={flush ? "" : "p-4 sm:p-5"}>{children}</div>
    </section>
  );
}

/** A tappable row in a list: the phone counterpart of a table row. */
export function ListLink({ href, children, className }: { href: string; children: ReactNode; className?: string }) {
  return (
    <Link href={href} className={cx("flex items-center gap-3 px-4 py-3.5 transition-colors hover:bg-slate-50 active:bg-slate-100 sm:px-5", className)}>
      <div className="min-w-0 flex-1">{children}</div>
      <ChevronRight size={18} className="shrink-0 text-slate-300" aria-hidden />
    </Link>
  );
}

// ---------------------------------------------------------------- form controls

export function Field({ label, hint, children, className }: { label: string; hint?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <label className={cx("block", className)}>
      <span className="mb-1.5 block text-[13px] font-semibold text-slate-700">{label}</span>
      {children}
      {hint && <span className="mt-1.5 block text-xs leading-relaxed text-slate-500">{hint}</span>}
    </label>
  );
}

// 16px text on phones stops iOS from zooming into the field.
const controlCls =
  "rounded-xl border-0 bg-white text-base text-slate-900 ring-1 ring-inset ring-slate-300 transition-shadow placeholder:text-slate-400 focus:ring-2 focus:ring-slate-900 focus:outline-none disabled:bg-slate-50 disabled:text-slate-500 sm:text-sm";

/** Full width unless the caller sets its own width. */
const sized = (extra?: string) => cx(!/(^|\s)w-/.test(extra ?? "") && "w-full", extra);

/** Callers that set their own left padding (for a leading icon) keep it at every breakpoint. */
const inputPad = (extra?: string) => (/(^|\s)pl-/.test(extra ?? "") ? "pr-3.5 sm:pr-3" : "px-3.5 sm:px-3");

export const Input = ({ className, ...p }: InputHTMLAttributes<HTMLInputElement>) => (
  <input {...p} className={cx(controlCls, "h-11 sm:h-10", inputPad(className), sized(className))} />
);
export const Textarea = ({ className, ...p }: TextareaHTMLAttributes<HTMLTextAreaElement>) => (
  <textarea {...p} className={cx(controlCls, "px-3.5 py-2.5 leading-relaxed sm:px-3 sm:py-2", sized(className))} />
);
export const Select = ({ className, ...p }: SelectHTMLAttributes<HTMLSelectElement>) => (
  <select {...p} className={cx(controlCls, "select-chevron h-11 appearance-none pl-3.5 pr-10 sm:h-10 sm:pl-3", sized(className))} />
);

export function Checkbox({ checked, onChange, label, disabled }: { checked: boolean; onChange: (v: boolean) => void; label: ReactNode; disabled?: boolean }) {
  return (
    <label className={cx("flex min-h-11 cursor-pointer items-center gap-3 text-[15px] sm:min-h-9 sm:text-sm", disabled && "cursor-not-allowed opacity-50")}>
      <span className={cx("flex h-5 w-5 shrink-0 items-center justify-center rounded-md ring-1 ring-inset transition-colors", checked ? "bg-slate-900 ring-slate-900" : "bg-white ring-slate-300")}>
        {checked && <Check size={14} strokeWidth={3} className="text-white" />}
      </span>
      <input type="checkbox" className="sr-only" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />
      <span className="min-w-0">{label}</span>
    </label>
  );
}

/** Horizontally scrollable filter pills; the phone-friendly replacement for a status dropdown. */
export function Chips<T extends string>({
  value,
  onChange,
  options,
  label,
}: {
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: string; count?: number }[];
  label: string;
}) {
  return (
    <div role="radiogroup" aria-label={label} className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:px-0">
      {options.map((o) => {
        const on = o.value === value;
        return (
          <button
            key={o.value}
            role="radio"
            aria-checked={on}
            onClick={() => onChange(o.value)}
            className={cx(
              "inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-sm font-semibold transition-colors sm:h-8 sm:px-3 sm:text-[13px]",
              on ? "bg-slate-900 text-white" : "bg-white text-slate-700 ring-1 ring-inset ring-slate-300 hover:bg-slate-50",
            )}
          >
            {o.label}
            {o.count !== undefined && <span className={cx("tabular-nums text-xs", on ? "text-white/70" : "text-slate-400")}>{o.count}</span>}
          </button>
        );
      })}
    </div>
  );
}

// ---------------------------------------------------------------- dialogs

/** A bottom sheet on phones and a centred dialog from sm up. */
export function Modal({
  open,
  title,
  onClose,
  children,
  footer,
  wide,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  wide?: boolean;
}) {
  const panel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    panel.current?.focus();
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 sm:items-center sm:p-6" onMouseDown={onClose}>
      <div
        ref={panel}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onMouseDown={(e) => e.stopPropagation()}
        className={cx(
          "animate-sheet flex max-h-[92dvh] w-full flex-col rounded-t-3xl bg-white shadow-2xl outline-none sm:max-h-[88dvh] sm:rounded-2xl",
          wide ? "sm:max-w-3xl" : "sm:max-w-lg",
        )}
      >
        <div className="mx-auto mt-2 h-1 w-10 rounded-full bg-slate-300 sm:hidden" aria-hidden />
        <header className="flex items-center justify-between gap-2 px-5 pb-2 pt-3 sm:border-b sm:border-slate-100 sm:py-3">
          <h2 className="text-lg font-bold text-slate-900 sm:text-base">{title}</h2>
          <IconButton label="閉じる" onClick={onClose} className="-mr-2">
            <X size={20} />
          </IconButton>
        </header>
        <div className="flex-1 overflow-y-auto overscroll-contain px-5 py-4">{children}</div>
        {footer && (
          <footer className="flex gap-2 border-t border-slate-100 px-5 pb-[max(12px,env(safe-area-inset-bottom))] pt-3 sm:justify-end sm:pb-3 [&>*]:flex-1 sm:[&>*]:flex-none">
            {footer}
          </footer>
        )}
      </div>
    </div>
  );
}

type ConfirmOptions = { title: string; message?: ReactNode; confirmLabel?: string; danger?: boolean };
const ConfirmContext = createContext<(o: ConfirmOptions) => Promise<boolean>>(async () => false);

/** In-app confirmation (bottom sheet on phones) instead of the browser's confirm(). */
export function ConfirmProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<(ConfirmOptions & { resolve: (v: boolean) => void }) | null>(null);
  const ask = useCallback((o: ConfirmOptions) => new Promise<boolean>((resolve) => setState({ ...o, resolve })), []);
  const close = (v: boolean) => {
    state?.resolve(v);
    setState(null);
  };
  return (
    <ConfirmContext.Provider value={ask}>
      {children}
      <Modal
        open={!!state}
        title={state?.title ?? ""}
        onClose={() => close(false)}
        footer={
          <>
            <Button variant="secondary" onClick={() => close(false)}>
              キャンセル
            </Button>
            <Button variant={state?.danger ? "danger" : "primary"} onClick={() => close(true)}>
              {state?.confirmLabel ?? "OK"}
            </Button>
          </>
        }
      >
        {state?.message && <div className="whitespace-pre-line text-[15px] leading-relaxed text-slate-700 sm:text-sm">{state.message}</div>}
      </Modal>
    </ConfirmContext.Provider>
  );
}

export const useConfirm = () => useContext(ConfirmContext);

// ---------------------------------------------------------------- tables & empty states

export function Empty({ children, icon }: { children: ReactNode; icon?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-2 px-4 py-10 text-center text-sm text-slate-500">
      {icon && <div className="text-slate-300">{icon}</div>}
      {children}
    </div>
  );
}

export function Table({ head, children }: { head: ReactNode[]; children: ReactNode }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-sm">
        <thead>
          <tr className="border-b border-slate-200 bg-slate-50/60 text-xs text-slate-500">
            {head.map((h, i) => (
              <th key={i} className="whitespace-nowrap px-4 py-2.5 font-semibold first:pl-5 last:pr-5">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">{children}</tbody>
      </table>
    </div>
  );
}

export const Td = ({ children, className }: { children?: ReactNode; className?: string }) => (
  <td className={cx("px-4 py-3 align-middle first:pl-5 last:pr-5", className)}>{children}</td>
);

/** Small label/value pair used inside phone cards. */
export function Meta({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-[11px] font-medium text-slate-500">{label}</dt>
      <dd className="truncate text-sm font-semibold text-slate-900 tabular-nums">{children}</dd>
    </div>
  );
}
