"use client";

import { useState } from "react";
import { Combobox } from "@/components/ui/combobox";
import { Input } from "@/components/ui/input";
import { hospitalDepartments, isListedDepartment, OTHER_DEPARTMENT } from "@/lib/departments";
import { cn } from "@/lib/utils";

const options = [...hospitalDepartments.map((value) => ({ value })), { value: OTHER_DEPARTMENT, hint: "Type a name", pinned: true }];

/**
 * Searchable department picker. Submits the chosen department under `name`;
 * with "Others" it submits whatever the user types instead.
 */
export function DepartmentField({
  name,
  defaultValue = "",
  compact,
  className,
}: {
  name: string;
  defaultValue?: string;
  compact?: boolean;
  className?: string;
}) {
  const initial = defaultValue.trim();
  const [choice, setChoice] = useState(!initial || isListedDepartment(initial) ? initial : OTHER_DEPARTMENT);
  const [other, setOther] = useState(initial && !isListedDepartment(initial) && initial !== OTHER_DEPARTMENT ? initial : "");
  const [picked, setPicked] = useState(false);
  const isOther = choice === OTHER_DEPARTMENT;

  return (
    <div className={cn("flex flex-col gap-2", className)}>
      <Combobox
        label="Department"
        hideLabel={compact}
        options={options}
        value={choice}
        onChange={(next) => {
          setChoice(next);
          setPicked(true);
        }}
        placeholder={compact ? "Department" : "Search or select"}
        inputClassName={compact ? "h-9" : undefined}
      />
      {isOther ? (
        <Input
          value={other}
          onChange={(event) => setOther(event.target.value)}
          required
          maxLength={80}
          autoFocus={picked}
          placeholder="Department name"
          aria-label="Department name"
          className={compact ? "h-9" : undefined}
        />
      ) : null}
      <input type="hidden" name={name} value={isOther ? other.trim() : choice} />
    </div>
  );
}
