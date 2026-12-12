import { ArrowDown, ArrowUp, Plus, Search } from "lucide-react";
import { reorderCharacter } from "@/app/admin/actions";
import { Button, Chip, Input } from "@/components/ui/heroui-compat";
import type { CategoryWithCount, CharacterWithCount } from "@/lib/queries/categories";
import type { SubmitHandler } from "./category-manager-types";

interface RoleListProps {
  roles: readonly CharacterWithCount[];
  categories: readonly CategoryWithCount[];
  canAddRole: boolean;
  pending: boolean;
  query: string;
  selectedId: string | null;
  totalRoles: number;
  onAddRole: () => void;
  onQueryChange: (query: string) => void;
  onSelect: (id: string) => void;
  onSubmit: SubmitHandler;
}

export function RoleList({
  roles,
  categories,
  canAddRole,
  pending,
  query,
  selectedId,
  totalRoles,
  onAddRole,
  onQueryChange,
  onSelect,
  onSubmit,
}: RoleListProps) {
  const canReorder = !query.trim() && roles.length > 1;
  return (
    <aside className="admin-panel overflow-hidden">
      <RoleListHeader canAddRole={canAddRole} totalRoles={totalRoles} onAddRole={onAddRole} />
      <div className="border-b border-[var(--glass-border-muted)] p-3">
        <div className="relative">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted"
            aria-hidden="true"
          />
          <Input
            value={query}
            onChange={(event) => onQueryChange(event.target.value)}
            placeholder="搜索角色 / 分类 / ID"
            className="h-9 min-h-9 !pl-9 text-xs"
          />
        </div>
      </div>
      <RoleListBody
        roles={roles}
        categories={categories}
        canReorder={canReorder}
        pending={pending}
        query={query}
        selectedId={selectedId}
        onSelect={onSelect}
        onSubmit={onSubmit}
      />
    </aside>
  );
}

function RoleListHeader({
  canAddRole,
  totalRoles,
  onAddRole,
}: {
  canAddRole: boolean;
  totalRoles: number;
  onAddRole: () => void;
}) {
  return (
    <div className="flex items-center justify-between gap-3 border-b border-[var(--glass-border-muted)] px-4 py-3.5">
      <div className="flex items-center gap-2">
        <h2 className="admin-section-title">角色</h2>
        <span className="glass-pill px-2 py-0.5 text-xs text-muted tabular-nums">
          {totalRoles}
        </span>
      </div>
      {canAddRole ? (
        <Button size="sm" variant="primary" onPress={onAddRole} className="motion-press">
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          新增
        </Button>
      ) : null}
    </div>
  );
}

function RoleListBody({
  roles,
  categories,
  canReorder,
  pending,
  query,
  selectedId,
  onSelect,
  onSubmit,
}: {
  roles: readonly CharacterWithCount[];
  categories: readonly CategoryWithCount[];
  canReorder: boolean;
  pending: boolean;
  query: string;
  selectedId: string | null;
  onSelect: (id: string) => void;
  onSubmit: SubmitHandler;
}) {
  if (roles.length === 0) return <RoleEmptyState query={query} />;
  const move = (characterId: string, direction: "up" | "down") => {
    const fd = new FormData();
    fd.set("characterId", characterId);
    fd.set("direction", direction);
    onSubmit(reorderCharacter, fd, "已调整角色排序");
  };
  return (
    <div className="scrollbar-thin grid max-h-[34rem] gap-1.5 overflow-auto p-2.5">
      {roles.map((role, index) => (
        <RoleButton
          key={role.id}
          role={role}
          childCount={countChildren(categories, role.id)}
          totalCount={sumCounts(categories, role.id)}
          selected={role.id === selectedId}
          canMoveUp={canReorder && index > 0}
          canMoveDown={canReorder && index < roles.length - 1}
          pending={pending}
          onMoveUp={() => move(role.id, "up")}
          onMoveDown={() => move(role.id, "down")}
          onSelect={onSelect}
        />
      ))}
    </div>
  );
}

function RoleButton({
  role,
  childCount,
  totalCount,
  selected,
  canMoveUp,
  canMoveDown,
  pending,
  onMoveUp,
  onMoveDown,
  onSelect,
}: {
  role: CharacterWithCount;
  childCount: number;
  totalCount: number;
  selected: boolean;
  canMoveUp: boolean;
  canMoveDown: boolean;
  pending: boolean;
  onMoveUp: () => void;
  onMoveDown: () => void;
  onSelect: (id: string) => void;
}) {
  return (
    <div
      className={`flex items-center gap-1 rounded-xl border p-1.5 transition ${
        selected
          ? "motion-selection border-primary/40 bg-primary/12 text-primary shadow-[inset_0_1px_0_var(--glass-highlight)]"
          : "border-transparent hover:border-[var(--glass-border)] hover:bg-foreground/[0.04]"
      }`}
    >
      <button
        type="button"
        onClick={() => onSelect(role.id)}
        className="ui-focus min-w-0 flex-1 rounded-lg px-2 py-1.5 text-left"
      >
        <div className="flex items-center justify-between gap-2">
          <span className="truncate text-sm font-semibold">{role.name}</span>
          <Chip size="sm" variant={selected ? "primary" : "soft"}>
            <Chip.Label>{childCount}</Chip.Label>
          </Chip>
        </div>
        <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-muted tabular-nums">
          <span className="font-mono">{role.id}</span>
          <span>·</span>
          <span>{visibilityLabel(role.visibility)}</span>
          <span>·</span>
          <span>{totalCount} 张</span>
        </div>
      </button>
      {canMoveUp || canMoveDown ? (
        <div className="flex flex-col gap-0.5 pr-0.5">
          <button
            type="button"
            disabled={!canMoveUp || pending}
            onClick={onMoveUp}
            aria-label={`上移 ${role.name}`}
            className="ui-focus flex h-6 w-6 items-center justify-center rounded-md text-muted transition hover:bg-foreground/10 hover:text-foreground disabled:pointer-events-none disabled:opacity-25"
          >
            <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            disabled={!canMoveDown || pending}
            onClick={onMoveDown}
            aria-label={`下移 ${role.name}`}
            className="ui-focus flex h-6 w-6 items-center justify-center rounded-md text-muted transition hover:bg-foreground/10 hover:text-foreground disabled:pointer-events-none disabled:opacity-25"
          >
            <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      ) : null}
    </div>
  );
}

function RoleEmptyState({ query }: { query: string }) {
  const text = query.trim() ? "没有匹配的角色或分类。" : "还没有任何角色。";
  return <p className="p-6 text-center text-sm text-muted">{text}</p>;
}

function countChildren(categories: readonly CategoryWithCount[], characterId: string) {
  return categories.filter((c) => c.characterId === characterId).length;
}

function sumCounts(categories: readonly CategoryWithCount[], characterId: string) {
  return categories
    .filter((c) => c.characterId === characterId)
    .reduce((sum, c) => sum + c.count, 0);
}

function visibilityLabel(value: CharacterWithCount["visibility"]) {
  if (value === "hidden") return "隐藏";
  if (value === "admin_only") return "仅管理员";
  return "正常";
}
