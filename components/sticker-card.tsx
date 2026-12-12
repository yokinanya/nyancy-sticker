"use client";

import Image from "next/image";
import { Check, Copy, Link2, LoaderCircle } from "lucide-react";
import { memo, type MouseEvent } from "react";
import type { Sticker } from "@/lib/types";
import { cn } from "@/lib/utils";

interface Props {
  sticker: Sticker;
  onOpen: (s: Sticker, options?: { readonly shiftKey?: boolean }) => void;
  onQuickCopy?: (s: Sticker) => void;
  copyState?: "idle" | "busy" | "copied";
  isSelectable?: boolean;
  isSelected?: boolean;
  priority?: boolean;
}

/**
 * Pure zero-subscription memoized sticker card for 120fps virtualized scrolling.
 * All clipboard, toast, and Zustand state is hoisted to StickerGallery.
 */
function StickerCardComponent({
  sticker,
  onOpen,
  onQuickCopy,
  copyState = "idle",
  isSelectable = false,
  isSelected = false,
  priority,
}: Props) {
  const isGif = sticker.ext === "gif";

  const handleCopyClick = (event: MouseEvent<HTMLButtonElement>) => {
    event.stopPropagation();
    onQuickCopy?.(sticker);
  };

  return (
    <div
      className={cn(
        "sticker-tray group relative aspect-square w-full overflow-hidden border transition-colors duration-120",
        isSelected
          ? "border-accent ring-2 ring-accent/35"
          : "border-border-subtle hover:border-primary/60",
      )}
    >
      <button
        type="button"
        onClick={(event) => onOpen(sticker, { shiftKey: event.shiftKey })}
        className="ui-focus relative block h-full w-full rounded-[var(--radius-card)] text-left"
        aria-label={
          isSelectable
            ? `${isSelected ? "取消选择" : "选择"} ${sticker.name}`
            : `查看 ${sticker.name}`
        }
        aria-pressed={isSelectable ? isSelected : undefined}
      >
        <span
          className="sticker-stage absolute inset-1.5 rounded-lg"
          aria-hidden="true"
        />
        <Image
          src={sticker.previewSrc}
          alt={sticker.name}
          fill
          sizes="(max-width: 640px) 33vw, (max-width: 1024px) 20vw, 180px"
          className="object-contain p-2.5"
          decoding="async"
          unoptimized
          priority={priority}
          fetchPriority={priority ? "high" : "auto"}
        />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 via-black/45 to-transparent px-2.5 pb-2 pt-5 text-left text-xs text-white opacity-0 transition-opacity duration-120 group-hover:opacity-100">
          <div className="truncate font-medium">{sticker.name}</div>
          {sticker.tags.length > 0 ? (
            <div className="mt-0.5 truncate text-[11px] text-white/75">
              {sticker.tags.slice(0, 3).map((t) => `#${t}`).join(" ")}
            </div>
          ) : null}
        </div>
      </button>

      {isGif ? (
        <span className="pointer-events-none absolute left-2 top-2 z-10 rounded bg-black/65 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-white">
          GIF
        </span>
      ) : null}

      {isSelectable ? (
        <SelectionBadge isSelected={isSelected} />
      ) : onQuickCopy ? (
        <button
          type="button"
          onClick={handleCopyClick}
          aria-label={isGif ? `复制 ${sticker.name} 链接` : `复制 ${sticker.name} 图片`}
          title={isGif ? "复制链接" : "复制图片"}
          className={cn(
            "ui-focus absolute right-2 top-2 z-10 hidden h-7 w-7 items-center justify-center rounded-lg border transition-opacity duration-120 sm:flex",
            copyState === "copied"
              ? "border-success bg-success text-white opacity-100"
              : "border-border-subtle bg-surface text-foreground opacity-0 shadow-xs hover:border-primary hover:text-primary group-hover:opacity-100 focus-visible:opacity-100",
          )}
        >
          {copyState === "busy" ? (
            <LoaderCircle className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
          ) : copyState === "copied" ? (
            <Check className="h-3.5 w-3.5 stroke-[2.5]" aria-hidden="true" />
          ) : isGif ? (
            <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
          ) : (
            <Copy className="h-3.5 w-3.5" aria-hidden="true" />
          )}
        </button>
      ) : null}
    </div>
  );
}

function SelectionBadge({ isSelected }: { isSelected: boolean }) {
  return (
    <span
      className={cn(
        "pointer-events-none absolute right-2 top-2 z-10 flex h-6 w-6 items-center justify-center rounded-md border transition-colors duration-120",
        isSelected
          ? "border-accent bg-accent text-white"
          : "border-border-subtle bg-surface text-transparent",
      )}
      aria-hidden="true"
    >
      <Check className="h-3.5 w-3.5 stroke-[2.75]" />
    </span>
  );
}

export const StickerCard = memo(StickerCardComponent);
