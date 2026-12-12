"use client";

import { cn } from "@/lib/utils";

interface SwitchProps {
  readonly checked: boolean;
  readonly onChange: (checked: boolean) => void;
  readonly label?: string;
  readonly tone?: "primary" | "warning";
  readonly disabled?: boolean;
  readonly className?: string;
}

export function Switch({
  checked,
  onChange,
  label,
  tone = "primary",
  disabled = false,
  className,
}: SwitchProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cn(
        "ui-focus inline-flex items-center justify-between gap-3 rounded-xl text-left transition-colors duration-150 disabled:pointer-events-none disabled:opacity-50",
        className,
      )}
    >
      {label ? <span className="text-sm font-medium text-foreground">{label}</span> : null}
      <span
        className={cn(
          "relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors duration-150",
          checked ? (tone === "warning" ? "bg-warning" : "bg-primary") : "bg-default-300",
        )}
      >
        <span
          className={cn(
            "inline-block h-4.5 w-4.5 rounded-full bg-white shadow-sm transition-transform duration-150 ease-[var(--ease-spring)]",
            checked ? "translate-x-5.5" : "translate-x-1",
          )}
        />
      </span>
    </button>
  );
}
