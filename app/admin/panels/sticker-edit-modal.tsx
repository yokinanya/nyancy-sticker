"use client";

import { X } from "lucide-react";
import { useMemo, useState, useTransition } from "react";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { Button, Modal } from "@/components/ui/heroui-compat";
import { bulkUpdateStickers, updateSticker } from "@/app/admin/actions";
import { useFeedback } from "@/components/feedback";
import type { AdminStickerRow, StickerStatus } from "@/lib/queries/admin-stickers";
import type { Category, Character } from "@/lib/types";
import { StickerEditWorkspace } from "./sticker-edit-workspace";

interface StickerEditModalProps {
  sticker: AdminStickerRow;
  categories: readonly Category[];
  characters: readonly Character[];
  onClose: () => void;
  onSaved: () => void;
}

export interface StickerEditState {
  character: string;
  error: string | null;
  name: string;
  status: StickerStatus;
  subCategory: string;
  tags: readonly string[];
}

export interface StickerEditActions {
  setCharacter: (value: string) => void;
  setName: (value: string) => void;
  setStatus: (value: StickerStatus) => void;
  setSubCategory: (value: string) => void;
  setTags: (value: readonly string[]) => void;
}

export function StickerEditModal({
  sticker,
  categories,
  characters,
  onClose,
  onSaved,
}: StickerEditModalProps) {
  const [pending, startTransition] = useTransition();
  const feedback = useFeedback();
  const initialSelection = useMemo(
    () => getInitialSelection(sticker, categories),
    [categories, sticker],
  );
  const [name, setName] = useState(sticker.name);
  const [character, setCharacter] = useState(initialSelection.character);
  const [subCategory, setSubCategory] = useState(initialSelection.subCategory);
  const [tags, setTags] = useState<readonly string[]>(sticker.tags);
  const [status, setStatus] = useState<StickerStatus>(sticker.status);
  const [error, setError] = useState<string | null>(null);

  const state = { character, error, name, status, subCategory, tags };
  const actions = { setCharacter, setName, setStatus, setSubCategory, setTags };
  const save = () =>
    saveSticker({
      feedback,
      onSaved,
      setError,
      startTransition,
      state,
      stickerId: sticker.id,
    });
  const remove = () =>
    deleteSticker({
      feedback,
      onDeleted: onSaved,
      setError,
      startTransition,
      sticker,
    });

  return (
    <Modal>
      <Modal.Backdrop isOpen onOpenChange={(open) => !open && onClose()}>
        <Modal.Container>
          <Modal.Dialog
            className={`motion-panel modal-surface flex max-h-[calc(100dvh-2rem)] w-full max-w-3xl flex-col overflow-hidden ${error ? "motion-shake" : ""}`}
          >
            <Modal.CloseTrigger
              aria-label="关闭弹窗"
              className="motion-press ui-focus absolute right-4 top-3.5 z-10 flex h-8 w-8 items-center justify-center rounded-lg border border-border-subtle bg-default-50 text-muted hover:text-foreground"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </Modal.CloseTrigger>
            <Modal.Header className="border-b border-[var(--glass-border-muted)] px-5 py-4 sm:px-6">
              <Modal.Heading className="text-base">编辑表情包</Modal.Heading>
            </Modal.Header>
            <Modal.Body className="min-h-0 flex-1 overflow-y-auto px-5 py-4 sm:px-6">
              <StickerEditWorkspace
                actions={actions}
                categories={categories}
                characters={characters}
                state={state}
                sticker={sticker}
              />
            </Modal.Body>
            <Modal.Footer className="sticker-edit-footer px-5 py-3.5 sm:px-6">
              <StickerEditFooter
                isPending={pending}
                sticker={sticker}
                onCancel={onClose}
                onConfirmDelete={remove}
                onSave={save}
              />
            </Modal.Footer>
          </Modal.Dialog>
        </Modal.Container>
      </Modal.Backdrop>
    </Modal>
  );
}

function getInitialSelection(sticker: AdminStickerRow, categories: readonly Category[]) {
  const category = categories.find((item) => item.id === sticker.categoryId);
  return {
    character: category?.characterId ?? "",
    subCategory: category ? sticker.categoryId : "",
  };
}

function saveSticker({
  feedback,
  onSaved,
  setError,
  startTransition,
  state,
  stickerId,
}: {
  feedback: ReturnType<typeof useFeedback>;
  onSaved: () => void;
  setError: (error: string | null) => void;
  startTransition: (callback: () => void) => void;
  state: StickerEditState;
  stickerId: string;
}) {
  setError(null);
  if (!state.subCategory) {
    setError("请选择子分类。");
    return;
  }
  startTransition(async () => {
    try {
      await updateSticker(buildFormData(stickerId, state));
      feedback.success(`已保存：${state.name}`);
      onSaved();
    } catch (error) {
      const message = error instanceof Error ? error.message : "保存失败。";
      setError(message);
      feedback.error(message);
    }
  });
}

function StickerEditFooter({
  isPending,
  onCancel,
  onConfirmDelete,
  onSave,
  sticker,
}: {
  isPending: boolean;
  onCancel: () => void;
  onConfirmDelete: () => void;
  onSave: () => void;
  sticker: AdminStickerRow;
}) {
  return (
    <div className="flex w-full flex-wrap items-center justify-between gap-2">
      <div>
        {sticker.status === "rejected" ? (
          <ConfirmButton
            size="sm"
            variant="danger"
            label="删除表情包"
            confirmLabel="确认永久删除"
            isPending={isPending}
            onConfirm={onConfirmDelete}
          />
        ) : null}
      </div>
      <div className="flex flex-wrap justify-end gap-2">
        <Button variant="ghost" onPress={onCancel} className="motion-press">
          取消
        </Button>
        <Button variant="primary" isPending={isPending} onPress={onSave} className="motion-press">
          保存
        </Button>
      </div>
    </div>
  );
}

function deleteSticker({
  feedback,
  onDeleted,
  setError,
  startTransition,
  sticker,
}: {
  feedback: ReturnType<typeof useFeedback>;
  onDeleted: () => void;
  setError: (error: string | null) => void;
  startTransition: (callback: () => void) => void;
  sticker: AdminStickerRow;
}) {
  setError(null);
  startTransition(async () => {
    try {
      await bulkUpdateStickers(deleteFormData(sticker.id));
      feedback.success(`已删除：${sticker.name}`);
      onDeleted();
    } catch (error) {
      const message = error instanceof Error ? error.message : "删除失败。";
      setError(message);
      feedback.error(message);
    }
  });
}

function deleteFormData(stickerId: string) {
  const formData = new FormData();
  formData.set("operation", "delete");
  formData.append("ids", stickerId);
  return formData;
}

function buildFormData(stickerId: string, state: StickerEditState) {
  const fd = new FormData();
  fd.set("id", stickerId);
  fd.set("editName", state.name);
  fd.set("editCategory", state.subCategory);
  fd.set("editTags", state.tags.join(","));
  fd.set("editStatus", state.status);
  return fd;
}
