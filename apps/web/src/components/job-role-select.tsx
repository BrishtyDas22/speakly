"use client";

import { inputClass } from "@/components/ui/primitives";
import { JOB_ROLES } from "@/lib/job-roles";

export function JobRoleSelect({
  value,
  onChange,
  required,
  disabled,
}: {
  value: string;
  onChange: (id: string) => void;
  required?: boolean;
  disabled?: boolean;
}) {
  return (
    <select
      aria-label="Your job role"
      className={inputClass}
      value={value}
      required={required}
      disabled={disabled}
      onChange={(e) => onChange(e.target.value)}
    >
      <option value="" disabled>
        Choose your role
      </option>
      {JOB_ROLES.map((r) => (
        <option key={r.id} value={r.id}>
          {r.label}
        </option>
      ))}
    </select>
  );
}
