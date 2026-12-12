"use client";

import { ArrowDown, ArrowUp, Plus } from "lucide-react";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { Button, Chip } from "@/components/ui/heroui-compat";
import { deleteCategory, deleteCharacter, reorderCategory } from "@/app/admin/actions";
import type { CategoryWithCount, CharacterWithCount } from "@/lib/queries/categories";
import type { SubmitHandler } from "./category-manager-types";

interface CategoryDetailProps {
  selected: CharacterWithCount | null;
  subcategories: readonly CategoryWithCount[];
  pending: boolean;
  onAddSubcategory: () => void;
  onEditCategory: (category: CategoryWithCount) => void;
  onEditCharacter: (character: CharacterWithCount) => void;
  onSubmit: SubmitHandler;
}

export function CategoryDetail({
  selected,
  subcategories,
  pending,
  onAddSubcategory,
  onEditCategory,
  onEditCharacter,
  onSubmit,
}: CategoryDetailProps) {
  if (!selected) {
    return <p className="admin-panel p-8 text-center text-sm text-muted">先新增一个角色。</p>;
  }

  return (
    <section className="grid gap-4">
      <RoleOverview
        role={selected}
        childCount={subcategories.length}
        totalCount={selected.count}
        pending={pending}
        onAddSubcategory={onAddSubcategory}
        onEdit={() => onEditCharacter(selected)}
        onSubmit={onSubmit}
      />
      <SubcategoryTable
        items={subcategories}
        pending={pending}
        onEdit={onEditCategory}
        onSubmit={onSubmit}
      />
    </section>
  );
}

function RoleOverview({
  role,
  childCount,
  totalCount,
  pending,
  onAddSubcategory,
  onEdit,
  onSubmit,
}: {
  role: CharacterWithCount;
  childCount: number;
  totalCount: number;
  pending: boolean;
  onAddSubcategory: () => void;
  onEdit: () => void;
  onSubmit: SubmitHandler;
}) {
  const onDelete = () => {
    const fd = new FormData();
    fd.set("characterId", role.id);
    onSubmit(deleteCharacter, fd, `已删除：${role.id}`);
  };

  return (
    <div className="admin-panel p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-lg font-semibold tracking-tight text-foreground">{role.name}</h2>
            <Chip size="sm" variant="primary">
              <Chip.Label>{totalCount} 张</Chip.Label>
            </Chip>
            <Chip size="sm" variant="soft">
              <Chip.Label>{visibilityLabel(role.visibility)}</Chip.Label>
            </Chip>
          </div>
          <p className="mt-1 break-all font-mono text-xs text-muted">{role.id}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button size="sm" variant="soft" onPress={onEdit} className="motion-press">
            编辑角色
          </Button>
          <ConfirmButton
            size="sm"
            variant="danger"
            label="删除角色"
            confirmLabel="确认删除"
            isPending={pending}
            onConfirm={onDelete}
          />
          <Button size="sm" variant="primary" onPress={onAddSubcategory} className="motion-press">
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            新增分类
          </Button>
        </div>
      </div>
      <div className="mt-4 grid gap-2.5 sm:grid-cols-3 lg:grid-cols-5">
        <SummaryItem label="子分类" value={`${childCount} 个`} />
        <SummaryItem label="排序权重" value={`${role.sortOrder}`} />
        <SummaryItem label="创建者" value={creatorName(role)} />
        <SummaryItem label="创建时间" value={formatDate(role.createdAt)} />
        <SummaryItem label="背景图" value={role.backgroundImageUrl ? "已设置" : "未设置"} />
      </div>
    </div>
  );
}

function SubcategoryTable({
  items,
  pending,
  onEdit,
  onSubmit,
}: {
  items: readonly CategoryWithCount[];
  pending: boolean;
  onEdit: (category: CategoryWithCount) => void;
  onSubmit: SubmitHandler;
}) {
  return (
    <div className="admin-panel overflow-hidden">
      <div className="flex items-center justify-between border-b border-[var(--glass-border-muted)] px-4 py-3.5">
        <h3 className="admin-section-title">子分类</h3>
        <Chip size="sm" variant="soft">
          <Chip.Label>{items.length}</Chip.Label>
        </Chip>
      </div>
      {items.length === 0 ? (
        <EmptySubcategory />
      ) : (
        <SubcategoryRows items={items} pending={pending} onEdit={onEdit} onSubmit={onSubmit} />
      )}
    </div>
  );
}

