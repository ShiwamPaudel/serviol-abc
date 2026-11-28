"use client";

import { useState } from "react";
import { signIn } from "next-auth/react";
import { useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { Field } from "@/components/page";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

const loginErrors: Record<string, string> = {
  user_inactive: "This account is disabled. Contact your admin.",
  password_not_configured: "This account has no password set. Contact your admin.",
};

// Accepts relative or same-origin absolute callback URLs only, so it cannot become an open redirect.
function safeCallbackUrl(rawValue: string | null) {
  if (!rawValue || rawValue.startsWith("//") || rawValue.startsWith("/\\")) return "/dashboard";
  try {
    const resolved = new URL(rawValue, window.location.origin);
    if (resolved.origin !== window.location.origin) return "/dashboard";
    return `${resolved.pathname}${resolved.search}`;
  } catch {
    return "/dashboard";
  }
}

export function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const [loading, setLoading] = useState(false);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    const formData = new FormData(event.currentTarget);
    const result = await signIn("credentials", {
      email: String(formData.get("email")),
      password: String(formData.get("password")),
      redirect: false,
    });

    if (result?.error) {
      setLoading(false);
      // Unknown email and wrong password share one message so accounts cannot be probed.
      toast.error((result.code && loginErrors[result.code]) || "Email or password is incorrect");
      return;
    }

    router.push(safeCallbackUrl(params.get("callbackUrl")));
    router.refresh();
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4">
      <Field label="Email">
        <Input name="email" type="email" autoComplete="email" required autoFocus />
      </Field>
      <Field label="Password">
        <Input name="password" type="password" autoComplete="current-password" required />
      </Field>
      <Button className="mt-2 h-11" disabled={loading}>
        {loading ? "Signing in" : "Sign in"}
      </Button>
    </form>
  );
}
