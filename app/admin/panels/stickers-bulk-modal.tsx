"use client";

import { X } from "lucide-react";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { Button, Input, Modal, SegmentedTabs, Tag, TagGroup } from "@/components/ui/heroui-compat";
import { CategorySelect } from "@/app/admin/category-select";
import type { Category, Character } from "@/lib/types";

type TagMode = "add-tags" | "remove-tags";

interface Props {
  topLevels: readonly Character[];
  subCategories: readonly Category[];
  character: string;
  category: string;
  isOpen: boolean;
  isPending: boolean;
  selectedCount: number;
  tags: readonly string[];
  tagDraft: string;
  tagMode: TagMode;
  deleteDisabledReason: string | null;
  onAddTag: () => void;
  onChangeCategory: (value: string) => void;
  onChangeCharacter: (value: string) => void;
  onChangeTagMode: (value: TagMode) => void;
  onChangeTagDraft: (value: string) => void;
  onClose: () => void;
  onRemoveTags: (keys: Set<React.Key>) => void;
  onRun: (operation: string) => void;
}

export function StickersBulkModal({
  topLevels,
  subCategories,
  character,
  category,
  isOpen,
  isPending,
  selectedCount,
  tags,
  tagDraft,
  tagMode,
  deleteDisabledReason,
  onAddTag,
  onChangeCategory,
  onChangeCharacter,
  onChangeTagMode,
  onChangeTagDraft,
  onClose,
  onRemoveTags,
  onRun,
}: Props) {
  return (
    <Modal>
      <Modal.Backdrop isOpen={isOpen} onOpenChange={(open) => !open && onClose()}>
        <Modal.Container>
          <Modal.Dialog className="motion-panel modal-surface w-full max-w-lg">
            <Modal.Header className="flex items-center justify-between gap-3 border-b border-[var(--glass-border-muted)] px-5 py-4 sm:px-6">
              <Modal.Heading className="tabular-nums">批量操作（{selectedCount} 张）</Modal.Heading>
              <Modal.CloseTrigger
                aria-label="关闭弹窗"
                className="motion-press ui-focus flex h-8 w-8 items-center justify-center rounded-lg border border-border-subtle bg-default-50 text-muted hover:text-foreground"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </Modal.CloseTrigger>
            </Modal.Header>
            <Modal.Body className="grid gap-5 px-5 py-4 sm:px-6">
              <BulkCategorySection
                category={category}
                character={character}
                isPending={isPending}
                subCategories={subCategories}
                topLevels={topLevels}
                onChangeCategory={onChangeCategory}
                onChangeCharacter={onChangeCharacter}
                onRun={onRun}
              />
              <BulkTagsSection
                isPending={isPending}
                tagDraft={tagDraft}
                tagMode={tagMode}
                tags={tags}
                onAddTag={onAddTag}
                onChangeTagDraft={onChangeTagDraft}
                onChangeTagMode={onChangeTagMode}
                onRemoveTags={onRemoveTags}
                onRun={onRun}
              />
            </Modal.Body>
            <Modal.Footer className="border-t border-[var(--glass-border-muted)] pt-4">
              <BulkFooterActions
                deleteDisabledReason={deleteDisabledReason}
                isPending={isPending}
                selectedCount={selectedCount}
                onClose={onClose}
                onConfirmDelete={() => onRun("delete")}
              />
            </Modal.Footer>
          </Modal.Dialog>
        </Modal.Container>
      </Modal.Backdrop>
    </Modal>
  );
}

function BulkFooterActions({
  deleteDisabledReason,
  isPending,
  selectedCount,
  onClose,
  onConfirmDelete,
}: {
  deleteDisabledReason: string | null;
  isPending: boolean;
  selectedCount: number;
  onClose: () => void;
  onConfirmDelete: () => void;
}) {
  return (
    <div className="flex w-full flex-col gap-2">
      {deleteDisabledReason ? <p className="text-xs text-muted">{deleteDisabledReason}</p> : null}
      <div className="flex justify-end gap-2">
        <Button variant="ghost" onPress={onClose} className="motion-press">
          关闭
        </Button>
        <ConfirmButton
          size="md"
          variant="danger"
          label="删除选中"
          confirmLabel={`确认删除 ${selectedCount} 张`}
          isPending={isPending}
          isDisabled={Boolean(deleteDisabledReason)}
          onConfirm={onConfirmDelete}
        />
      </div>
    </div>
  );
}

