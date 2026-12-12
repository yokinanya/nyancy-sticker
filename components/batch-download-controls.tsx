"use client";

import { CheckSquare, Download, Square, X } from "lucide-react";
import { useCallback, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useFeedback } from "@/components/feedback";
import { Button } from "@/components/ui/heroui-compat";
import { downloadStickerZip } from "@/lib/clipboard";
import type { Sticker } from "@/lib/types";

const UNSAFE_FILENAME_PATTERN = /[\\/:*?"<>|]+/g;
const EDGE_SEPARATOR_PATTERN = /^[.\s_-]+|[.\s_-]+$/g;

export type StickerSelection = ReturnType<typeof useStickerSelection>;

export function useStickerSelection(filtered: readonly Sticker[], filenameBase: string) {
  const [isSelectionMode, setSelectionMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<ReadonlySet<string>>(() => new Set());
  const [isDownloading, setDownloading] = useState(false);
  const lastAnchorIdRef = useRef<string | null>(null);
  const feedback = useFeedback();

  const enter = useCallback(() => setSelectionMode(true), []);
  const exit = useCallback(() => {
    setSelectionMode(false);
    setSelectedIds(new Set());
    lastAnchorIdRef.current = null;
  }, []);
  const clear = useCallback(() => {
    setSelectedIds(new Set());
    lastAnchorIdRef.current = null;
  }, []);
  const toggle = useCallback(
    (id: string, options?: { readonly shiftKey?: boolean }) => {
      if (options?.shiftKey && lastAnchorIdRef.current) {
        const startIdx = filtered.findIndex((item) => item.id === lastAnchorIdRef.current);
        const endIdx = filtered.findIndex((item) => item.id === id);
        if (startIdx !== -1 && endIdx !== -1) {
          const [from, to] = startIdx < endIdx ? [startIdx, endIdx] : [endIdx, startIdx];
          setSelectedIds((current) => {
            const next = new Set(current);
            for (let i = from; i <= to; i += 1) {
              const target = filtered[i];
              if (target) next.add(target.id);
            }
            return next;
          });
          lastAnchorIdRef.current = id;
          return;
        }
      }
      setSelectedIds((current) => toggleId(current, id));
      lastAnchorIdRef.current = id;
    },
    [filtered],
  );
  const selectVisible = useCallback(() => {
    setSelectedIds(new Set(filtered.map((sticker) => sticker.id)));
  }, [filtered]);
  const invertVisible = useCallback(() => {
    setSelectedIds((current) => invertFilteredIds(current, filtered));
  }, [filtered]);
  const download = useCallback(async () => {
    await downloadSelected([...selectedIds], filenameBase, setDownloading, feedback);
  }, [feedback, filenameBase, selectedIds]);

  return {
    clear,
    download,
    enter,
    exit,
    isDownloading,
    isSelectionMode,
    invertVisible,
    selectVisible,
    selectedCount: selectedIds.size,
    selectedIds,
    toggle,
  };
}

export function SelectionModeToggle({ selection }: { selection: StickerSelection }) {
  const label = selection.isSelectionMode ? "完成" : "批量下载";
  return (
    <Button
      variant={selection.isSelectionMode ? "primary" : "soft"}
      size="md"
      onPress={selection.isSelectionMode ? selection.exit : selection.enter}
      className="motion-press h-9 shrink-0"
      aria-pressed={selection.isSelectionMode}
    >
      {selection.isSelectionMode ? (
        <CheckSquare className="h-4 w-4" aria-hidden="true" />
      ) : (
        <Square className="h-4 w-4" aria-hidden="true" />
      )}
      {label}
    </Button>
  );
}

export function BatchDownloadBar({ selection }: { selection: StickerSelection }) {
  if (!selection.isSelectionMode) return null;
  return <FloatingToolbar selection={selection} />;
}

function FloatingToolbar({ selection }: { selection: StickerSelection }) {
  if (typeof document === "undefined") return null;
  return createPortal(<ToolbarContent selection={selection} />, document.body);
}

function ToolbarContent({ selection }: { selection: StickerSelection }) {
  return (
    <div className="motion-toast fixed inset-x-3 bottom-4 z-[80] mx-auto flex max-w-2xl flex-wrap items-center justify-center gap-2 rounded-xl border border-border-subtle bg-surface-raised p-2.5 shadow-[var(--glass-shadow-popover)] sm:left-1/2 sm:right-auto sm:bottom-5 sm:-translate-x-1/2 sm:flex-nowrap sm:px-3.5">
      <span className="px-2 text-sm font-medium text-foreground tabular-nums">
        已选 <strong className="text-primary">{selection.selectedCount}</strong> 张
      </span>
      <div className="hidden h-4 w-px bg-border-subtle/70 sm:block" aria-hidden="true" />
      <SelectVisibleButton selection={selection} />
      <Button variant="soft" size="sm" onPress={selection.invertVisible} className="motion-press">
        反选
      </Button>
      <Button variant="ghost" size="sm" onPress={selection.clear} className="motion-press">
        清空
      </Button>
      <DownloadSelectedButton selection={selection} />
      <Button
        variant="ghost"
        size="sm"
        onPress={selection.exit}
        aria-label="退出批量选择"
        className="h-8 w-8 p-0 text-muted hover:text-foreground"
      >
        <X className="h-4 w-4" aria-hidden="true" />
      </Button>
    </div>
  );
}

function SelectVisibleButton({ selection }: { selection: StickerSelection }) {
  return (
    <Button variant="soft" size="sm" onPress={selection.selectVisible} className="motion-press">
      <CheckSquare className="h-3.5 w-3.5" aria-hidden="true" />
      全选当前
    </Button>
  );
}

function DownloadSelectedButton({ selection }: { selection: StickerSelection }) {
  return (
    <Button
      variant="primary"
      size="sm"
      isPending={selection.isDownloading}
      isDisabled={selection.selectedCount === 0}
      onPress={selection.download}
      className="motion-press"
    >
      <Download className="h-3.5 w-3.5" aria-hidden="true" />
      打包下载
    </Button>
  );
}

function toggleId(current: ReadonlySet<string>, id: string) {
  const next = new Set(current);
  if (next.has(id)) next.delete(id);
  else next.add(id);
  return next;
}

function invertFilteredIds(current: ReadonlySet<string>, filtered: readonly Sticker[]) {
  const next = new Set(current);
  for (const sticker of filtered) {
    if (next.has(sticker.id)) next.delete(sticker.id);
    else next.add(sticker.id);
  }
  return next;
}

async function downloadSelected(
  ids: readonly string[],
  filenameBase: string,
  setDownloading: (value: boolean) => void,
  feedback: ReturnType<typeof useFeedback>,
) {
  if (ids.length === 0) {
    feedback.error("请先选择表情包");
    return;
  }
  setDownloading(true);
  try {
    await downloadStickerZip(ids, `${safeFilenameBase(filenameBase)}-${ids.length}.zip`);
    feedback.success("已开始下载 ZIP");
  } catch (error) {
    feedback.error((error as Error).message);
  } finally {
    setDownloading(false);
  }
}

function safeFilenameBase(value: string) {
  return value.replace(UNSAFE_FILENAME_PATTERN, "_").replace(EDGE_SEPARATOR_PATTERN, "") || "stickers";
}
