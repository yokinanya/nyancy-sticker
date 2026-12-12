"use client";

import { ChevronDown, ChevronUp, X } from "lucide-react";
import { useState } from "react";

interface Props {
  /** 可用标签按使用频率降序 */
  tags: { tag: string; count: number }[];
  selected: readonly string[];
  onToggle: (tag: string) => void;
  onClear: () => void;
}

const DEFAULT_VISIBLE_TAGS = 12;

export function TagFilter({ tags, selected, onToggle, onClear }: Props) {
  const [expanded, setExpanded] = useState(false);

  if (tags.length === 0) return null;

  const limitedTags = tags.slice(0, 36);
  const hasMore = limitedTags.length > DEFAULT_VISIBLE_TAGS;
  const visibleTags = expanded
    ? limitedTags
    : [
        ...limitedTags.slice(0, DEFAULT_VISIBLE_TAGS),
        ...limitedTags
          .slice(DEFAULT_VISIBLE_TAGS)
          .filter((item) => selected.includes(item.tag)),
      ];

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {visibleTags.map(({ tag, count }) => {
        const active = selected.includes(tag);
        return (
          <button
            key={tag}
            type="button"
            onClick={() => onToggle(tag)}
            aria-pressed={active}
            className={`motion-press ui-focus inline-flex h-7 items-center gap-1 rounded-md border px-2.5 text-xs font-medium transition-colors duration-120 ${
              active
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border-subtle bg-default-50 text-foreground/85 hover:border-default-300 hover:bg-default-100 hover:text-foreground"
            }`}
          >
            <span>#{tag}</span>
            <span className={`tabular-nums ${active ? "opacity-80" : "text-muted"}`}>
              {count}
            </span>
          </button>
        );
      })}
      {hasMore ? (
        <button
          type="button"
          onClick={() => setExpanded((value) => !value)}
          className="ui-focus inline-flex h-7 items-center gap-1 rounded-md px-2 text-xs font-medium text-muted transition hover:bg-default-100 hover:text-foreground"
        >
          {expanded ? (
            <>
              <span>收起</span>
              <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
            </>
          ) : (
            <>
              <span className="tabular-nums">更多 ({limitedTags.length - DEFAULT_VISIBLE_TAGS})</span>
              <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
            </>
          )}
        </button>
      ) : null}
      {selected.length > 0 ? (
        <button
          type="button"
          onClick={onClear}
          className="ui-focus inline-flex h-7 items-center gap-1 rounded-md border border-danger/30 bg-danger/8 px-2 text-xs font-medium text-danger transition hover:bg-danger/15"
        >
          <X className="h-3 w-3" aria-hidden="true" />
          <span>清空标签</span>
        </button>
      ) : null}
    </div>
  );
}
