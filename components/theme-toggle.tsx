"use client";

import { Monitor, Moon, Sun, type LucideIcon } from "lucide-react";
import { useTheme } from "next-themes";
import { useEffect, useState } from "react";
import { SegmentedTabs } from "@/components/ui/tabs";

type ThemeMode = "system" | "light" | "dark";

const THEME_OPTIONS: readonly {
  readonly value: ThemeMode;
  readonly label: string;
  readonly Icon: LucideIcon;
}[] = [
  { value: "system", label: "跟随系统", Icon: Monitor },
  { value: "light", label: "浅色模式", Icon: Sun },
  { value: "dark", label: "深色模式", Icon: Moon },
];

export function ThemeToggle() {
  const { theme, setTheme } = useTheme();
  const mounted = useMounted();
  const activeTheme = mounted && isThemeMode(theme) ? theme : "system";

  return (
    <SegmentedTabs
      ariaLabel="主题模式"
      size="sm"
      value={activeTheme}
      onChange={(next) => setTheme(next)}
      options={THEME_OPTIONS.map(({ value, label, Icon }) => ({
        value,
        ariaLabel: label,
        label: (
          <span title={label} className="inline-flex items-center justify-center">
            <Icon className="h-3.5 w-3.5" aria-hidden="true" />
          </span>
        ),
      }))}
    />
  );
}

function isThemeMode(value: string | undefined): value is ThemeMode {
  return value === "system" || value === "light" || value === "dark";
}

function useMounted() {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    const id = window.requestAnimationFrame(() => setMounted(true));
    return () => window.cancelAnimationFrame(id);
  }, []);

  return mounted;
}
