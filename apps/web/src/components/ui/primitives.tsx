"use client";

import Link from "next/link";
import { forwardRef } from "react";
import { cn } from "@/lib/cn";
import { useMounted } from "@/lib/hooks";

type Variant = "primary" | "secondary" | "ghost" | "danger" | "dark" | "coral";
type Size = "sm" | "md" | "lg";

const VARIANTS: Record<Variant, string> = {
  primary:
    "bg-brand-400 text-brand-900 shadow-brand hover:-translate-y-0.5 hover:bg-[#21bdb8] disabled:translate-y-0 disabled:bg-brand-100 disabled:text-brand-700/50 disabled:shadow-none",
  secondary: "bg-white text-ink ring-1 ring-ink/10 hover:bg-ink/[0.03] hover:ring-ink/20 disabled:text-ink-faint",
  ghost: "text-ink-soft hover:bg-ink/5 hover:text-ink disabled:text-ink-faint",
  danger: "bg-rose-600 text-white hover:bg-rose-700 disabled:bg-rose-300",
  dark: "bg-brand-600 text-white shadow-brand hover:-translate-y-0.5 hover:bg-brand-700 disabled:bg-brand-300",
  coral: "bg-white text-ink hover:bg-white/90",
};

const SIZES: Record<Size, string> = {
  sm: "h-8 gap-1.5 px-3 text-xs",
  md: "h-9 gap-2 px-4 text-[13px]",
  lg: "h-11 gap-2 px-5 text-sm",
};

const BASE =
  "inline-flex shrink-0 items-center justify-center rounded-lg font-medium whitespace-nowrap transition duration-200 active:scale-[0.97] [&>svg:last-child]:transition-transform hover:[&>svg:last-child]:translate-x-0.5 disabled:cursor-not-allowed disabled:active:scale-100 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-200";

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  loading?: boolean;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = "primary", size = "md", loading, className, children, disabled, ...props },
  ref,
) {
  return (
    <button
      ref={ref}
      className={cn(BASE, VARIANTS[variant], SIZES[size], className)}
      disabled={disabled || loading}
      {...props}
    >
      {loading && <Spinner className="size-4" />}
      {children}
    </button>
  );
});

export function ButtonLink({
  href,
  variant = "primary",
  size = "md",
  className,
  children,
}: {
  href: string;
  variant?: Variant;
  size?: Size;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <Link href={href} className={cn(BASE, VARIANTS[variant], SIZES[size], className)}>
      {children}
    </Link>
  );
}

export function Spinner({ className }: { className?: string }) {
  return (
    <svg className={cn("animate-spin", className)} viewBox="0 0 24 24" fill="none" aria-hidden>
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity="0.25" strokeWidth="3" />
      <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

export function Avatar({
  name,
  color,
  size = 36,
  className,
}: {
  name: string;
  color: string;
  size?: number;
  className?: string;
}) {
  const initials = name
    .split(" ")
    .map((p) => p[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-full bg-brand-100 font-semibold text-brand-700 ring-2 ring-white",
        className,
      )}
      style={{ width: size, height: size, fontSize: size * 0.36 }}
      data-color={color}
      aria-hidden
    >
      {initials}
    </span>
  );
}

export function Chip({
  children,
  tone = "neutral",
  className,
}: {
  children: React.ReactNode;
  tone?: "neutral" | "brand" | "coral" | "green" | "amber" | "red" | "blue";
  className?: string;
}) {
  const tones = {
    neutral: "bg-ink/[0.05] text-ink-soft",
    brand: "bg-brand-50 text-brand-700",
    coral: "bg-ink/[0.05] text-ink",
    green: "bg-emerald-50 text-emerald-700",
    amber: "bg-amber-50 text-amber-700 ring-1 ring-amber-200",
    red: "bg-rose-50 text-rose-700",
    blue: "bg-ink/[0.05] text-ink-soft",
  };
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold",
        tones[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

export function ProgressBar({
  value,
  className,
  barClassName,
}: {
  value: number;
  className?: string;
  barClassName?: string;
}) {
  const mounted = useMounted();
  return (
    <div className={cn("h-2 w-full overflow-hidden rounded-full bg-ink/[0.07]", className)}>
      <div
        className={cn("h-full rounded-full bg-brand-600 transition-[width] duration-1000 ease-out", barClassName)}
        style={{ width: mounted ? `${Math.max(0, Math.min(100, value))}%` : 0 }}
      />
    </div>
  );
}

export function PageHeader({
  title,
  subtitle,
  actions,
  eyebrow,
}: {
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  actions?: React.ReactNode;
  eyebrow?: React.ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        {eyebrow && (
          <div className="mb-1 text-[11px] font-semibold tracking-wider text-ink-faint uppercase">{eyebrow}</div>
        )}
        <h1 className="font-display text-xl leading-tight font-semibold tracking-tight">
          {typeof title === "string" ? <Words text={title} /> : title}
        </h1>
        {subtitle && <p className="mt-1 text-[13px] text-ink-soft">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export const inputClass =
  "h-10 w-full rounded-lg border border-ink/10 bg-white px-3 text-sm text-ink placeholder:text-ink-faint transition focus:border-brand-400 focus:ring-4 focus:ring-brand-100 focus:outline-none";

/** Headline that appears word by word. */
export function Words({
  text,
  delay = 0,
  step = 70,
  className,
}: {
  text: string;
  delay?: number;
  step?: number;
  className?: string;
}) {
  return (
    <span className={className} aria-label={text}>
      {text.split(" ").map((w, i) => (
        <span
          key={i}
          aria-hidden
          className="animate-word inline-block"
          style={{ animationDelay: `${delay + i * step}ms` }}
        >
          {w}
          {"\u00a0"}
        </span>
      ))}
    </span>
  );
}
