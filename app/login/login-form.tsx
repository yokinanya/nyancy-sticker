"use client";

import { Button } from "@/components/ui/heroui-compat";

interface Props {
  action: () => Promise<void>;
  label: string;
  variant?: "primary" | "soft";
}

export function LoginForm({ action, label, variant = "primary" }: Props) {
  return (
    <form action={action}>
      <Button type="submit" variant={variant} size="lg" className="motion-press w-full">
        {label}
      </Button>
    </form>
  );
}
