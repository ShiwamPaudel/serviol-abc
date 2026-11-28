import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export function FilterToolbar({
  children,
  actions,
  summary,
  className,
}: {
  children: ReactNode;
  actions?: ReactNode;
  summary?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col gap-3", className)}>
      <div className="flex flex-wrap items-end gap-2">{children}</div>
      {summary || actions ? (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-3">{summary}</div>
          <div className="flex flex-wrap items-center gap-2">{actions}</div>
        </div>
      ) : null}
    </div>
  );
}

export function FilterField({ label, children, className }: { label: string; children: ReactNode; className?: string }) {
  return (
    <label className={cn("flex min-w-[9rem] flex-1 flex-col gap-1 sm:flex-none", className)}>
      <span className="text-xs text-fg-3">{label}</span>
      {children}
    </label>
  );
}

export const filterInputClass = "h-9";
export const filterSelectClass = "h-9";

export function FilterSummary({ children }: { children: ReactNode }) {
  return <span className="text-sm text-fg-3">{children}</span>;
}
