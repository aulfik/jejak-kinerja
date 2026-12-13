import React from "react";
import { Loader2 } from "lucide-react";

/**
 * Small Notion-style building blocks shared by every page
 * (page header, callout, select tags, database view tabs, buttons, menu labels).
 */

export type ButtonVariant = "primary" | "blue" | "hint" | "red" | "white";
export type ButtonSize = "xs" | "sm" | "md" | "lg";

const BUTTON_VARIANTS: Record<ButtonVariant, string> = {
  primary: "border border-border-button text-primary",
  blue: "border border-border bg-blue font-medium text-white shadow-xs hover:bg-blue-hover hover:text-white disabled:bg-blue/40",
  hint: "font-medium text-muted",
  red: "border border-red/50 text-red hover:bg-red/10 focus:bg-red/10",
  white: "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50",
};

const BUTTON_SIZES: Record<ButtonSize, string> = {
  xs: "h-6 px-1.5 text-xs",
  sm: "h-8 px-3",
  md: "h-9 px-4 py-2",
  lg: "h-10 rounded-md px-8",
};

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
}

/** Notion-style button supporting primary, blue, hint, red, and white variants. */
export function Button({
  variant = "primary",
  size = "sm",
  loading = false,
  disabled,
  className = "",
  children,
  ...props
}: ButtonProps) {
  const sizeClass =
    size === "sm"
      ? `${/\bh-\S+/.test(className) ? "" : "h-8"} ${/\bpx-\S+/.test(className) ? "" : "px-3"}`.trim()
      : BUTTON_SIZES[size];

  return (
    <button
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={`inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-sm text-sm font-normal whitespace-nowrap select-none transition-colors hover:bg-default/5 disabled:cursor-not-allowed disabled:bg-transparent disabled:opacity-40 [&_svg]:block [&_svg]:shrink-0 ${BUTTON_VARIANTS[variant]} ${sizeClass} ${className}`}
      {...props}
    >
      {loading && <Loader2 className="size-3.5 motion-safe:animate-spin" aria-hidden="true" />}
      {children}
    </button>
  );
}

export interface MenuLabelProps extends React.HTMLAttributes<HTMLDivElement> {
  title?: string;
}

/** Section label inside sidebar navigation menus. */
export function MenuLabel({ title, className = "", children, ...props }: MenuLabelProps) {
  return (
    <div
      className={`my-1 flex items-center px-3.5 text-[12px] font-medium text-secondary select-none ${className}`}
      {...props}
    >
      {title}
      {children}
    </div>
  );
}

export interface PageHeaderProps {
  icon?: React.ReactNode;
  title: React.ReactNode;
  description?: React.ReactNode;
  actions?: React.ReactNode;
  children?: React.ReactNode;
  className?: string;
}

/** Page header: large emoji icon, big title, muted description, actions. */
export function PageHeader({
  icon,
  title,
  description,
  actions,
  children,
  className = "",
}: PageHeaderProps) {
  return (
    <header className={`pb-5 ${className}`}>
      {icon && (
        <div className="mb-3 text-[52px] leading-none select-none" aria-hidden="true">
          {icon}
        </div>
      )}
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
        <div className="min-w-[min(100%,20rem)] flex-1">
          <h1 className="text-[30px] font-bold tracking-[-0.02em] leading-[1.2] text-slate-800 sm:text-[34px]">
            {title}
          </h1>
          {description && (
            <p className="mt-1.5 max-w-[760px] text-[14px] leading-relaxed text-slate-500">
              {description}
            </p>
          )}
        </div>
        {actions && <div className="flex max-w-full flex-wrap items-center gap-2">{actions}</div>}
      </div>
      {children}
    </header>
  );
}

export type CalloutTone = "gray" | "blue" | "green" | "yellow" | "orange" | "red" | "purple";

const CALLOUT_TONES: Record<CalloutTone, string> = {
  gray: "bg-slate-100/80",
  blue: "bg-blue-50",
  green: "bg-green-50",
  yellow: "bg-yellow-50",
  orange: "bg-orange-50",
  red: "bg-red-50",
  purple: "bg-purple-50",
};

export interface CalloutProps {
  icon?: React.ReactNode;
  tone?: CalloutTone;
  className?: string;
  children: React.ReactNode;
}

