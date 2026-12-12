"use client";

import { useEffect, useState, type ReactNode } from "react";
import { Button, type ButtonProps } from "./form-controls";
import { cn } from "@/lib/utils";

const CONFIRM_RESET_MS = 3000;

interface ConfirmButtonProps extends Omit<ButtonProps, "onClick" | "onPress"> {
  readonly label: ReactNode;
  readonly confirmLabel?: ReactNode;
  readonly onConfirm: () => void | Promise<void>;
}

/**
 * High-risk action button with 3-second in-place two-click confirmation.
 * First click flips to danger confirm state; second click executes; resets after 3s.
 */
export function ConfirmButton({
  label,
  confirmLabel = "确认删除",
  onConfirm,
  className,
  variant = "danger",
  size = "sm",
  isDisabled,
  isPending,
  ...props
}: ConfirmButtonProps) {
  const [armed, setArmed] = useState(false);

  useEffect(() => {
    if (!armed) return;
    const timer = window.setTimeout(() => setArmed(false), CONFIRM_RESET_MS);
    return () => window.clearTimeout(timer);
  }, [armed]);

  const handlePress = () => {
    if (!armed) {
      setArmed(true);
      return;
    }
    setArmed(false);
    void onConfirm();
  };

  return (
    <Button
      type="button"
      size={size}
      variant={armed ? "danger" : variant}
      isDisabled={isDisabled}
      isPending={isPending}
      onPress={handlePress}
      className={cn(
        "motion-press",
        armed &&
          "border-danger bg-danger text-white shadow-[0_6px_18px_rgb(var(--danger)/0.34)] hover:bg-danger/92",
        className,
      )}
      {...props}
    >
      {armed ? confirmLabel : label}
    </Button>
  );
}
