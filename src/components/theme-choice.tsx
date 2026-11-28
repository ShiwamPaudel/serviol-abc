"use client";

import { useEffect, useState } from "react";
import { Monitor, Moon, Sun } from "lucide-react";
import { applyThemePreference, readThemePreference, type ThemePreference } from "@/lib/theme";
import { cn } from "@/lib/utils";

const options: { value: ThemePreference; label: string; detail: string; icon: typeof Sun }[] = [
  { value: "light", label: "Light", detail: "Always light", icon: Sun },
  { value: "dark", label: "Dark", detail: "Always dark", icon: Moon },
  { value: "system", label: "System", detail: "Match this device", icon: Monitor },
];

/** Light / Dark / System picker. Saved on this device. */
export function ThemeChoice() {
  const [value, setValue] = useState<ThemePreference | null>(null);

  // localStorage is only readable in the browser, so the saved choice is read after mount.
  useEffect(() => setValue(readThemePreference()), []);

  return (
    <div role="radiogroup" aria-label="Theme" className="grid gap-3 sm:grid-cols-3">
      {options.map((option) => {
        const selected = value === option.value;
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => {
              setValue(option.value);
              applyThemePreference(option.value);
            }}
            className={cn(
              "flex items-center gap-3 rounded-xl border p-4 text-left transition-colors",
              selected ? "border-brand bg-brand-soft ring-1 ring-brand" : "border-line hover:border-line-strong hover:bg-raised",
            )}
          >
            <span className={cn("grid size-9 shrink-0 place-items-center rounded-lg", selected ? "bg-brand text-on-brand" : "bg-raised text-fg-2")}>
              <option.icon className="size-4" />
            </span>
            <span className="min-w-0">
              <span className="block text-sm font-medium text-fg">{option.label}</span>
              <span className="block text-xs text-fg-3">{option.detail}</span>
            </span>
          </button>
        );
      })}
    </div>
  );
}
