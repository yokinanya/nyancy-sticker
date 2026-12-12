"use client";

import Image from "next/image";
import { Check, Search, X } from "lucide-react";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { Button, Chip, Modal } from "@/components/ui/heroui-compat";
import { useFeedback } from "@/components/feedback";
import { markVariantStickers, rejectDuplicateStickers } from "./actions";

interface DuplicateSticker {
  id: string;
  name: string;
  src: string;
  previewSrc: string;
  width: number;
  height: number;
  categoryId: string;
  tags: string[];
  status: "approved" | "pending";
  submitterLogin: string | null;
  submittedAt: Date;
  nearestDistance: number;
}

interface DuplicateGroup {
  id: string;
  minDistance: number;
  stickers: readonly DuplicateSticker[];
}

export function DuplicateReviewList({ groups }: { groups: readonly DuplicateGroup[] }) {
  const [keepByGroup, setKeepByGroup] = useState(() => initialKeepMap(groups));
  const [previewing, setPreviewing] = useState<DuplicateSticker | null>(null);
  return (
    <>
      <div className="flex flex-col gap-4">
        {groups.map((group) => (
          <DuplicateGroupCard
            key={group.id}
            group={group}
            keepIds={keepByGroup[group.id] ?? initialKeepIds(group)}
            onKeep={(id) =>
              setKeepByGroup((current) => ({
                ...current,
                [group.id]: toggleKeepId(current[group.id] ?? initialKeepIds(group), id),
              }))
            }
            onPreview={setPreviewing}
          />
        ))}
      </div>
      <DuplicatePreviewModal sticker={previewing} onClose={() => setPreviewing(null)} />
    </>
  );
}

function DuplicateGroupCard({ group, keepIds, onKeep, onPreview }: DuplicateGroupCardProps) {
  const router = useRouter();
  const feedback = useFeedback();
  const [pending, startTransition] = useTransition();
  const keepSet = new Set(keepIds);
  const rejectIds = group.stickers.map((sticker) => sticker.id).filter((id) => !keepSet.has(id));
  const stickerIds = group.stickers.map((sticker) => sticker.id);
  const reject = () => {
    startTransition(() => {
      void rejectDuplicateStickers({ keepIds, rejectIds })
        .then(() => {
          feedback.success("已标记重复项。");
          router.refresh();
        })
        .catch((error: unknown) => feedback.error(errorMessage(error)));
    });
  };
  const markVariants = () => {
    startTransition(() => {
      void markVariantStickers({ stickerIds })
        .then(() => {
          feedback.success("已整组保留。");
          router.refresh();
        })
        .catch((error: unknown) => feedback.error(errorMessage(error)));
    });
  };

  return (
    <article className="admin-panel p-5">
      <DuplicateGroupHeader
        group={group}
        pending={pending}
        rejectCount={rejectIds.length}
        onMarkVariants={markVariants}
        onReject={reject}
      />
      <div className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {group.stickers.map((sticker) => (
          <DuplicateStickerCard
            key={sticker.id}
            sticker={sticker}
            isKeep={keepSet.has(sticker.id)}
            onKeep={() => onKeep(sticker.id)}
            onPreview={() => onPreview(sticker)}
          />
        ))}
      </div>
    </article>
  );
}

function DuplicateGroupHeader({
  group,
  pending,
  rejectCount,
  onMarkVariants,
  onReject,
}: DuplicateGroupHeaderProps) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex flex-wrap items-center gap-2">
        <p className="admin-section-title">疑似重复组</p>
        <span className="glass-pill px-2.5 py-0.5 text-xs text-muted tabular-nums">
          {group.stickers.length} 张 · 最小距离 {formatDistance(group.minDistance)}
        </span>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant="soft" isPending={pending} onPress={onMarkVariants}>
          整组保留
        </Button>
        <ConfirmButton
          size="sm"
          variant="danger"
          label={`拒绝其余 ${rejectCount} 张`}
          confirmLabel={`确认拒绝 ${rejectCount} 张`}
          isPending={pending}
          isDisabled={rejectCount === 0}
          onConfirm={onReject}
        />
      </div>
    </div>
  );
}

