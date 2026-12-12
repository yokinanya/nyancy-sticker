"use client";

import {
  createContext,
  useCallback,
  useContext,
  useLayoutEffect,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type HTMLAttributes,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { cn } from "@/lib/utils";

type TabsContextValue = {
  selectedKey: React.Key | null;
  onSelectionChange?: (key: React.Key) => void;
};

const TabsContext = createContext<TabsContextValue | null>(null);

interface IndicatorRect {
  readonly left: number;
  readonly width: number;
}

export const Tabs = Object.assign(
  function Tabs({
    children,
    selectedKey = null,
    onSelectionChange,
  }: {
    children: ReactNode;
    selectedKey?: React.Key | null;
    onSelectionChange?: (key: React.Key) => void;
    "aria-label"?: string;
  }) {
    return (
      <TabsContext.Provider value={{ selectedKey, onSelectionChange }}>
        {children}
      </TabsContext.Provider>
    );
  },
  {
    List({
      className,
      children,
      indicator,
      onKeyDown,
      ...props
    }: HTMLAttributes<HTMLDivElement> & {
      readonly indicator?: "underline" | "pill";
    }) {
      const tabs = useContext(TabsContext);
      const listRef = useRef<HTMLDivElement>(null);
      const [rect, setRect] = useState<IndicatorRect | null>(null);

      const measure = useCallback(() => {
        const list = listRef.current;
        if (!list || !indicator) return;
        const active = list.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]');
        if (!active) {
          setRect(null);
          return;
        }
        setRect({ left: active.offsetLeft, width: active.offsetWidth });
      }, [indicator]);

      useLayoutEffect(() => {
        measure();
        const list = listRef.current;
        if (!list || !indicator || typeof ResizeObserver === "undefined") return;
        const observer = new ResizeObserver(measure);
        observer.observe(list);
        return () => observer.disconnect();
      }, [measure, indicator, tabs?.selectedKey]);

      const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
        onKeyDown?.(event);
        if (event.defaultPrevented) return;
        const list = listRef.current;
        if (!list) return;
        const items = [...list.querySelectorAll<HTMLButtonElement>('[role="tab"]:not(:disabled)')];
        if (items.length < 2) return;
        const currentIndex = items.indexOf(document.activeElement as HTMLButtonElement);
        if (currentIndex === -1) return;

        let nextIndex = -1;
        if (event.key === "ArrowRight") nextIndex = (currentIndex + 1) % items.length;
        else if (event.key === "ArrowLeft") nextIndex = (currentIndex - 1 + items.length) % items.length;
        else if (event.key === "Home") nextIndex = 0;
        else if (event.key === "End") nextIndex = items.length - 1;

        if (nextIndex !== -1) {
          event.preventDefault();
          items[nextIndex]?.focus();
          items[nextIndex]?.click();
        }
      };

      return (
        <div
          ref={listRef}
          role="tablist"
          onKeyDown={handleKeyDown}
          className={cn("relative flex gap-1", className)}
          {...props}
        >
          {indicator && rect ? (
            <span
              aria-hidden="true"
              style={{
                width: rect.width,
                transform: `translate3d(${rect.left}px, 0, 0)`,
              }}
              className={cn(
                "pointer-events-none absolute transition-[transform,width] duration-150 ease-out",
                indicator === "underline"
                  ? "bottom-0 left-0 h-0.5 rounded-full bg-primary"
                  : "inset-y-1 left-0 rounded-md bg-surface shadow-xs dark:border dark:border-white/10 dark:bg-default-200",
              )}
            />
          ) : null}
          {children}
        </div>
      );
    },
    Tab({ className, id, ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { id: string }) {
      const tabs = useContext(TabsContext);
      const selected = String(tabs?.selectedKey) === id;
      return (
        <button
          type="button"
          role="tab"
          aria-selected={selected}
          data-selected={selected ? "true" : undefined}
          tabIndex={selected ? 0 : -1}
          onClick={() => tabs?.onSelectionChange?.(id)}
          className={cn("relative z-1", className)}
          {...props}
        />
      );
    },
  },
);

export interface SegmentedTabOption<T extends string> {
  readonly value: T;
  readonly label: ReactNode;
  readonly ariaLabel?: string;
}

export function SegmentedTabs<T extends string>({
  ariaLabel,
  className,
  options,
  size = "md",
  value,
  onChange,
}: {
  readonly ariaLabel: string;
  readonly className?: string;
  readonly options: readonly SegmentedTabOption<T>[];
  readonly size?: "sm" | "md";
  readonly value: T;
  readonly onChange: (value: T) => void;
}) {
  return (
    <Tabs
      aria-label={ariaLabel}
      selectedKey={value}
      onSelectionChange={(key) => onChange(String(key) as T)}
    >
      <Tabs.List
        aria-label={ariaLabel}
        indicator="pill"
        className={cn(
          "inline-flex h-9 items-center rounded-lg border border-border-subtle bg-default-100 p-1",
          className,
        )}
      >
        {options.map((option) => {
          const active = option.value === value;
          return (
            <Tabs.Tab
              key={option.value}
              id={option.value}
              aria-label={option.ariaLabel}
              className={cn(
                "ui-focus inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-md font-medium transition-colors duration-150",
                size === "sm" ? "h-7 px-2.5 text-xs" : "h-8 px-3 text-xs sm:text-sm",
                active ? "text-primary font-semibold" : "text-muted hover:text-foreground",
              )}
            >
              {option.label}
            </Tabs.Tab>
          );
        })}
      </Tabs.List>
    </Tabs>
  );
}
