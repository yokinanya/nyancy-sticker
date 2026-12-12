"use client";

import Link, { useLinkStatus } from "next/link";
import Image from "next/image";
import { ArrowUpRight, Search, Sparkles, X } from "lucide-react";
import { useMemo, useState } from "react";
import type { CharacterSummary } from "@/lib/queries/characters";

interface Props {
  characters: readonly CharacterSummary[];
}

export function CharacterList({ characters }: Props) {
  const [query, setQuery] = useState("");
  const filteredCharacters = useMemo(
    () => filterCharacters(characters, query),
    [characters, query],
  );

  return (
    <div className="flex flex-col gap-4">
      <div className="relative w-full">
        <Search
          className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
          aria-hidden="true"
        />
        <input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="搜索角色"
          className="field-control !bg-surface !pl-10 !pr-9"
          aria-label="搜索角色"
        />
        {query ? (
          <button
            type="button"
            onClick={() => setQuery("")}
            aria-label="清空搜索"
            className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-muted transition hover:bg-default-100 hover:text-foreground"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        ) : null}
      </div>

      {filteredCharacters.length === 0 ? (
        <div className="surface flex flex-col items-center justify-center gap-1.5 p-10 text-center">
          <p className="text-sm font-medium text-foreground">没有匹配的角色</p>
          <p className="text-xs text-muted">换个关键词试试</p>
        </div>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filteredCharacters.map((character) => (
            <CharacterCard key={character.id} character={character} />
          ))}
        </ul>
      )}
    </div>
  );
}

function CharacterCard({ character }: { readonly character: CharacterSummary }) {
  return (
    <li className="motion-list-item">
      <Link
        href={`/${encodeURIComponent(character.id)}`}
        className="motion-press ui-focus group block rounded-[var(--radius-panel)]"
      >
        <CharacterCardContent character={character} />
      </Link>
    </li>
  );
}

function CharacterCardContent({ character }: { readonly character: CharacterSummary }) {
  const { pending } = useLinkStatus();
  const hasBackground = Boolean(character.backgroundImageUrl);

  return (
    <div
      className={`surface relative flex aspect-[21/9] min-h-32 flex-col justify-between overflow-hidden p-4 transition-[border-color,transform] duration-150 group-hover:border-primary/45 ${
        pending ? "motion-selection border-primary/60 ring-2 ring-primary/25" : ""
      }`}
      aria-busy={pending}
    >
      <CharacterBackground url={character.backgroundImageUrl} />
      <CharacterTopRow count={character.count} hasBackground={hasBackground} isNavigating={pending} />
      <CharacterBottomRow character={character} hasBackground={hasBackground} />
    </div>
  );
}

function CharacterBackground({ url }: { readonly url: string | null }) {
  if (!url) {
    return (
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_85%_18%,rgb(var(--primary)/0.14),transparent_52%),radial-gradient(circle_at_12%_86%,rgb(var(--secondary)/0.1),transparent_48%)]"
      />
    );
  }
  return (
    <>
      <Image
        src={url}
        alt=""
        fill
        sizes="(max-width: 639px) 100vw, (max-width: 1023px) 50vw, 33vw"
        className="object-cover object-center transition-transform duration-300 ease-out group-hover:scale-[1.03]"
      />
      <div className="absolute inset-0 bg-gradient-to-t from-slate-950/82 via-slate-950/32 to-slate-950/12 transition-opacity duration-300 group-hover:from-slate-950/76" />
    </>
  );
}

function CharacterTopRow({
  count,
  hasBackground,
  isNavigating,
}: {
  readonly count: number;
  readonly hasBackground: boolean;
  readonly isNavigating: boolean;
}) {
  return (
    <div className="relative flex items-center justify-between gap-2">
      <span
        className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-semibold tabular-nums ${
          hasBackground
            ? "border-white/25 bg-black/55 text-white"
            : "border-primary/25 bg-primary/10 text-primary"
        }`}
      >
        <Sparkles className="h-3 w-3 opacity-80" aria-hidden="true" />
        {count} 张
      </span>
      <span
        className={`flex h-7 w-7 items-center justify-center rounded-lg border transition-colors duration-150 ${
          hasBackground
            ? "border-white/25 bg-black/45 text-white group-hover:bg-black/65"
            : "border-border-subtle bg-default-50 text-muted group-hover:border-primary/40 group-hover:text-primary"
        }`}
      >
        {isNavigating ? (
          <span
            aria-label="正在进入"
            className={`h-3.5 w-3.5 animate-spin rounded-full border-2 ${
              hasBackground
                ? "border-white/35 border-t-white"
                : "border-default-300 border-t-primary"
            }`}
            role="status"
          />
        ) : (
          <ArrowUpRight
            className="h-4 w-4 transition-transform duration-200 group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
            aria-hidden="true"
          />
        )}
      </span>
    </div>
  );
}

function CharacterBottomRow({
  character,
  hasBackground,
}: {
  readonly character: CharacterSummary;
  readonly hasBackground: boolean;
}) {
  return (
    <div className="relative min-w-0">
      <h2
        className={`truncate text-lg font-semibold tracking-tight ${
          hasBackground ? "text-white drop-shadow-sm" : "text-foreground"
        }`}
      >
        {character.name}
      </h2>
      <p
        className={`mt-0.5 truncate font-mono text-xs ${
          hasBackground ? "text-white/75" : "text-muted"
        }`}
      >
        {character.id}
      </p>
    </div>
  );
}

function filterCharacters(characters: readonly CharacterSummary[], query: string) {
  const text = query.trim().toLowerCase();
  if (!text) return characters;
  return characters.filter((character) => {
    return (
      character.name.toLowerCase().includes(text) ||
      character.id.toLowerCase().includes(text)
    );
  });
}