function BulkCategorySection({
  category,
  character,
  isPending,
  onChangeCategory,
  onChangeCharacter,
  onRun,
  subCategories,
  topLevels,
}: {
  category: string;
  character: string;
  isPending: boolean;
  onChangeCategory: (value: string) => void;
  onChangeCharacter: (value: string) => void;
  onRun: (operation: string) => void;
  subCategories: readonly Category[];
  topLevels: readonly Character[];
}) {
  return (
    <section className="grid gap-3">
      <h3 className="text-sm font-semibold text-foreground">修改分类</h3>
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        <CategorySelect categories={topLevels} value={character} onChange={onChangeCharacter} />
        <CategorySelect categories={subCategories} value={category} onChange={onChangeCategory} />
      </div>
      <Button
        size="sm"
        variant="primary"
        isPending={isPending}
        isDisabled={!category}
        onPress={() => onRun("category")}
        className="motion-press justify-self-start"
      >
        保存分类
      </Button>
    </section>
  );
}

function BulkTagsSection({
  isPending,
  onAddTag,
  onChangeTagDraft,
  onChangeTagMode,
  onRemoveTags,
  onRun,
  tagDraft,
  tagMode,
  tags,
}: {
  isPending: boolean;
  onAddTag: () => void;
  onChangeTagDraft: (value: string) => void;
  onChangeTagMode: (value: TagMode) => void;
  onRemoveTags: (keys: Set<React.Key>) => void;
  onRun: (operation: string) => void;
  tagDraft: string;
  tagMode: TagMode;
  tags: readonly string[];
}) {
  return (
    <section className="grid gap-3 border-t border-[var(--glass-border-muted)] pt-4">
      <h3 className="text-sm font-semibold text-foreground">标签操作</h3>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-[auto_minmax(0,1fr)_auto]">
        <TagModeSelector onChangeTagMode={onChangeTagMode} tagMode={tagMode} />
        <Input
          value={tagDraft}
          onChange={(event) => onChangeTagDraft(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") onAddTag();
          }}
          placeholder="输入标签后回车"
          className="field-control modal-field"
        />
        <Button variant="soft" onPress={onAddTag} className="motion-press">
          加入
        </Button>
      </div>
      <BulkTagList tags={tags} onRemoveTags={onRemoveTags} />
      <Button
        size="sm"
        variant="primary"
        isPending={isPending}
        isDisabled={tags.length === 0}
        onPress={() => onRun(tagMode)}
        className="motion-press justify-self-start"
      >
        {tagMode === "add-tags" ? "批量添加标签" : "批量移除标签"}
      </Button>
    </section>
  );
}

function TagModeSelector({
  onChangeTagMode,
  tagMode,
}: {
  onChangeTagMode: (value: TagMode) => void;
  tagMode: TagMode;
}) {
  return (
    <SegmentedTabs
      ariaLabel="标签操作模式"
      value={tagMode}
      onChange={onChangeTagMode}
      options={[
        { value: "add-tags", label: "添加" },
        { value: "remove-tags", label: "移除" },
      ]}
    />
  );
}

function BulkTagList({
  onRemoveTags,
  tags,
}: {
  onRemoveTags: (keys: Set<React.Key>) => void;
  tags: readonly string[];
}) {
  if (tags.length === 0) return <p className="text-xs text-muted">还没有选择标签。</p>;
  return (
    <TagGroup
      aria-label="批量标签"
      size="sm"
      variant="surface"
      onRemove={(keys) => onRemoveTags(new Set([...keys]))}
    >
      <TagGroup.List items={tags.map((tag) => ({ id: tag }))}>
        {(item) => <Tag id={item.id}>{item.id}</Tag>}
      </TagGroup.List>
    </TagGroup>
  );
}
