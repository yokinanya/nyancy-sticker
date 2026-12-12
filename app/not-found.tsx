import Link from "next/link";
import { Compass } from "lucide-react";

export default function NotFound() {
  return (
    <div className="motion-page page-shell flex min-h-[65dvh] max-w-md flex-col items-center justify-center">
      <section className="surface-raised flex w-full flex-col items-center gap-4 p-8 text-center">
        <span className="flex h-12 w-12 items-center justify-center rounded-2xl border border-[var(--glass-border)] bg-[var(--glass-field-bg)] text-primary">
          <Compass className="h-6 w-6" aria-hidden="true" />
        </span>
        <div>
          <h2 className="text-xl font-semibold tracking-tight text-foreground">页面不存在</h2>
          <p className="mt-1.5 text-sm text-muted">
            你访问的角色或路径可能已被删除或拼写有误。
          </p>
        </div>
        <Link
          href="/"
          className="motion-press ui-focus inline-flex h-10 items-center justify-center rounded-xl bg-primary px-5 text-sm font-medium text-primary-foreground shadow-[0_6px_18px_rgb(var(--primary)/0.28)] hover:bg-primary/92"
        >
          返回首页
        </Link>
      </section>
    </div>
  );
}
