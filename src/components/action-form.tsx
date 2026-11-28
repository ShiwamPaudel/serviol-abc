"use client";

import type { ReactNode } from "react";
import { useFormStatus } from "react-dom";
import { toast } from "sonner";
import { Button, type ButtonProps } from "@/components/ui/button";

type Result = { error?: string; message?: string } | void;

/** Runs a server action and reports its result as a toast. */
export function ActionForm({
  action,
  children,
  className,
  confirmText,
  onSuccess,
}: {
  action: (formData: FormData) => Promise<Result>;
  children: ReactNode;
  className?: string;
  confirmText?: string;
  onSuccess?: () => void;
}) {
  return (
    <form
      className={className}
      action={async (formData) => {
        if (confirmText && !window.confirm(confirmText)) return;
        const result = await action(formData);
        if (result?.error) toast.error(result.error);
        else {
          if (result?.message) toast.success(result.message);
          onSuccess?.();
        }
      }}
    >
      {children}
    </form>
  );
}

export function SubmitButton({ children, pendingText, ...props }: ButtonProps & { pendingText?: string }) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" disabled={pending || props.disabled} {...props}>
      {pending && pendingText ? pendingText : children}
    </Button>
  );
}
