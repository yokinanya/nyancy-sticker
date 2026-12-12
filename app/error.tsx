"use client";

import { useEffect } from "react";
import Link from "next/link";
import { AlertTriangle, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/heroui-compat";

interface Props {
  error: Error & { digest?: string };
  reset: () => void;
}

export default function GlobalError({ error, reset }: Props) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="motion-page page-shell flex min-h-[65dvh] max-w-md flex-col items-center justify-center">
      <section className="surface-raised flex w-full flex-col items-center gap-4 p-8 text-center">
        <span className="flex h-12 w-12 items-center justify-center rounded-2xl border border-danger/30 bg-danger/10 text-danger">
          <AlertTriangle className="h-6 w-6" aria-hidden="true" />
        </span>
        <div>
          <h2 className="text-xl font-semibold tracking-tight text-foreground">页面加载出错</h2>
          <p className="mt-1.5 text-sm text-muted">
            {error.message || "发生了预期之外的错误，请重试或返回首页。"}
          </p>
        </div>
        <div className="flex flex-wrap justify-center gap-2.5">
          <Button variant="soft" onPress={reset} className="motion-press">
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            重试
          </Button>
          <Link
            href="/"
            className="motion-press ui-focus inline-flex h-10 items-center justify-center rounded-xl bg-primary px-5 text-sm font-medium text-primary-foreground shadow-[0_6px_18px_rgb(var(--primary)/0.28)] hover:bg-primary/92"
          >
            返回首页
          </Link>
        </div>
      </section>
    </div>
  );
}
