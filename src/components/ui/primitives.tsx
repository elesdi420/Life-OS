"use client";

import React, { useEffect } from "react";
import { X, AlertTriangle, Info, ShieldAlert, CheckCircle2, ChevronDown, ChevronUp } from "lucide-react";
import { cn } from "@/lib/utils";
import { useLocalStorageValue } from "@/hooks/useLocalStorageState";

const BUTTON_BASE =
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full text-sm font-medium transition-all duration-150 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007AFF] disabled:pointer-events-none disabled:opacity-45 cursor-pointer select-none";

const BUTTON_VARIANTS = {
  primary:
    "bg-[#007AFF] text-white hover:bg-[#0066D6] dark:bg-[#0A84FF] dark:hover:bg-[#3399FF] shadow-[inset_0_1px_0_rgba(255,255,255,0.35),0_2px_8px_rgba(0,122,255,0.28)]",
  secondary:
    "bg-slate-900/[0.06] text-slate-900 hover:bg-slate-900/[0.11] dark:bg-white/[0.1] dark:text-slate-100 dark:hover:bg-white/[0.16] backdrop-blur-md",
  outline:
    "border border-slate-900/12 bg-white/70 text-slate-800 hover:bg-white/95 shadow-[inset_0_1px_0_rgba(255,255,255,0.85),0_1px_3px_rgba(15,23,42,0.05)] backdrop-blur-md dark:border-white/15 dark:bg-white/[0.07] dark:text-slate-100 dark:hover:bg-white/[0.13] dark:shadow-none",
  ghost:
    "text-slate-700 hover:bg-slate-900/[0.06] dark:text-slate-300 dark:hover:bg-white/[0.09]",
  danger:
    "bg-[#FF3B30] text-white hover:bg-[#E02E24] dark:bg-[#FF453A] dark:hover:bg-[#FF6961] shadow-[inset_0_1px_0_rgba(255,255,255,0.3),0_2px_8px_rgba(255,59,48,0.28)]",
  success:
    "bg-[#34C759] text-white hover:bg-[#28B14B] dark:bg-[#30D158] dark:hover:bg-[#4CD96E] shadow-[inset_0_1px_0_rgba(255,255,255,0.3),0_2px_8px_rgba(52,199,89,0.28)]",
} as const;

const BUTTON_SIZES = {
  sm: "h-7.5 px-3 text-xs",
  md: "h-9 px-4 text-[13px]",
  lg: "h-10 px-5 text-sm",
  icon: "h-8.5 w-8.5 p-0",
} as const;

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: keyof typeof BUTTON_VARIANTS;
  size?: keyof typeof BUTTON_SIZES;
}

export function Button({
  className,
  variant = "primary",
  size = "md",
  type = "button",
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={cn(BUTTON_BASE, BUTTON_VARIANTS[variant], BUTTON_SIZES[size], className)}
      {...props}
    />
  );
}

export function Card({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "tahoe-glass rounded-[20px] transition-shadow duration-200",
        className,
      )}
      {...props}
    />
  );
}

export function CardHeader({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn("flex flex-col gap-1 px-5 pt-5 pb-3", className)}
      {...props}
    />
  );
}

export function CardTitle({
  className,
  ...props
}: React.HTMLAttributes<HTMLHeadingElement>) {
  return (
    <h2
      className={cn(
        "text-[15px] font-semibold tracking-[-0.015em] text-slate-900 dark:text-slate-50",
        className,
      )}
      {...props}
    />
  );
}

export function CardDescription({
  className,
  ...props
}: React.HTMLAttributes<HTMLParagraphElement>) {
  return (
    <p
      className={cn("text-xs text-slate-500 dark:text-slate-400", className)}
      {...props}
    />
  );
}

export function CardContent({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("px-5 pb-5", className)} {...props} />;
}

export function Badge({
  className,
  children,
  ...props
}: React.HTMLAttributes<HTMLSpanElement>) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px] font-medium backdrop-blur-xs",
        className,
      )}
      {...props}
    >
      {children}
    </span>
  );
}

export function DemoBadge({ className }: { className?: string }) {
  return (
    <Badge
      className={cn(
        "border border-amber-400/50 bg-amber-400/15 text-amber-900 dark:border-amber-400/30 dark:bg-amber-400/15 dark:text-amber-200 font-semibold uppercase tracking-wide text-[10px]",
        className,
      )}
      title="Bản ghi dữ liệu mẫu DEMO — có thể xóa riêng mà không ảnh hưởng dữ liệu thật"
    >
      DEMO
    </Badge>
  );
}

