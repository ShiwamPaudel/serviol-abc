import * as React from "react";
import { cn } from "@/lib/utils";

export const fieldClass =
  "w-full rounded-lg border border-line-strong bg-surface px-3 text-sm text-fg outline-none transition-[border-color,box-shadow] duration-150 placeholder:text-fg-3 focus:border-brand focus:ring-2 focus:ring-brand/15 disabled:bg-raised disabled:text-fg-3 [&[readonly]]:bg-raised";

export const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(({ className, ...props }, ref) => (
  <input ref={ref} className={cn(fieldClass, "h-10", className)} {...props} />
));
Input.displayName = "Input";
