"use client";

import dynamic from "next/dynamic";
import { ArrowUp, Clock, ImageOff, RotateCcw, Search } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  BatchDownloadBar,
  SelectionModeToggle,
  useStickerSelection,
  type StickerSelection,
} from "./batch-download-controls";
import { SearchBar } from "./search-bar";
import { CategoryTabs } from "./category-tabs";
import { TagFilter } from "./tag-filter";
import { StickerGrid } from "./sticker-grid";
import { useGalleryFilters, type GalleryFilters } from "./use-gallery-filters";
import { useFilteredStickers, useStickerSearch } from "./use-sticker-search";
import { Button, SegmentedTabs } from "@/components/ui/heroui-compat";
import { useFeedback } from "@/components/feedback";
import { copyImage, copyText } from "@/lib/clipboard";
import { useFilterStore } from "@/lib/store";
import type { GallerySortMode } from "@/lib/sticker-order";
import {
  countTagsByCategoryTree,
  countStickersByCategoryTree,
  createCategoryDescendantMap,
  defaultGalleryCategoryId,
  type CategoryTagCount,
} from "@/lib/categories";
import type { Category, Manifest, Sticker } from "@/lib/types";

const SORT_MODE_OPTIONS: readonly { readonly value: GallerySortMode; readonly label: string }[] = [
  { value: "default", label: "默认" },
  { value: "newest", label: "最新" },
  { value: "oldest", label: "最早" },
  { value: "name", label: "名称" },
];

const VALID_SORT_MODES = new Set<string>(SORT_MODE_OPTIONS.map((o) => o.value));

const StickerPreviewModal = dynamic(
  () => import("./sticker-preview-modal").then((module) => module.StickerPreviewModal),
  { ssr: false },
);

interface Props {
  readonly manifest: Manifest;
  readonly characterId?: string;
  readonly characterName?: string;
  readonly showAllCategoryTab?: boolean;
}

export function StickerGallery({
  manifest,
  characterId = "all",
  characterName = "stickers",
  showAllCategoryTab = false,
}: Props) {
  const view = useGalleryView({ manifest, characterId, characterName, showAllCategoryTab });
  return (
    <GalleryView
      {...view}
      characterId={characterId}
      categories={manifest.categories}
      showAllCategoryTab={showAllCategoryTab}
    />
  );
}

