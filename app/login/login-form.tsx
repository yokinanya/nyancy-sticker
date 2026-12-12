"use client";

import { Button } from "@/components/ui/heroui-compat";

interface Props {
  action: () => Promise<void>;
  label: string;
}

export function LoginForm({ action, label }: Props) {
  return (
    <form action={action}>
      <Button type="submit" variant="primary" size="lg" className="motion-interactive w-full">
        {label}
      </Button>
    </form>
  );
}