export function Label({
  className,
  ...props
}: React.LabelHTMLAttributes<HTMLLabelElement>) {
  return (
    <label
      className={cn(
        "block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5",
        className,
      )}
      {...props}
    />
  );
}

export const Input = React.forwardRef<
  HTMLInputElement,
  React.InputHTMLAttributes<HTMLInputElement>
>(({ className, ...props }, ref) => (
  <input
    ref={ref}
    className={cn(
      "tahoe-input flex h-9 w-full rounded-xl px-3 py-1.5 text-[13px] text-slate-900 placeholder:text-slate-400 transition-all focus:border-[#007AFF] focus:outline-none focus:ring-2 focus:ring-[#007AFF]/25 disabled:cursor-not-allowed disabled:opacity-50 dark:text-slate-100 dark:placeholder:text-slate-500",
      className,
    )}
    {...props}
  />
));
Input.displayName = "Input";

export const Textarea = React.forwardRef<
  HTMLTextAreaElement,
  React.TextareaHTMLAttributes<HTMLTextAreaElement>
>(({ className, ...props }, ref) => (
  <textarea
    ref={ref}
    className={cn(
      "tahoe-input flex min-h-[78px] w-full rounded-xl px-3 py-2 text-[13px] text-slate-900 placeholder:text-slate-400 transition-all focus:border-[#007AFF] focus:outline-none focus:ring-2 focus:ring-[#007AFF]/25 disabled:cursor-not-allowed disabled:opacity-50 dark:text-slate-100 dark:placeholder:text-slate-500",
      className,
    )}
    {...props}
  />
));
Textarea.displayName = "Textarea";

export const Select = React.forwardRef<
  HTMLSelectElement,
  React.SelectHTMLAttributes<HTMLSelectElement>
>(({ className, children, ...props }, ref) => (
  <select
    ref={ref}
    className={cn(
      "tahoe-input flex h-9 w-full rounded-xl px-3 py-1.5 text-[13px] text-slate-900 transition-all focus:border-[#007AFF] focus:outline-none focus:ring-2 focus:ring-[#007AFF]/25 disabled:cursor-not-allowed disabled:opacity-50 dark:text-slate-100",
      className,
    )}
    {...props}
  >
    {children}
  </select>
));
Select.displayName = "Select";

export function Modal({
  open,
  onClose,
  title,
  description,
  children,
  maxWidthClass = "max-w-xl",
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: React.ReactNode;
  maxWidthClass?: string;
}) {
  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-4 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className={cn(
          "tahoe-glass-strong relative flex max-h-[90vh] w-full flex-col overflow-hidden rounded-[26px]",
          maxWidthClass,
        )}
      >
        <div className="flex items-start justify-between gap-4 border-b border-slate-900/[0.07] px-6 py-4 dark:border-white/[0.08]">
          <div>
            <h3 className="text-base font-semibold tracking-[-0.015em] text-slate-900 dark:text-slate-50">
              {title}
            </h3>
            {description && (
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                {description}
              </p>
            )}
          </div>
          <Button
            variant="secondary"
            size="icon"
            className="h-7.5 w-7.5"
            onClick={onClose}
            aria-label="Đóng hộp thoại"
          >
            <X className="h-3.5 w-3.5" />
          </Button>
        </div>
        <div className="overflow-y-auto px-6 py-4">{children}</div>
      </div>
    </div>
  );
}

/**
 * macOS Tahoe Liquid Glass + Jira Slide-Over Drawer
 */
