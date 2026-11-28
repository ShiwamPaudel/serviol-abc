import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva("inline-flex items-center gap-1.5 whitespace-nowrap rounded-md px-2 py-0.5 text-xs font-medium", {
  variants: {
    variant: {
      default: "bg-brand/10 text-brand",
      blue: "bg-brand/8 text-brand",
      green: "bg-positive/10 text-[#15803d]",
      amber: "bg-amber-500/12 text-warning",
      rose: "bg-negative/10 text-[#b91c1c]",
      slate: "bg-raised text-fg-2",
    },
  },
  defaultVariants: { variant: "default" },
});

export function Badge({ className, variant, ...props }: React.HTMLAttributes<HTMLSpanElement> & VariantProps<typeof badgeVariants>) {
  return <span className={cn(badgeVariants({ variant, className }))} {...props} />;
}
