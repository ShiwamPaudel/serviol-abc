"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { ChevronDown, X } from "lucide-react";
import { fieldClass } from "@/components/ui/input";
import { cn } from "@/lib/utils";

/** `pinned` options (such as "Others") stay at the end of the list whatever is typed. */
export type ComboboxOption = { value: string; hint?: string; pinned?: boolean };

/**
 * A text box you can type into to search, or open like a dropdown to pick from.
 * Only values from `options` are ever committed; free text that matches nothing is discarded on blur.
 */
export function Combobox({
  label,
  name,
  options,
  value,
  onChange,
  placeholder,
  emptyText = "No matches",
  disabled,
  hideLabel,
  className,
  inputClassName,
}: {
  label: string;
  name?: string;
  options: ComboboxOption[];
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  emptyText?: string;
  disabled?: boolean;
  hideLabel?: boolean;
  className?: string;
  inputClassName?: string;
}) {
  const id = useId();
  const listId = `${id}-list`;
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [typed, setTyped] = useState(false);
  const [active, setActive] = useState(0);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!typed || !q) return options;
    const pinned = options.filter((option) => option.pinned);
    const rest = options.filter((option) => !option.pinned);
    const starts = rest.filter((option) => option.value.toLowerCase().startsWith(q));
    const contains = rest.filter((option) => !option.value.toLowerCase().startsWith(q) && option.value.toLowerCase().includes(q));
    return [...starts, ...contains, ...pinned];
  }, [options, query, typed]);

  useEffect(() => {
    if (!open) return;
    listRef.current?.querySelector<HTMLElement>(`[data-index="${active}"]`)?.scrollIntoView({ block: "nearest" });
  }, [active, open]);

  function openList() {
    if (disabled) return;
    setQuery(value);
    setTyped(false);
    const selected = options.findIndex((option) => option.value === value);
    setActive(selected >= 0 ? selected : 0);
    setOpen(true);
  }

  function close() {
    setOpen(false);
    setTyped(false);
  }

  function commit(next: string) {
    if (next !== value) onChange(next);
    close();
  }

  function onBlur() {
    if (!open) return;
    if (!typed) return close();
    const q = query.trim().toLowerCase();
    if (!q) return commit("");
    const exact = options.find((option) => option.value.toLowerCase() === q);
    if (exact) return commit(exact.value);
    const matches = filtered.filter((option) => !option.pinned);
    if (matches.length === 1) return commit(matches[0].value);
    close();
  }

  function onKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (!open) return openList();
      const step = event.key === "ArrowDown" ? 1 : -1;
      setActive((index) => (filtered.length ? (index + step + filtered.length) % filtered.length : 0));
    } else if (event.key === "Enter" && open) {
      event.preventDefault();
      if (filtered[active]) commit(filtered[active].value);
    } else if (event.key === "Escape" && open) {
      event.preventDefault();
      close();
    }
  }

  return (
    <div className={cn("flex flex-col", !hideLabel && "gap-1.5", className)}>
      <label htmlFor={id} className={hideLabel ? "sr-only" : "text-sm font-medium text-fg-2"}>
        {label}
      </label>
      <div className="relative">
        <input
          ref={inputRef}
          id={id}
          type="text"
          role="combobox"
          aria-expanded={open}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={open && filtered[active] ? `${id}-${active}` : undefined}
          autoComplete="off"
          disabled={disabled}
          placeholder={placeholder}
          value={open ? query : value}
          onFocus={openList}
          onClick={() => (open ? undefined : openList())}
          onChange={(event) => {
            setQuery(event.target.value);
            setTyped(true);
            setActive(0);
            setOpen(true);
          }}
          onBlur={onBlur}
          onKeyDown={onKeyDown}
          className={cn(fieldClass, "h-10", value && !disabled ? "pr-16" : "pr-9", inputClassName)}
        />
        {name ? <input type="hidden" name={name} value={value} /> : null}
        <div className="absolute inset-y-0 right-1 flex items-center">
          {value && !disabled ? (
            <button
              type="button"
              tabIndex={-1}
              aria-label={`Clear ${label.toLowerCase()}`}
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => commit("")}
              className="grid size-7 place-items-center rounded-md text-fg-3 hover:bg-raised hover:text-fg"
            >
              <X className="size-3.5" />
            </button>
          ) : null}
          <button
            type="button"
            tabIndex={-1}
            aria-label={open ? "Close list" : "Open list"}
            disabled={disabled}
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => {
              if (open) return close();
              inputRef.current?.focus();
              openList();
            }}
            className="grid size-7 place-items-center rounded-md text-fg-3 hover:bg-raised hover:text-fg disabled:pointer-events-none"
          >
            <ChevronDown className={cn("size-4 transition-transform duration-150", open && "rotate-180")} />
          </button>
        </div>
        {open ? (
          <ul
            ref={listRef}
            id={listId}
            role="listbox"
            aria-label={label}
            className="absolute inset-x-0 top-full z-30 mt-1 max-h-64 overflow-y-auto rounded-lg border border-line bg-surface p-1 shadow-lg"
          >
            {filtered.length ? (
              filtered.map((option, index) => (
                <li
                  key={option.value}
                  id={`${id}-${index}`}
                  data-index={index}
                  role="option"
                  aria-selected={option.value === value}
                  onMouseDown={(event) => event.preventDefault()}
                  onMouseEnter={() => setActive(index)}
                  onClick={() => commit(option.value)}
                  className={cn(
                    "flex cursor-pointer items-center justify-between gap-3 rounded-md px-2.5 py-2 text-sm",
                    index === active ? "bg-raised text-fg" : "text-fg-2",
                    option.value === value && "font-medium text-fg",
                    option.pinned && index > 0 && "mt-1 border-t border-line pt-2.5",
                  )}
                >
                  <span className="truncate">{option.value}</span>
                  {option.hint ? <span className="shrink-0 text-xs text-fg-3">{option.hint}</span> : null}
                </li>
              ))
            ) : (
              <li className="px-2.5 py-2 text-sm text-fg-3">{emptyText}</li>
            )}
          </ul>
        ) : null}
      </div>
    </div>
  );
}