function useGalleryView({
  manifest,
  characterId = "all",
  characterName = "stickers",
  showAllCategoryTab = false,
}: Props) {
  const { categories, stickers } = manifest;
  const filters = useGalleryFilters({ characterId, categories, showAllCategoryTab });
  const recents = useFilterStore((state) => state.recents);
  const pushRecent = useFilterStore((state) => state.pushRecent);
  const resetStore = useFilterStore((state) => state.reset);
  const feedback = useFeedback();
  const [busyCopyId, setBusyCopyId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const copyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) window.clearTimeout(copyTimerRef.current);
    };
  }, []);

  const onQuickCopy = useCallback(
    async (sticker: Sticker) => {
      if (busyCopyId) return;
      setBusyCopyId(sticker.id);
      if (sticker.ext === "gif") {
        const ok = await copyText(sticker.src);
        setBusyCopyId(null);
        if (ok) {
          pushRecent(sticker.id);
          setCopiedId(sticker.id);
          if (copyTimerRef.current) window.clearTimeout(copyTimerRef.current);
          copyTimerRef.current = window.setTimeout(() => setCopiedId(null), 3000);
          feedback.success("GIF 链接已复制");
        } else {
          feedback.error("复制失败，请点开详情后重试");
        }
        return;
      }

      const result = await copyImage(sticker.src);
      setBusyCopyId(null);
      if (result.ok) {
        pushRecent(sticker.id);
        setCopiedId(sticker.id);
        if (copyTimerRef.current) window.clearTimeout(copyTimerRef.current);
        copyTimerRef.current = window.setTimeout(() => setCopiedId(null), 3000);
        feedback.success("图片已复制");
      } else {
        feedback.error("当前浏览器不支持直接复制图片，请点开详情下载");
      }
    },
    [busyCopyId, feedback, pushRecent],
  );
  const index = useStickerSearch({ stickers, query: filters.deferredQuery });
  const derived = useMemo(
    () => createGalleryDerivedData(categories, stickers),
    [categories, stickers],
  );
  const topTags = useMemo(
    () => getTopTags(derived.tagsByCategory, filters.category),
    [derived.tagsByCategory, filters.category],
  );
  const [active, setActive] = useState<Sticker | null>(null);
  const [open, setOpen] = useState(false);
  const [sortMode, setSortMode] = useState<GallerySortMode>(() => readInitialSortMode());
  const [onlyRecent, setOnlyRecent] = useState<boolean>(() => readInitialOnlyRecent());
  const hydratedUrlRef = useRef(false);

  const defaultCategory = useMemo(
    () => defaultGalleryCategoryId(categories, showAllCategoryTab),
    [categories, showAllCategoryTab],
  );

  // Hydrate Zustand filter store from URL query params once per character
  useEffect(() => {
    hydratedUrlRef.current = false;
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const q = params.get("q");
    const cat = params.get("cat");
    const tagsParam = params.get("tags");

    if (q) filters.setQuery(q);
    if (cat && categories.some((item) => item.id === cat)) filters.setCategory(cat);
    if (tagsParam) {
      tagsParam
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean)
        .forEach((tag) => {
          if (!filters.tags.includes(tag)) filters.toggleTag(tag);
        });
    }
    hydratedUrlRef.current = true;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [characterId]);

  // Sync active filters to URL via replaceState without triggering server navigation
  useEffect(() => {
    if (!hydratedUrlRef.current || typeof window === "undefined") return;
    const params = new URLSearchParams();
    if (filters.query.trim()) params.set("q", filters.query.trim());
    if (filters.category && filters.category !== defaultCategory) params.set("cat", filters.category);
    if (filters.tags.length > 0) params.set("tags", filters.tags.join(","));
    if (sortMode !== "default") params.set("sort", sortMode);
    if (onlyRecent) params.set("recent", "1");
    const queryStr = params.toString();
    const nextUrl = `${window.location.pathname}${queryStr ? `?${queryStr}` : ""}`;
    window.history.replaceState(null, "", nextUrl);
  }, [defaultCategory, filters.category, filters.query, filters.tags, onlyRecent, sortMode]);

  const recentCount = useMemo(() => {
    if (recents.length === 0) return 0;
    const recentSet = new Set(recents);
    return stickers.reduce((acc, item) => (recentSet.has(item.id) ? acc + 1 : acc), 0);
  }, [recents, stickers]);

  const baseFiltered = useFilteredStickers({
    stickers,
    index,
    filters,
    descendantMap: derived.descendantMap,
    sortMode,
  });

  const filtered = useMemo(() => {
    if (!onlyRecent) return baseFiltered;
    const orderMap = new Map(recents.map((id, idx) => [id, idx]));
    return baseFiltered
      .filter((item) => orderMap.has(item.id))
      .sort((a, b) => (orderMap.get(a.id) ?? 0) - (orderMap.get(b.id) ?? 0));
  }, [baseFiltered, onlyRecent, recents]);

  const selection = useStickerSelection(filtered, characterName);
  const onOpen = useStickerOpen(selection, setActive, setOpen);

  const activeIndex = useMemo(
    () => (active ? filtered.findIndex((item) => item.id === active.id) : -1),
    [active, filtered],
  );

  const onPrev = useCallback(() => {
    if (filtered.length < 2 || activeIndex === -1) return;
    const prevIdx = (activeIndex - 1 + filtered.length) % filtered.length;
    setActive(filtered[prevIdx] ?? null);
  }, [activeIndex, filtered]);

  const onNext = useCallback(() => {
    if (filtered.length < 2 || activeIndex === -1) return;
    const nextIdx = (activeIndex + 1) % filtered.length;
    setActive(filtered[nextIdx] ?? null);
  }, [activeIndex, filtered]);

  const onSelectTagFromModal = useCallback(
    (tag: string) => {
      if (!filters.tags.includes(tag)) filters.toggleTag(tag);
      setOpen(false);
    },
    [filters],
  );

  const hasActiveFilters = Boolean(
    filters.query.trim() ||
      filters.tags.length > 0 ||
      onlyRecent ||
      sortMode !== "default" ||
      (filters.category && filters.category !== defaultCategory),
  );

  const resetAllFilters = useCallback(() => {
    resetStore();
    filters.setCategory(defaultCategory);
    setSortMode("default");
    setOnlyRecent(false);
  }, [defaultCategory, filters, resetStore]);

  return {
    active,
    activeIndex,
    busyCopyId,
    copiedId,
    derived,
    filtered,
    filters,
    hasActiveFilters,
    onNext,
    onOpen,
    onPrev,
    onQuickCopy,
    onSelectTagFromModal,
    onlyRecent,
    open,
    recentCount,
    resetAllFilters,
    selection,
    setOnlyRecent,
    setOpen,
    setSortMode,
    sortMode,
    topTags,
  };
}

