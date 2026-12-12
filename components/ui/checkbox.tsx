"use client";

import { Check } from "lucide-react";
import { createContext, useContext, type HTMLAttributes, type ReactNode } from "react";
import { cn } from "@/lib/utils";

const CheckboxContext = createContext<{ selected: boolean } | null>(null);

export const Checkbox = Object.assign(
  function Checkbox({
    children,
    isSelected = false,
    onChange,
    ...props
  }: {
    children: ReactNode;
    isSelected?: boolean;
    onChange?: (selected: boolean) => void;
    "aria-label"?: string;
  }) {
    return (
      <CheckboxContext.Provider value={{ selected: isSelected }}>
        <button
          type="button"
          role="checkbox"
          aria-checked={isSelected}
          onClick={() => onChange?.(!isSelected)}
          className="inline-flex items-center justify-center"
          {...props}
        >
          {children}
        </button>
      </CheckboxContext.Provider>
    );
  },
  {
    Control({ className }: HTMLAttributes<HTMLSpanElement>) {
      const ctx = useContext(CheckboxContext);
      return (
        <span
          className={cn(
            "ui-focus flex h-4.5 w-4.5 items-center justify-center rounded-md border transition-all duration-150",
            ctx?.selected
              ? "border-primary bg-primary text-primary-foreground shadow-[0_2px_8px_rgb(var(--primary)/0.35)]"
              : "border-default-300 bg-surface/70 hover:border-primary/50",
            className,
          )}
        >
          <Checkbox.Indicator />
        </span>
      );
    },
    Indicator() {
      const ctx = useContext(CheckboxContext);
      return ctx?.selected ? <Check className="h-3 w-3 stroke-[2.75]" aria-hidden="true" /> : null;
    },
  },
);