function SubcategoryRows({
  items,
  pending,
  onEdit,
  onSubmit,
}: {
  items: readonly CategoryWithCount[];
  pending: boolean;
  onEdit: (category: CategoryWithCount) => void;
  onSubmit: SubmitHandler;
}) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[700px] text-left text-sm">
        <thead className="border-b border-[var(--glass-border-muted)] bg-surface-muted/45 text-xs text-muted">
          <tr>
            <th className="px-4 py-3 font-medium">名称</th>
            <th className="px-4 py-3 font-medium">短名（slug）</th>
            <th className="px-4 py-3 font-medium">排序</th>
            <th className="px-4 py-3 font-medium">表情包</th>
            <th className="px-4 py-3 font-medium">创建者</th>
            <th className="px-4 py-3 font-medium">创建时间</th>
            <th className="px-4 py-3 text-right font-medium">操作</th>
          </tr>
        </thead>
        <tbody>
          {items.map((item, index) => (
            <SubcategoryRow
              key={item.id}
              category={item}
              canMoveUp={index > 0}
              canMoveDown={index < items.length - 1}
              pending={pending}
              onEdit={onEdit}
              onSubmit={onSubmit}
            />
          ))}
        </tbody>
      </table>
    </div>
  );
}

function SubcategoryRow({
  category,
  canMoveUp,
  canMoveDown,
  pending,
  onEdit,
  onSubmit,
}: {
  category: CategoryWithCount;
  canMoveUp: boolean;
  canMoveDown: boolean;
  pending: boolean;
  onEdit: (category: CategoryWithCount) => void;
  onSubmit: SubmitHandler;
}) {
  const onDelete = () => {
    const fd = new FormData();
    fd.set("categoryId", category.id);
    onSubmit(deleteCategory, fd, `已删除：${category.id}`);
  };
  const onMove = (direction: "up" | "down") => {
    const fd = new FormData();
    fd.set("categoryId", category.id);
    fd.set("direction", direction);
    onSubmit(reorderCategory, fd, "已调整分类排序");
  };

  return (
    <tr className="motion-list-item border-b border-[var(--glass-border-muted)] last:border-0 transition hover:bg-primary/[0.05]">
      <td className="px-4 py-3 font-medium text-foreground">{category.name}</td>
      <td className="px-4 py-3 font-mono text-xs text-muted">{category.slug}</td>
      <td className="px-4 py-3 text-muted tabular-nums">
        <div className="inline-flex items-center gap-1.5">
          <span>{category.sortOrder}</span>
          <button
            type="button"
            disabled={!canMoveUp || pending}
            onClick={() => onMove("up")}
            aria-label={`上移 ${category.name}`}
            className="ui-focus flex h-6 w-6 items-center justify-center rounded-md text-muted transition hover:bg-foreground/10 hover:text-foreground disabled:pointer-events-none disabled:opacity-25"
          >
            <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            disabled={!canMoveDown || pending}
            onClick={() => onMove("down")}
            aria-label={`下移 ${category.name}`}
            className="ui-focus flex h-6 w-6 items-center justify-center rounded-md text-muted transition hover:bg-foreground/10 hover:text-foreground disabled:pointer-events-none disabled:opacity-25"
          >
            <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </td>
      <td className="px-4 py-3 text-muted tabular-nums">{category.count} 张</td>
      <td className="px-4 py-3 text-muted">{creatorName(category)}</td>
      <td className="px-4 py-3 text-muted tabular-nums">{formatDate(category.createdAt)}</td>
      <td className="px-4 py-3">
        <div className="flex justify-end gap-2">
          <Button size="sm" variant="ghost" onPress={() => onEdit(category)} className="motion-press">
            编辑
          </Button>
          <ConfirmButton
            size="sm"
            variant="danger"
            label="删除"
            confirmLabel="确认删除"
            isPending={pending}
            onConfirm={onDelete}
          />
        </div>
      </td>
    </tr>
  );
}

function EmptySubcategory() {
  return <p className="p-8 text-center text-sm text-muted">当前角色暂无子分类。</p>;
}

function SummaryItem({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-[var(--glass-border)] bg-[var(--glass-field-bg)] px-3.5 py-2.5">
      <div className="text-[11px] text-muted">{label}</div>
      <div className="mt-1 break-words text-sm font-semibold text-foreground tabular-nums">
        {value}
      </div>
    </div>
  );
}

function creatorName(category: CategoryWithCount | CharacterWithCount) {
  return category.createdByLogin ? `@${category.createdByLogin}` : (category.createdByName ?? "—");
}

function formatDate(date: Date) {
  return new Date(date).toLocaleDateString("zh-CN");
}

function visibilityLabel(value: CharacterWithCount["visibility"]) {
  if (value === "hidden") return "隐藏";
  if (value === "admin_only") return "仅管理员";
  return "正常显示";
}