/** Callout block: soft background with an emoji on the left. */
export function Callout({ icon = "💡", tone = "gray", className = "", children }: CalloutProps) {
  return (
    <div
      className={`flex items-start gap-3 rounded-md px-4 py-3 text-[14px] leading-relaxed text-slate-700 ${
        CALLOUT_TONES[tone] || CALLOUT_TONES.gray
      } ${className}`}
    >
      <span className="shrink-0 text-[18px] leading-6 select-none" aria-hidden="true">
        {icon}
      </span>
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}

export type TagColor =
  | "default"
  | "gray"
  | "brown"
  | "orange"
  | "yellow"
  | "green"
  | "blue"
  | "purple"
  | "pink"
  | "red";

const TAG_COLORS: Record<TagColor, string> = {
  default: "bg-slate-200/80 text-slate-800",
  gray: "bg-slate-200 text-slate-800",
  brown: "bg-orange-100 text-orange-900",
  orange: "bg-orange-100 text-orange-900",
  yellow: "bg-yellow-100 text-yellow-900",
  green: "bg-green-100 text-green-900",
  blue: "bg-blue-100 text-blue-900",
  purple: "bg-purple-100 text-purple-900",
  pink: "bg-pink-100 text-pink-900",
  red: "bg-red-100 text-red-900",
};

export interface TagProps extends React.HTMLAttributes<HTMLSpanElement> {
  color?: TagColor;
  className?: string;
  children: React.ReactNode;
}

/** Notion "select" property tag. */
export function Tag({ color = "default", className = "", children, ...props }: TagProps) {
  return (
    <span
      className={`inline-flex h-5 max-w-full items-center gap-1 truncate rounded-[4px] px-1.5 text-[12px] leading-5 whitespace-nowrap ${
        TAG_COLORS[color] || TAG_COLORS.default
      } ${className}`}
      {...props}
    >
      {children}
    </span>
  );
}

export interface ViewTabsProps {
  className?: string;
  children: React.ReactNode;
}

/**
 * Database view tabs (like Notion's "Table / Board / Calendar" switcher).
 * Place inside a container with `border-b`; the active tab draws a 2px line
 * on its bottom edge with an inset shadow so overflow scrolling never clips it.
 */
export function ViewTabs({ className = "", children }: ViewTabsProps) {
  return (
    <div role="tablist" className={`flex items-end gap-0.5 overflow-x-auto ${className}`}>
      {children}
    </div>
  );
}

export interface ViewTabProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  active?: boolean;
  icon?: React.ComponentType<{ className?: string }>;
  children: React.ReactNode;
  className?: string;
}

export function ViewTab({
  active,
  icon: Icon,
  children,
  className = "",
  ...props
}: ViewTabProps) {
  return (
    <button
      type="button"
      role="tab"
      aria-selected={!!active}
      className={`flex h-9 shrink-0 items-center gap-1.5 rounded-t-md px-2 text-[14px] transition-colors hover:bg-slate-100 ${
        active ? "font-medium text-slate-800 shadow-[inset_0_-2px_0_#37352f]" : "text-slate-500"
      } ${className}`}
      {...props}
    >
      {Icon && <Icon className="size-4 shrink-0" />}
      {children}
    </button>
  );
}

export interface PillProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  active?: boolean;
  className?: string;
  children: React.ReactNode;
}

/** Rounded filter pill (Notion database filter chip). */
export function Pill({ active, className = "", children, ...props }: PillProps) {
  return (
    <button
      type="button"
      className={`inline-flex h-7 shrink-0 items-center gap-1.5 rounded-full border px-2.5 text-[13px] transition-colors ${
        active
          ? "border-blue-200 bg-blue-50 text-blue-700"
          : "border-slate-200 text-slate-600 hover:bg-slate-100"
      } ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}

/** Quiet select that looks like a Notion property/filter button. */
export const selectClass =
  "h-8 rounded-md border border-slate-200 bg-white px-2 text-[14px] text-slate-700 hover:bg-slate-50 cursor-pointer";

export const inputClass =
  "h-8 w-full rounded-md border border-slate-200 bg-slate-50/60 px-2.5 text-[14px] text-slate-800 placeholder:text-slate-400";

export interface SectionTitleProps {
  children: React.ReactNode;
  meta?: React.ReactNode;
  className?: string;
}

/** Section heading inside a page (Notion H3-ish). */
export function SectionTitle({ children, meta, className = "" }: SectionTitleProps) {
  return (
    <div className={`mb-2 flex flex-wrap items-baseline gap-x-3 gap-y-1 ${className}`}>
      <h2 className="text-[18px] font-semibold tracking-[-0.01em] text-slate-800">{children}</h2>
      {meta && <span className="text-[13px] text-slate-500">{meta}</span>}
    </div>
  );
}
