"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SelectNative } from "@/components/ui/select";
import { cn } from "@/lib/utils";

async function send(url: string, method: string, body?: unknown) {
  const response = await fetch(url, {
    method,
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = (await response.json().catch(() => ({}))) as { error?: string; message?: string; ok?: boolean };
  if (!response.ok) throw new Error(data.error || data.message || "Request failed");
  return data;
}

export function Switch({ checked, disabled, onChange, label }: { checked: boolean; disabled?: boolean; onChange: (value: boolean) => void; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cn(
        "relative h-6 w-10 shrink-0 rounded-full transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-50",
        checked ? "bg-brand" : "bg-fg-3/40",
      )}
    >
      <span className={cn("absolute left-0 top-1 size-4 rounded-full bg-white transition-transform duration-150 ease-out", checked ? "translate-x-5" : "translate-x-1")} />
    </button>
  );
}

export function SettingToggle({
  settingKey,
  initial,
  label,
  description,
  canEdit,
}: {
  settingKey: string;
  initial: boolean;
  label: string;
  description?: string;
  canEdit: boolean;
}) {
  const router = useRouter();
  const [value, setValue] = useState(initial);
  const [saving, setSaving] = useState(false);

  async function change(next: boolean) {
    setValue(next);
    setSaving(true);
    try {
      await send("/api/settings", "PATCH", { key: settingKey, value: next });
      toast.success(`${label} ${next ? "on" : "off"}`);
      router.refresh();
    } catch (error) {
      setValue(!next);
      toast.error(error instanceof Error ? error.message : "Could not save");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="flex items-center justify-between gap-4 py-3">
      <div className="min-w-0">
        <p className="text-sm text-fg">{label}</p>
        {description ? <p className="mt-0.5 text-xs text-fg-3">{description}</p> : null}
      </div>
      <Switch checked={value} disabled={!canEdit || saving} onChange={change} label={label} />
    </div>
  );
}

export function SmsTestForm() {
  const router = useRouter();
  const [phone, setPhone] = useState("");
  const [sending, setSending] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setSending(true);
    try {
      const data = await send("/api/settings/sms-test", "POST", { phone });
      toast.success("Test SMS sent", { description: data.message });
    } catch (error) {
      toast.error("Test SMS failed", { description: error instanceof Error ? error.message : undefined });
    } finally {
      setSending(false);
      router.refresh();
    }
  }

  return (
    <form onSubmit={submit} className="flex gap-2">
      <Input value={phone} onChange={(event) => setPhone(event.target.value)} placeholder="98XXXXXXXX" inputMode="tel" className="h-9" aria-label="Test number" />
      <Button size="sm" variant="secondary" className="h-9" disabled={sending || !phone.trim()}>
        {sending ? "Sending" : "Send test"}
      </Button>
    </form>
  );
}

export function AccountForm() {
  const router = useRouter();
  const [saving, setSaving] = useState(false);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    setSaving(true);
    try {
      await send("/api/users", "POST", Object.fromEntries(form.entries()));
      toast.success("Account created");
      formElement.reset();
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not create account");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit} className="grid gap-2 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1fr_120px_auto]">
      <Input name="name" placeholder="Name" required maxLength={120} className="h-9" aria-label="Name" />
      <Input name="email" type="email" placeholder="Email" required className="h-9" aria-label="Email" />
      <Input name="password" type="password" placeholder="Password (8+)" required minLength={8} className="h-9" aria-label="Password" />
      <SelectNative name="role" defaultValue="Viewer" className="h-9" aria-label="Role">
        <option value="Viewer">Viewer</option>
        <option value="Admin">Admin</option>
      </SelectNative>
      <Button size="sm" className="h-9" disabled={saving}>
        {saving ? "Creating" : "Create"}
      </Button>
    </form>
  );
}

export function AccountActiveToggle({ userId, active, canEdit }: { userId: string; active: boolean; canEdit: boolean }) {
  const router = useRouter();
  const [value, setValue] = useState(active);

  async function change(next: boolean) {
    setValue(next);
    try {
      await send(`/api/users/${userId}`, "PATCH", { active: next });
      toast.success(next ? "Login enabled" : "Login disabled");
      router.refresh();
    } catch (error) {
      setValue(!next);
      toast.error(error instanceof Error ? error.message : "Could not update");
    }
  }

  return <Switch checked={value} disabled={!canEdit} onChange={change} label="Login enabled" />;
}

export type ManageItem = { id: string; title: string; meta?: string };

