"use client";

import { Checkbox } from "@/components/ui/heroui-compat";
import type { AdminStickerRow, StickerSort } from "@/lib/queries/admin-stickers";
import type { Category, Character } from "@/lib/types";
import {
  CategoryFilterContent,
  StatusFilterContent,
  TextFilterContent,
} from "./stickers-table-filter-fields";
import { FilterHeader } from "./stickers-table-header";
import type { StickerFilterUpdates, StickerTableFilters } from "./stickers-table-query";

interface Props {
  categories: readonly Category[];
  characters: readonly Character[];
  filters: StickerTableFilters;
  items: readonly AdminStickerRow[];
  onApplyFilter: (updates: StickerFilterUpdates) => void;
  onSort: (sort: StickerSort) => void;
  onToggleAll: () => void;
  selectedSet: ReadonlySet<string>;
  sort: StickerSort;
}

export function StickersDesktopTable({
  categories,
  characters,
  filters,
  items,
  onApplyFilter,
  onSort,
  onToggleAll,
  selectedSet,
  sort,
}: Props) {
  return (
    <div className="desktop-table-wrap admin-panel overflow-x-auto">
      <table className="w-full min-w-[980px] text-left text-sm">
        <StickerTableHead
          categories={categories}
          characters={characters}
          filters={filters}
          items={items}
          onApplyFilter={onApplyFilter}
          onSort={onSort}
          onToggleAll={onToggleAll}
          selectedSet={selectedSet}
          sort={sort}
        />
      </table>
    </div>
  );
}

function StickerTableHead({
  categories,
  characters,
  filters,
  items,
  onApplyFilter,
  onSort,
  onToggleAll,
  selectedSet,
  sort,
}: Props) {
  return (
    <thead className="border-b border-[var(--glass-border-muted)] bg-surface-muted/45 text-xs text-muted">
      <tr>
        <th className="w-10 px-4 py-3">
          <Checkbox
            aria-label="全选"
            isSelected={items.length > 0 && items.every((item) => selectedSet.has(item.id))}
            onChange={onToggleAll}
          >
            <Checkbox.Control>
              <Checkbox.Indicator />
            </Checkbox.Control>
          </Checkbox>
        </th>
        <th className="p-3 font-medium">预览</th>
        <NameHeader filters={filters} onApplyFilter={onApplyFilter} onSort={onSort} sort={sort} />
        <CategoryHeader
          categories={categories}
          characters={characters}
          filters={filters}
          onApplyFilter={onApplyFilter}
          onSort={onSort}
          sort={sort}
        />
        <th className="p-3 font-medium">标签</th>
        <StatusHeader filters={filters} onApplyFilter={onApplyFilter} onSort={onSort} sort={sort} />
        <SubmitterHeader filters={filters} onApplyFilter={onApplyFilter} onSort={onSort} sort={sort} />
        <th className="p-3 font-medium">操作</th>
      </tr>
    </thead>
  );
}

function NameHeader({ filters, onApplyFilter, onSort, sort }: HeaderProps) {
  return (
    <FilterHeader active={!!filters.q} asc="name" desc="name-desc" label="名称" onSort={onSort} sort={sort}>
      {(close) => (
        <TextFilterContent
          filterKey="q"
          label="搜索名称 / ID / 标签"
          value={filters.q}
          onApply={(updates) => applyAndClose(updates, onApplyFilter, close)}
        />
      )}
    </FilterHeader>
  );
}

function CategoryHeader({
  categories,
  characters,
  filters,
  onApplyFilter,
  onSort,
  sort,
}: HeaderProps & {
  categories: readonly Category[];
  characters: readonly Character[];
}) {
  return (
    <FilterHeader
      active={!!filters.character || !!filters.category}
      asc="category"
      desc="category-desc"
      label="分类"
      onSort={onSort}
      sort={sort}
    >
      {(close) => (
        <CategoryFilterContent
          categories={categories}
          characters={characters}
          filters={filters}
          onApply={(updates) => applyAndClose(updates, onApplyFilter, close)}
        />
      )}
    </FilterHeader>
  );
}

function StatusHeader({ filters, onApplyFilter, onSort, sort }: HeaderProps) {
  return (
    <FilterHeader active={!!filters.status} asc="status" desc="status-desc" label="状态" onSort={onSort} sort={sort}>
      {(close) => (
        <StatusFilterContent
          value={filters.status}
          onApply={(updates) => applyAndClose(updates, onApplyFilter, close)}
        />
      )}
    </FilterHeader>
  );
}

function SubmitterHeader({ filters, onApplyFilter, onSort, sort }: HeaderProps) {
  return (
    <FilterHeader
      active={!!filters.submitter}
      asc="submitter"
      desc="submitter-desc"
      label="投稿者"
      onSort={onSort}
      sort={sort}
    >
      {(close) => (
        <TextFilterContent
          filterKey="submitter"
          label="GitHub / CatNook / 昵称 / 用户 ID"
          value={filters.submitter}
          onApply={(updates) => applyAndClose(updates, onApplyFilter, close)}
        />
      )}
    </FilterHeader>
  );
}

interface HeaderProps {
  filters: StickerTableFilters;
  onApplyFilter: (updates: StickerFilterUpdates) => void;
  onSort: (sort: StickerSort) => void;
  sort: StickerSort;
}

function applyAndClose(
  updates: StickerFilterUpdates,
  onApplyFilter: (updates: StickerFilterUpdates) => void,
  close: () => void,
) {
  onApplyFilter(updates);
  close();
}