function GalleryView(
  options: ReturnType<typeof useGalleryView> &
    Pick<Props, "characterId" | "showAllCategoryTab"> & { readonly categories: readonly Category[] },
) {
  return (
    <div className={options.selection.isSelectionMode ? "flex flex-col gap-5 pb-24" : "flex flex-col gap-5"}>
      <GalleryControls
        characterId={options.characterId ?? "all"}
        categories={options.categories}
        counts={options.derived.categoryCounts}
        filters={options.filters}
        hasActiveFilters={options.hasActiveFilters}
        onResetFilters={options.resetAllFilters}
        onlyRecent={options.onlyRecent}
        onToggleRecent={() => options.setOnlyRecent((value) => !value)}
        recentCount={options.recentCount}
        resultCount={options.filtered.length}
        showAllCategoryTab={options.showAllCategoryTab ?? false}
        selection={options.selection}
        sortMode={options.sortMode}
        onSortModeChange={options.setSortMode}
        topTags={options.topTags}
      />
      {options.filtered.length === 0 ? (
        <EmptyState hasActiveFilters={options.hasActiveFilters} onReset={options.resetAllFilters} />
      ) : (
        <StickerGrid
          stickers={options.filtered}
          onOpen={options.onOpen}
          onQuickCopy={options.onQuickCopy}
          busyCopyId={options.busyCopyId}
          copiedId={options.copiedId}
          isSelectionMode={options.selection.isSelectionMode}
          selectedIds={options.selection.selectedIds}
        />
      )}
      <BatchDownloadBar selection={options.selection} />
      {!options.selection.isSelectionMode ? <FloatingScrollHelper /> : null}
      <StickerPreviewModal
        sticker={options.active}
        categoryLabel={
          options.active
            ? (options.categories.find((c) => c.id === options.active?.category)?.name ??
              options.active.category)
            : undefined
        }
        isOpen={options.open}
        onOpenChange={options.setOpen}
        currentIndex={options.activeIndex >= 0 ? options.activeIndex : undefined}
        totalCount={options.filtered.length}
        onPrev={options.filtered.length > 1 ? options.onPrev : undefined}
        onNext={options.filtered.length > 1 ? options.onNext : undefined}
        onSelectTag={options.onSelectTagFromModal}
      />
    </div>
  );
}

function FloatingScrollHelper() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const onScroll = () => setVisible(window.scrollY > 360);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  if (!visible) return null;

  const focusSearch = () => {
    window.scrollTo({ top: 0, behavior: "smooth" });
    window.setTimeout(() => {
      document.querySelector<HTMLInputElement>("input[type='search']")?.focus();
    }, 220);
  };

  return (
    <div className="motion-popover fixed bottom-5 right-4 z-40 flex items-center gap-1 rounded-xl border border-border-subtle bg-surface-raised p-1.5 shadow-[var(--glass-shadow-popover)] sm:right-6">
      <button
        type="button"
        onClick={focusSearch}
        aria-label="回到顶部并搜索"
        title="搜索表情包"
        className="motion-press ui-focus flex h-8 w-8 items-center justify-center rounded-lg text-foreground/85 hover:bg-default-100 hover:text-primary"
      >
        <Search className="h-4 w-4" aria-hidden="true" />
      </button>
      <button
        type="button"
        onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
        aria-label="回到顶部"
        title="回到顶部"
        className="motion-press ui-focus flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground hover:bg-primary/90"
      >
        <ArrowUp className="h-4 w-4" aria-hidden="true" />
      </button>
    </div>
  );
}

function useStickerOpen(
  selection: StickerSelection,
  setActive: (sticker: Sticker) => void,
  setOpen: (open: boolean) => void,
) {
  const { isSelectionMode, toggle } = selection;
  return useCallback(
    (sticker: Sticker, options?: { readonly shiftKey?: boolean }) => {
      if (isSelectionMode) {
        toggle(sticker.id, options);
        return;
      }
      setActive(sticker);
      setOpen(true);
    },
    [isSelectionMode, setActive, setOpen, toggle],
  );
}

