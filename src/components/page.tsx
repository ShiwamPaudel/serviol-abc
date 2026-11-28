import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export function PageHeader({
  title,
  description,
  eyebrow,
  actions,
}: {
  title: ReactNode;
  description?: ReactNode;
  eyebrow?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        {eyebrow ? <p className="mb-1 text-sm text-fg-3">{eyebrow}</p> : null}
        <h1 className="text-2xl font-medium text-fg">{title}</h1>
        {description ? <p className="mt-1 text-sm text-fg-3">{description}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  );
}

const dotTone = {
  amber: "bg-amber-500",
  green: "bg-positive",
  red: "bg-negative",
  teal: "bg-signal",
  grey: "bg-fg-3/50",
} as const;

export function StatusDot({ tone, children, className }: { tone: keyof typeof dotTone; children: ReactNode; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 whitespace-nowrap text-xs font-medium text-fg-2", className)}>
      <span className={cn("size-1.5 shrink-0 rounded-full", dotTone[tone])} aria-hidden />
      {children}
    </span>
  );
}

export function EmptyState({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="rounded-xl border border-dashed border-line-strong px-6 py-10 text-center">
      <p className="text-sm font-medium text-fg">{title}</p>
      {children ? <p className="mt-1 text-sm text-fg-3">{children}</p> : null}
    </div>
  );
}

export function Field({ label, hint, children, className }: { label: string; hint?: string; children: ReactNode; className?: string }) {
  return (
    <label className={cn("flex flex-col gap-1.5", className)}>
      <span className="text-sm font-medium text-fg-2">{label}</span>
      {children}
      {hint ? <span className="text-xs text-fg-3">{hint}</span> : null}
    </label>
  );
}

export function Detail({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-fg-3">{label}</dt>
      <dd className="mt-0.5 text-sm text-fg">{children}</dd>
    </div>
  );
}
