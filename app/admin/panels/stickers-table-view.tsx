"use client";

import { RotateCcw, Search, SlidersHorizontal } from "lucide-react";
import { useState } from "react";
import { Button, Input, SegmentedTabs } from "@/components/ui/heroui-compat";
import { CategorySelect } from "@/app/admin/category-select";
import { StickerEditModal } from "./sticker-edit-modal";
import { StickersBulkModal } from "./stickers-bulk-modal";
import type { StickersTableController } from "./stickers-table-controller";
import { StickersDesktopTable } from "./stickers-desktop-table";
import { StickersResponsiveList } from "./stickers-responsive-list";
import { PageSizeSelect } from "./stickers-table-parts";
import type { StickersTableProps } from "./stickers-table-types";

const STATUS_FILTER_OPTIONS = [
  { value: "", label: "全部" },
  { value: "approved", label: "已发布" },
  { value: "pending", label: "待审核" },
  { value: "rejected", label: "已拒绝" },
] as const;

export function StickersTableView(
  props: StickersTableProps & { readonly controller: StickersTableController },
) {
  const { controller } = props;
  return (
    <div className="flex flex-col gap-3.5">
      <QuickFilterBar {...props} controller={controller} />
      <SelectionToolbar controller={controller} total={props.total} />
      <StickersDesktopTable
        categories={props.categories}
        characters={props.characters}
        filters={controller.navigation.filters}
        items={props.items}
        onApplyFilter={controller.navigation.applyFilter}
        onSort={controller.navigation.setSort}
        onToggleAll={controller.selection.toggleAll}
        selectedSet={controller.selection.selectedSet}
        sort={props.sort}
      />
      <StickersResponsiveList
        items={props.items}
        categoryDisplayMap={controller.categoryDisplayMap}
        selectedSet={controller.selection.selectedSet}
        onEdit={controller.setEditing}
        onToggle={controller.selection.toggleOne}
        onQuickStatus={controller.quickStatus.update}
        quickStatusPendingId={controller.quickStatus.pendingId}
      />
      <Pagination {...props} controller={controller} />
      <TableDialogs {...props} controller={controller} />
    </div>
  );
}

function QuickFilterBar(
  props: StickersTableProps & { readonly controller: StickersTableController },
) {
  const { filters, applyFilter } = props.controller.navigation;
  const [searchDraft, setSearchDraft] = useState(filters.q);
  const [syncedQuery, setSyncedQuery] = useState(filters.q);

  if (syncedQuery !== filters.q) {
    setSyncedQuery(filters.q);
    setSearchDraft(filters.q);
  }

  const hasFilters = Boolean(
    filters.q || filters.status || filters.character || filters.category || filters.submitter,
  );
  const subCategories = filters.character
    ? props.categories.filter((c) => c.characterId === filters.character)
    : [];

  const submitSearch = () => {
    if (searchDraft.trim() !== filters.q) {
      applyFilter({ q: searchDraft });
    }
  };

  return (
    <section className="admin-toolbar flex flex-col gap-3 p-3.5 sm:p-4">
      <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center">
        <div className="relative min-w-0 flex-1">
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
            aria-hidden="true"
          />
          <Input
            type="search"
            value={searchDraft}
            onChange={(event) => setSearchDraft(event.target.value)}
            onBlur={submitSearch}
            onKeyDown={(event) => {
              if (event.key === "Enter") submitSearch();
            }}
            placeholder="搜索名称 / 编号 / 标签（回车筛选）"
            aria-label="筛选表情包"
            className="field-control !pl-10"
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <SegmentedTabs
            ariaLabel="按状态筛选"
            size="sm"
            value={filters.status}
            onChange={(status) => applyFilter({ status })}
            options={STATUS_FILTER_OPTIONS}
          />
          {hasFilters ? (
            <Button
              size="sm"
              variant="ghost"
              onPress={() => {
                setSearchDraft("");
                applyFilter({ q: "", status: "", character: "", category: "", submitter: "" });
              }}
              className="motion-press"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              清空筛选
            </Button>
          ) : null}
        </div>
      </div>

      <div className="grid gap-2 sm:grid-cols-2 lg:max-w-xl">
        <CategorySelect
          categories={props.characters}
          value={filters.character}
          placeholder="全部角色"
          onChange={(character) => applyFilter({ character, category: "" })}
        />
        <CategorySelect
          categories={subCategories}
          value={filters.category}
          placeholder={filters.character ? "全部分类" : "先选角色"}
          onChange={(category) => applyFilter({ category })}
        />
      </div>
    </section>
  );
}

function SelectionToolbar({
  controller,
  total,
}: {
  readonly controller: StickersTableController;
  readonly total: number;
}) {
  const count = controller.selection.selected.length;
  return (
    <div className="admin-toolbar flex flex-wrap items-center justify-between gap-2.5 px-4 py-3">
      <Button
        size="sm"
        variant={count > 0 ? "primary" : "soft"}
        className="motion-press tabular-nums"
        isDisabled={count === 0}
        onPress={() => controller.bulk.setOpen(true)}
      >
        <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
        批量操作（{count}）
      </Button>
      <span className="text-xs font-medium text-muted tabular-nums">共 {total} 张表情包</span>
    </div>
  );
}

function Pagination(props: StickersTableProps & { readonly controller: StickersTableController }) {
  return (
    <div className="admin-toolbar flex flex-wrap items-center justify-between gap-2.5 px-4 py-3 text-xs font-medium text-muted tabular-nums sm:text-sm">
      <span>
        第 {props.page} / {props.pageCount} 页 · 共 {props.total} 条
      </span>
      <div className="flex items-center gap-2">
        <PageSizeSelect
          value={String(props.pageSize)}
          onChange={props.controller.navigation.setPageSize}
        />
        <Button
          size="sm"
          variant="soft"
          isDisabled={props.page <= 1}
          onPress={() => props.controller.navigation.goPage(props.page - 1)}
          className="motion-press"
        >
          上一页
        </Button>
        <Button
          size="sm"
          variant="soft"
          isDisabled={props.page >= props.pageCount}
          onPress={() => props.controller.navigation.goPage(props.page + 1)}
          className="motion-press"
        >
          下一页
        </Button>
      </div>
    </div>
  );
}

function TableDialogs(props: StickersTableProps & { readonly controller: StickersTableController }) {
  const { bulk, editing, selection } = props.controller;
  return (
    <>
      {editing ? (
        <StickerEditModal
          sticker={editing}
          categories={props.categories}
          characters={props.characters}
          onClose={() => props.controller.setEditing(null)}
          onSaved={props.controller.onEditSaved}
        />
      ) : null}
      <StickersBulkModal
        topLevels={props.characters}
        subCategories={bulk.subCategories}
        character={bulk.character}
        category={bulk.category}
        isOpen={bulk.isOpen}
        isPending={bulk.isPending}
        selectedCount={selection.selected.length}
        tags={bulk.tags}
        tagDraft={bulk.tagDraft}
        tagMode={bulk.tagMode}
        onAddTag={bulk.addTag}
        onChangeCategory={bulk.setCategory}
        onChangeCharacter={bulk.changeCharacter}
        onChangeTagMode={bulk.setTagMode}
        onChangeTagDraft={bulk.setTagDraft}
        onClose={() => bulk.setOpen(false)}
        deleteDisabledReason={selection.deleteDisabledReason}
        onRemoveTags={bulk.removeTags}
        onRun={bulk.run}
      />
    </>
  );
}