/** Searchable list with delete, and edit links when `editHref` is given. */
export function ManageList({
  items,
  deleteUrl,
  editHref,
  noun,
  canEdit,
}: {
  items: ManageItem[];
  deleteUrl: string;
  editHref?: string;
  noun: string;
  canEdit: boolean;
}) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [busyId, setBusyId] = useState("");
  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((item) => !q || `${item.title} ${item.meta ?? ""}`.toLowerCase().includes(q)).slice(0, 50);
  }, [items, query]);

  async function remove(item: ManageItem) {
    if (!window.confirm(`Delete ${noun} "${item.title}"? This cannot be undone.`)) return;
    setBusyId(item.id);
    try {
      await send(`${deleteUrl}/${encodeURIComponent(item.id)}`, "DELETE");
      toast.success(`Deleted ${item.title}`);
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not delete");
    } finally {
      setBusyId("");
    }
  }

  return (
    <div className="flex flex-col gap-2">
      {items.length > 6 ? (
        <Input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search" className="h-9" aria-label={`Search ${noun}s`} />
      ) : null}
      {visible.length ? (
        <ul className="flex flex-col divide-y divide-line rounded-lg border border-line">
          {visible.map((item) => (
            <li key={item.id} className="flex items-center justify-between gap-3 px-3 py-2">
              <span className="min-w-0">
                <span className="block truncate text-sm text-fg">{item.title}</span>
                {item.meta ? <span className="block truncate text-xs text-fg-3">{item.meta}</span> : null}
              </span>
              {canEdit ? (
                <span className="flex shrink-0 gap-1">
                  {editHref ? (
                    <Button asChild variant="ghost" size="sm">
                      <Link href={editHref.replace("{id}", encodeURIComponent(item.id))}>Edit</Link>
                    </Button>
                  ) : null}
                  <Button type="button" variant="ghost" size="sm" className="text-negative hover:text-negative" disabled={busyId === item.id} onClick={() => remove(item)}>
                    {busyId === item.id ? "Deleting" : "Delete"}
                  </Button>
                </span>
              ) : null}
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-fg-3">{items.length ? "No matches" : `No ${noun}s yet`}</p>
      )}
      {items.length > 50 && visible.length === 50 ? <p className="text-xs text-fg-3">Showing the first 50. Search to narrow down.</p> : null}
    </div>
  );
}

/** English (AD) or Nepali (BS) for every date in the app. Reloads after saving so every screen switches at once. */
export function CalendarChoice({
  initial,
  canEdit,
  previews,
}: {
  initial: "AD" | "BS";
  canEdit: boolean;
  previews: { AD: string; BS: string };
}) {
  const [value, setValue] = useState(initial);
  const [saving, setSaving] = useState(false);
  const options = [
    { mode: "AD" as const, title: "English (AD)", detail: "Gregorian calendar" },
    { mode: "BS" as const, title: "Nepali (BS)", detail: "Bikram Sambat calendar" },
  ];

  async function choose(mode: "AD" | "BS") {
    if (mode === value || saving) return;
    const previous = value;
    setValue(mode);
    setSaving(true);
    try {
      await send("/api/settings", "PATCH", { key: "calendar.nepali", value: mode === "BS" });
      toast.success(mode === "BS" ? "Dates now show in Nepali (BS)" : "Dates now show in English (AD)");
      window.location.reload();
    } catch (error) {
      setValue(previous);
      setSaving(false);
      toast.error(error instanceof Error ? error.message : "Could not save");
    }
  }

  return (
    <div role="radiogroup" aria-label="Calendar" className="grid gap-3 sm:grid-cols-2">
      {options.map((option) => {
        const selected = value === option.mode;
        return (
          <button
            key={option.mode}
            type="button"
            role="radio"
            aria-checked={selected}
            disabled={!canEdit || saving}
            onClick={() => choose(option.mode)}
            className={cn(
              "flex flex-col items-start gap-1 rounded-xl border p-4 text-left transition-colors disabled:cursor-default",
              selected ? "border-brand bg-brand/5 ring-1 ring-brand" : "border-line hover:bg-raised disabled:hover:bg-transparent",
            )}
          >
            <span className="flex w-full items-center justify-between gap-2">
              <span className="text-sm font-medium text-fg">{option.title}</span>
              <span className={cn("grid size-4 place-items-center rounded-full border", selected ? "border-brand" : "border-line-strong")} aria-hidden>
                {selected ? <span className="size-2 rounded-full bg-brand" /> : null}
              </span>
            </span>
            <span className="text-xs text-fg-3">{option.detail}</span>
            <span className="mt-2 text-sm tabular text-fg-2">Today: {previews[option.mode]}</span>
          </button>
        );
      })}
    </div>
  );
}

type Organization = { name: string; address: string; phone: string; servicePhone: string; email: string; website: string };

const organizationFields: { key: keyof Organization; label: string; placeholder?: string; wide?: boolean; type?: string }[] = [
  { key: "name", label: "Organization name", wide: true },
  { key: "address", label: "Address", placeholder: "Street, city", wide: true },
  { key: "phone", label: "Phone", placeholder: "01-XXXXXXX" },
  { key: "servicePhone", label: "Service hotline", placeholder: "Shown under the technical person" },
  { key: "email", label: "Email", type: "email" },
  { key: "website", label: "Website", placeholder: "www.example.com" },
];

export function OrganizationForm({ initial, canEdit }: { initial: Organization; canEdit: boolean }) {
  const router = useRouter();
  const [values, setValues] = useState(initial);
  const [saving, setSaving] = useState(false);
  const changed = organizationFields.some((field) => values[field.key].trim() !== initial[field.key]);

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    try {
      await send("/api/settings/organization", "PUT", values);
      toast.success("Organization details saved");
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not save");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={save} className="grid gap-4 sm:grid-cols-2">
      {organizationFields.map((field) => (
        <label key={field.key} className={cn("flex flex-col gap-1.5", field.wide && "sm:col-span-2")}>
          <span className="text-sm font-medium text-fg-2">{field.label}</span>
          <Input
            type={field.type ?? "text"}
            value={values[field.key]}
            onChange={(event) => setValues((current) => ({ ...current, [field.key]: event.target.value }))}
            placeholder={field.placeholder}
            required={field.key === "name"}
            disabled={!canEdit || saving}
            maxLength={field.key === "address" ? 200 : 120}
          />
        </label>
      ))}
      {canEdit ? (
        <div className="flex justify-end sm:col-span-2">
          <Button disabled={saving || !changed}>{saving ? "Saving" : "Save"}</Button>
        </div>
      ) : null}
    </form>
  );
}