function GalleryControls({
  characterId,
  categories,
  counts,
  filters,
  hasActiveFilters,
  onResetFilters,
  onSortModeChange,
  onlyRecent,
  onToggleRecent,
  recentCount,
  resultCount,
  showAllCategoryTab,
  selection,
  sortMode,
  topTags,
}: GalleryControlsProps) {
  return (
    <section className="toolbar flex flex-col gap-3 p-3.5 sm:p-4">
      <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center">
        <div className="min-w-0 flex-1">
          <SearchBar key={characterId} query={filters.query} onQueryChange={filters.setQuery} />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <SegmentedTabs
            ariaLabel="排序方式"
            size="sm"
            value={sortMode}
            onChange={onSortModeChange}
            options={SORT_MODE_OPTIONS}
            className="w-full sm:w-auto [&>button]:flex-1 sm:[&>button]:flex-none"
          />
          {recentCount > 0 ? (
            <button
              type="button"
              aria-pressed={onlyRecent}
              onClick={onToggleRecent}
              className={`motion-press ui-focus inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-xs font-medium transition-colors duration-120 ${
                onlyRecent
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border-subtle bg-default-50 text-foreground/85 hover:border-default-300 hover:bg-default-100"
              }`}
            >
              <Clock className="h-3.5 w-3.5" aria-hidden="true" />
              <span>最近用过</span>
              <span className="tabular-nums opacity-80">{recentCount}</span>
            </button>
          ) : null}
          {hasActiveFilters ? (
            <Button size="sm" variant="ghost" onPress={onResetFilters} className="motion-press h-9">
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              重置
            </Button>
          ) : null}
          <div className="flex w-full items-center justify-between gap-2 sm:ml-auto sm:w-auto lg:ml-0">
            <span className="text-xs font-medium text-muted tabular-nums sm:hidden">
              共 {resultCount} 张
            </span>
            <SelectionModeToggle selection={selection} />
          </div>
        </div>
      </div>
      <CategoryTabs
        categories={categories}
        counts={counts}
        selectedCategory={filters.category}
        onCategoryChange={filters.setCategory}
        showAllCategoryTab={showAllCategoryTab}
      />
      <TagFilter
        tags={topTags}
        selected={filters.tags}
        onToggle={filters.toggleTag}
        onClear={filters.clearTags}
      />
    </section>
  );
}

function readInitialSortMode(): GallerySortMode {
  if (typeof window === "undefined") return "default";
  const value = new URLSearchParams(window.location.search).get("sort");
  return value && VALID_SORT_MODES.has(value) ? (value as GallerySortMode) : "default";
}

function readInitialOnlyRecent(): boolean {
  if (typeof window === "undefined") return false;
  return new URLSearchParams(window.location.search).get("recent") === "1";
}

function createGalleryDerivedData(
  categories: readonly Category[],
  stickers: readonly Sticker[],
) {
  const descendantMap = createCategoryDescendantMap(categories);
  return {
    descendantMap,
    categoryCounts: countStickersByCategoryTree(categories, stickers),
    tagsByCategory: countTagsByCategoryTree(categories, stickers),
  };
}

function getTopTags(
  tagsByCategory: ReadonlyMap<string | null, CategoryTagCount[]>,
  category: string | null,
) {
  return tagsByCategory.get(category) ?? tagsByCategory.get(null) ?? [];
}

function EmptyState({
  hasActiveFilters,
  onReset,
}: {
  readonly hasActiveFilters: boolean;
  readonly onReset: () => void;
}) {
  return (
    <div className="motion-panel surface flex flex-col items-center justify-center gap-3 px-6 py-16 text-center">
      <span className="flex h-12 w-12 items-center justify-center rounded-2xl border border-[var(--glass-border)] bg-[var(--glass-field-bg)] text-muted">
        <ImageOff className="h-5 w-5" aria-hidden="true" />
      </span>
      <div>
        <p className="text-sm font-medium text-foreground">没找到匹配的表情包</p>
        <p className="mt-1 text-xs text-muted">换个关键词或调整筛选条件试试</p>
      </div>
      {hasActiveFilters ? (
        <Button size="sm" variant="soft" onPress={onReset} className="motion-press">
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          重置全部筛选
        </Button>
      ) : null}
    </div>
  );
}

interface GalleryControlsProps {
  readonly characterId: string;
  readonly categories: readonly Category[];
  readonly counts: Record<string, number>;
  readonly filters: GalleryFilters;
  readonly hasActiveFilters: boolean;
  readonly onResetFilters: () => void;
  readonly onSortModeChange: (sortMode: GallerySortMode) => void;
  readonly onlyRecent: boolean;
  readonly onToggleRecent: () => void;
  readonly recentCount: number;
  readonly resultCount: number;
  readonly showAllCategoryTab: boolean;
  readonly selection: StickerSelection;
  readonly sortMode: GallerySortMode;
  readonly topTags: CategoryTagCount[];
}