function DuplicateStickerCard({ sticker, isKeep, onKeep, onPreview }: DuplicateStickerCardProps) {
  const border = isKeep
    ? "border-primary/50 bg-primary/8 shadow-[0_6px_18px_rgb(var(--primary)/0.12)]"
    : "border-[var(--glass-border)] bg-[var(--glass-field-bg)]";
  return (
    <div className={`grid min-w-0 grid-cols-[5.25rem_minmax(0,1fr)] gap-3 rounded-2xl border p-3 transition ${border}`}>
      <div className="sticker-stage relative h-[5.25rem] w-[5.25rem] overflow-hidden rounded-xl border border-[var(--glass-border-muted)]">
        <Image
          src={sticker.previewSrc}
          alt={sticker.name}
          width={84}
          height={84}
          className="h-full w-full object-contain p-1.5"
          unoptimized
        />
        <Button
          size="sm"
          variant="soft"
          isIconOnly
          aria-label="查看大图"
          title="查看大图"
          onPress={onPreview}
          className="absolute bottom-1 right-1 h-7 w-7 rounded-lg"
        >
          <Search className="h-3.5 w-3.5" aria-hidden="true" />
        </Button>
      </div>
      <div className="min-w-0">
        <p className="truncate text-sm font-semibold text-foreground">{sticker.name}</p>
        <p className="mt-0.5 truncate font-mono text-[11px] text-muted">{sticker.id}</p>
        <p className="truncate text-xs text-muted">{sticker.categoryId}</p>
        <p className="truncate text-xs text-muted">
          投稿者：{sticker.submitterLogin ? `@${sticker.submitterLogin}` : "无记录"}
        </p>
        <div className="mt-2 flex flex-wrap gap-1">
          <Chip size="sm" variant={sticker.status === "approved" ? "primary" : "secondary"}>
            <Chip.Label>{sticker.status === "approved" ? "已发布" : "待审核"}</Chip.Label>
          </Chip>
          <Chip size="sm" variant="soft">
            <Chip.Label>距离 {formatDistance(sticker.nearestDistance)}</Chip.Label>
          </Chip>
        </div>
        <Button
          size="sm"
          variant={isKeep ? "primary" : "soft"}
          onPress={onKeep}
          className="motion-press mt-2.5"
        >
          {isKeep ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : null}
          {isKeep ? "已选保留" : "设为保留"}
        </Button>
      </div>
    </div>
  );
}

function DuplicatePreviewModal({
  sticker,
  onClose,
}: {
  sticker: DuplicateSticker | null;
  onClose: () => void;
}) {
  if (!sticker) return null;
  return (
    <Modal>
      <Modal.Backdrop isOpen={Boolean(sticker)} onOpenChange={(open) => { if (!open) onClose(); }}>
        <Modal.Container>
          <Modal.Dialog className="motion-panel modal-surface w-full max-w-2xl">
            <Modal.CloseTrigger
              aria-label="关闭预览"
              className="motion-press ui-focus absolute right-4 top-4 z-10 flex h-8 w-8 items-center justify-center rounded-lg border border-border-subtle bg-default-50 text-muted hover:text-foreground"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </Modal.CloseTrigger>
            <Modal.Header className="pr-12">
              <Modal.Heading>{sticker.name}</Modal.Heading>
              <Modal.Description className="font-mono text-xs">{sticker.id}</Modal.Description>
            </Modal.Header>
            <Modal.Body>
              <div className="sticker-stage relative mx-auto aspect-square w-full max-w-lg overflow-hidden rounded-lg border border-border-subtle">
                <Image
                  src={sticker.src}
                  alt={sticker.name}
                  fill
                  sizes="min(100vw, 512px)"
                  className="object-contain p-4"
                  unoptimized
                  priority
                />
              </div>
            </Modal.Body>
          </Modal.Dialog>
        </Modal.Container>
      </Modal.Backdrop>
    </Modal>
  );
}

function initialKeepMap(groups: readonly DuplicateGroup[]): Record<string, string[]> {
  return Object.fromEntries(groups.map((group) => [group.id, initialKeepIds(group)]));
}

function initialKeepIds(group: DuplicateGroup): string[] {
  return group.stickers[0] ? [group.stickers[0].id] : [];
}

function toggleKeepId(keepIds: readonly string[], id: string): string[] {
  if (!keepIds.includes(id)) return [...keepIds, id];
  if (keepIds.length === 1) return [...keepIds];
  return keepIds.filter((keepId) => keepId !== id);
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "处理重复项失败。";
}

function formatDistance(distance: number): string {
  return distance.toFixed(1);
}

interface DuplicateGroupCardProps {
  group: DuplicateGroup;
  keepIds: readonly string[];
  onKeep: (id: string) => void;
  onPreview: (sticker: DuplicateSticker) => void;
}

interface DuplicateGroupHeaderProps {
  group: DuplicateGroup;
  pending: boolean;
  rejectCount: number;
  onMarkVariants: () => void;
  onReject: () => void;
}

interface DuplicateStickerCardProps {
  sticker: DuplicateSticker;
  isKeep: boolean;
  onKeep: () => void;
  onPreview: () => void;
}
