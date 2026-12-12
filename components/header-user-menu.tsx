"use client";

import Image from "next/image";
import Link from "next/link";
import { LogOut, ShieldCheck, Upload } from "lucide-react";
import { useState, useRef, useEffect } from "react";
import { Button } from "@/components/ui/heroui-compat";

interface Props {
  user: {
    name: string;
    image: string | null;
    role: "user" | "editor" | "admin";
    githubLogin: string | null;
    catnookLogin: string | null;
  };
  logoutAction: () => Promise<void>;
}

export function HeaderUserMenu({ user, logoutAction }: Props) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-haspopup="menu"
        className="glass-pill motion-press ui-focus flex h-9 items-center gap-2 pl-1.5 pr-2.5 text-sm font-medium text-foreground hover:border-primary/40"
      >
        {user.image ? (
          <Image
            src={user.image}
            alt={user.name}
            width={24}
            height={24}
            className="h-6 w-6 rounded-full object-cover ring-1 ring-white/50"
            referrerPolicy="no-referrer"
            unoptimized
          />
        ) : (
          <span className="flex h-6 w-6 items-center justify-center rounded-full bg-primary/15 text-xs font-semibold text-primary">
            {user.name.slice(0, 1).toUpperCase()}
          </span>
        )}
        <span className="hidden max-w-28 truncate md:inline">{user.name}</span>
      </button>
      {open ? (
        <div role="menu" className="motion-popover solid-menu-surface absolute right-0 z-50 mt-2 w-52">
          <div className="border-b border-border-subtle/50 px-3 py-2.5">
            <div className="flex items-center gap-1.5">
              <span className="truncate text-sm font-semibold text-foreground">{user.name}</span>
              {user.role === "admin" ? (
                <span className="shrink-0 rounded-full bg-primary/14 px-2 py-0.5 text-[10px] font-semibold text-primary">
                  超级管理员
                </span>
              ) : user.role === "editor" ? (
                <span className="shrink-0 rounded-full bg-secondary/14 px-2 py-0.5 text-[10px] font-semibold text-secondary">
                  管理员
                </span>
              ) : null}
            </div>
            {user.githubLogin && (
              <div className="mt-1 truncate text-xs text-muted">GitHub @{user.githubLogin}</div>
            )}
            {user.catnookLogin && (
              <div className="mt-0.5 truncate text-xs text-muted">CatNook {user.catnookLogin}</div>
            )}
          </div>
          <div className="py-1">
            <MenuLink
              href="/submit"
              label="投稿表情包"
              icon={<Upload className="h-4 w-4 text-muted" aria-hidden="true" />}
              onClick={() => setOpen(false)}
            />
            {user.role === "admin" || user.role === "editor" ? (
              <MenuLink
                href="/admin"
                label="管理后台"
                icon={<ShieldCheck className="h-4 w-4 text-muted" aria-hidden="true" />}
                onClick={() => setOpen(false)}
              />
            ) : null}
          </div>
          <div className="border-t border-border-subtle/50 pt-1">
            <form action={logoutAction}>
              <Button
                type="submit"
                variant="ghost"
                size="sm"
                className="w-full justify-start rounded-lg px-3 text-danger hover:border-transparent hover:bg-danger/10 hover:text-danger"
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
                退出登录
              </Button>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function MenuLink({
  href,
  label,
  icon,
  onClick,
}: {
  href: string;
  label: string;
  icon: React.ReactNode;
  onClick: () => void;
}) {
  return (
    <Link
      href={href}
      onClick={onClick}
      className="ui-focus flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-foreground transition hover:bg-foreground/[0.06]"
    >
      {icon}
      <span>{label}</span>
    </Link>
  );
}