export function SlideOverDrawer({
  open,
  onClose,
  title,
  headerLeft,
  headerRight,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  headerLeft?: React.ReactNode;
  headerRight?: React.ReactNode;
  children: React.ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-950/40 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="tahoe-glass-strong m-0 sm:m-3 flex h-full sm:h-[calc(100%-24px)] w-full max-w-4xl flex-col overflow-hidden sm:rounded-[26px]">
        <div className="flex items-center justify-between gap-3 border-b border-slate-900/[0.08] px-5 py-3.5 dark:border-white/[0.09]">
          <div className="min-w-0 flex-1">{headerLeft ?? <span className="text-sm font-semibold">{title}</span>}</div>
          <div className="flex items-center gap-1.5 shrink-0">
            {headerRight}
            <Button
              variant="secondary"
              size="icon"
              className="h-7.5 w-7.5"
              onClick={onClose}
              aria-label="Đóng bảng chi tiết"
            >
              <X className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>
        <div className="flex-1 overflow-y-auto">{children}</div>
      </div>
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon?: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-900/15 bg-white/40 px-6 py-10 text-center backdrop-blur-md dark:border-white/15 dark:bg-white/[0.03]">
      {icon && (
        <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-2xl bg-[#007AFF]/10 text-[#007AFF] dark:bg-[#0A84FF]/15 dark:text-[#409CFF]">
          {icon}
        </div>
      )}
      <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
        {title}
      </h3>
      <p className="mt-1 max-w-md text-xs text-slate-500 dark:text-slate-400">
        {description}
      </p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function AlertBanner({
  tone = "info",
  title,
  children,
  action,
  className,
  collapsibleKey,
  compactLabel,
}: {
  tone?: "info" | "warning" | "danger" | "success";
  title?: string;
  children: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
  collapsibleKey?: string;
  compactLabel?: string;
}) {
  const [collapsedVal, setCollapsedVal] = useLocalStorageValue(
    collapsibleKey ? `pos-banner-collapsed:${collapsibleKey}` : undefined,
    "0",
  );
  const collapsed = Boolean(collapsibleKey && collapsedVal === "1");

  const toggleCollapsed = () => {
    setCollapsedVal(collapsed ? "0" : "1");
  };

  const styles = {
    info: "border-[#007AFF]/25 bg-[#007AFF]/[0.08] text-slate-900 dark:border-[#0A84FF]/30 dark:bg-[#0A84FF]/[0.14] dark:text-blue-50",
    warning:
      "border-[#FF9500]/30 bg-[#FF9500]/[0.1] text-amber-950 dark:border-[#FF9F0A]/30 dark:bg-[#FF9F0A]/[0.14] dark:text-amber-50",
    danger:
      "border-[#FF3B30]/30 bg-[#FF3B30]/[0.1] text-red-950 dark:border-[#FF453A]/35 dark:bg-[#FF453A]/[0.15] dark:text-red-50",
    success:
      "border-[#34C759]/30 bg-[#34C759]/[0.1] text-emerald-950 dark:border-[#30D158]/30 dark:bg-[#30D158]/[0.14] dark:text-emerald-50",
  };
  const iconColors = {
    info: "text-[#007AFF] dark:text-[#409CFF]",
    warning: "text-[#FF9500] dark:text-[#FF9F0A]",
    danger: "text-[#FF3B30] dark:text-[#FF453A]",
    success: "text-[#34C759] dark:text-[#30D158]",
  };
  const Icon =
    tone === "warning"
      ? AlertTriangle
      : tone === "danger"
        ? ShieldAlert
        : tone === "success"
          ? CheckCircle2
          : Info;

  if (collapsibleKey && collapsed) {
    return (
      <div
        className={cn(
          "flex items-center justify-between gap-2 rounded-xl border px-3 py-1.5 text-[11px] backdrop-blur-xl",
          styles[tone],
          className,
        )}
        role="status"
      >
        <button
          type="button"
          onClick={toggleCollapsed}
          className="flex items-center gap-2 text-left font-medium hover:opacity-100 opacity-90 cursor-pointer min-w-0"
          aria-expanded={false}
        >
          <Icon className={cn("h-3.5 w-3.5 shrink-0", iconColors[tone])} />
          <span className="truncate">{compactLabel ?? title ?? "Thông tin quy tắc / Policy note"}</span>
          <ChevronDown className="h-3.5 w-3.5 shrink-0 opacity-70" />
        </button>
        {action && <div className="shrink-0">{action}</div>}
      </div>
    );
  }

  return (
    <div
      className={cn(
        "flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-xs backdrop-blur-xl",
        styles[tone],
        className,
      )}
      role="status"
    >
      <div className="flex items-start gap-2.5 min-w-0">
        <Icon className={cn("mt-0.5 h-4 w-4 shrink-0", iconColors[tone])} />
        <div className="min-w-0">
          {title && <p className="font-semibold">{title}</p>}
          <div className="leading-relaxed opacity-90">{children}</div>
        </div>
      </div>
      <div className="flex items-center gap-1.5 shrink-0">
        {action && <div>{action}</div>}
        {collapsibleKey && (
          <button
            type="button"
            onClick={toggleCollapsed}
            className="inline-flex h-6.5 w-6.5 items-center justify-center rounded-full opacity-70 hover:opacity-100 hover:bg-black/[0.06] dark:hover:bg-white/[0.1] transition-colors cursor-pointer"
            aria-label="Thu gọn thông báo"
            aria-expanded={true}
            title="Thu gọn / Collapse"
          >
            <ChevronUp className="h-3.5 w-3.5" />
          </button>
        )}
      </div>
    </div>
  );
}
