"use client";

import { Search, X } from "lucide-react";
import { Input } from "@/components/ui/heroui-compat";
import { useEffect, useState } from "react";

interface Props {
  query: string;
  onQueryChange: (query: string) => void;
}

export function SearchBar({ query, onQueryChange }: Props) {
  const [local, setLocal] = useState(query);
  const [prevQuery, setPrevQuery] = useState(query);

  if (prevQuery !== query) {
    setPrevQuery(query);
    setLocal(query);
  }

  useEffect(() => {
    if (local === query) return;
    const id = setTimeout(() => onQueryChange(local), 180);
    return () => clearTimeout(id);
  }, [local, query, onQueryChange]);

  return (
    <div className="relative w-full">
      <Search
        className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
        aria-hidden="true"
      />
      <Input
        aria-label="搜索表情包"
        type="search"
        placeholder="搜索名称 / 标签 / 分类"
        className="field-control h-9 min-h-9 w-full !pl-10 !pr-9"
        value={local}
        onChange={(e) => setLocal(e.target.value)}
      />
      {local ? (
        <button
          type="button"
          onClick={() => {
            setLocal("");
            onQueryChange("");
          }}
          aria-label="清空搜索"
          className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-full p-1 text-muted transition hover:bg-foreground/10 hover:text-foreground"
        >
          <X className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      ) : null}
    </div>
  );
}
