"use client";

import Image from "next/image";
import Link from "next/link";
import { Check, ChevronDown, ChevronRight, Search } from "lucide-react";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { cn } from "@/lib/utils";

interface CharacterRef {
  id: string;
  name: string;
}

interface Props {
  siteName: string;
  characters: readonly CharacterRef[];
}

export function SiteTitle({ siteName, characters }: Props) {
  const params = useParams();
  const raw = params?.character;
  const characterId = Array.isArray(raw) ? raw[0] : raw;
  const decoded = characterId ? decodeURIComponent(characterId) : null;
  const character = decoded ? characters.find((c) => c.id === decoded) : null;

  return (
    <div className="flex min-w-0 items-center gap-1.5 sm:gap-2">
      <Link
        href="/"
        className="ui-focus group flex min-w-0 items-center gap-2.5 rounded-xl py-1 pr-1 transition"
      >
        <span className="relative flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-[var(--glass-border)] bg-[var(--glass-raised-bg)] shadow-[inset_0_1px_0_var(--glass-highlight),0_4px_12px_rgb(15_23_42/0.08)]">
          <Image
            src="/icons/favicon-64.png"
            alt=""
            width={24}
            height={24}
            className="h-6 w-6 object-contain transition-transform duration-150 group-hover:scale-105"
            unoptimized
          />
        </span>
        <span
          className={cn(
            "truncate text-[15px] font-semibold tracking-tight text-foreground",
            character && "hidden sm:inline",
          )}
        >
          {siteName}
        </span>
      </Link>
      {character ? (
        <CharacterSwitcher current={character} characters={characters} />
      ) : null}
    </div>
  );
}

function CharacterSwitcher({
  current,
  characters,
}: {
  readonly current: CharacterRef;
  readonly characters: readonly CharacterRef[];
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const containerRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const showSearch = characters.length > 4;

  const filtered = useMemo(() => {
    const text = query.trim().toLowerCase();
    if (!text) return characters;
    return characters.filter(
      (item) => item.name.toLowerCase().includes(text) || item.id.toLowerCase().includes(text),
    );
  }, [characters, query]);

  useEffect(() => {
    if (!open) return;
    if (showSearch) searchRef.current?.focus();
    const onPointerDown = (event: PointerEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) {
        setOpen(false);
        setQuery("");
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        setQuery("");
      }
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open, showSearch]);

  if (characters.length <= 1) {
    return (
      <div className="flex min-w-0 items-center gap-1.5">
        <ChevronRight className="h-4 w-4 shrink-0 text-muted/70" aria-hidden="true" />
        <span className="glass-pill truncate px-2.5 py-1 text-xs font-medium text-primary">
          {current.name}
        </span>
      </div>
    );
  }

  return (
    <div className="flex min-w-0 items-center gap-1">
      <ChevronRight className="h-4 w-4 shrink-0 text-muted/70" aria-hidden="true" />
      <div ref={containerRef} className="relative flex min-w-0 items-center">
        <button
          type="button"
          aria-expanded={open}
          aria-haspopup="listbox"
          aria-label={`切换角色，当前：${current.name}`}
          onClick={() => setOpen((value) => !value)}
          className="glass-pill motion-press ui-focus inline-flex h-9 max-w-36 items-center gap-1.5 px-2.5 text-xs font-semibold text-primary hover:border-primary/45 sm:max-w-48"
        >
          <span className="truncate">{current.name}</span>
          <ChevronDown
            className={cn("h-3.5 w-3.5 shrink-0 transition-transform duration-150", open && "rotate-180")}
            aria-hidden="true"
          />
        </button>

        {open ? (
          <div
            role="listbox"
            aria-label="切换角色"
            className="motion-popover solid-menu-surface absolute left-0 top-full z-50 mt-2 w-60 max-w-[calc(100vw-2rem)]"
          >
            {showSearch ? (
              <div className="relative border-b border-border-subtle/50 p-1.5 pb-2">
                <Search
                  className="pointer-events-none absolute left-4 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted"
                  aria-hidden="true"
                />
                <input
                  ref={searchRef}
                  type="search"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="搜索角色"
                  aria-label="筛选角色"
                  className="field-control h-8 min-h-8 !pl-8 text-xs"
                />
              </div>
            ) : null}
            <div className="scrollbar-thin max-h-64 overflow-auto py-1">
              {filtered.length === 0 ? (
                <div className="px-3 py-4 text-center text-xs text-muted">没有匹配的角色</div>
              ) : (
                filtered.map((item) => {
                  const selected = item.id === current.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      role="option"
                      aria-selected={selected}
                      onClick={() => {
                        setOpen(false);
                        setQuery("");
                        if (!selected) router.push(`/${encodeURIComponent(item.id)}`);
                      }}
                      className={cn(
                        "listbox-option justify-between gap-2",
                        selected && "font-semibold text-primary",
                      )}
                    >
                      <span className="min-w-0 truncate">{item.name}</span>
                      {selected ? <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" /> : null}
                    </button>
                  );
                })
              )}
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
