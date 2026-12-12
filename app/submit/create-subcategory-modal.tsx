"use client";

import { useState, useTransition } from "react";
import { Shuffle, X } from "lucide-react";
import { Button, Input, Modal } from "@/components/ui/heroui-compat";
import { useFeedback } from "@/components/feedback";
import { categoryIdFor, randomCategorySlug } from "@/lib/category-ids";
import type { Category } from "@/lib/types";
import { createSubcategoryForSubmit } from "./actions";

interface Props {
  characterId: string;
  parentName: string;
  onClose: () => void;
  onCreated: (cat: Category) => void;
}

export function CreateSubcategoryModal({ characterId, parentName, onClose, onCreated }: Props) {
  const feedback = useFeedback();
  const [pending, startTransition] = useTransition();
  const [id, setId] = useState("");
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const previewId = id.trim() ? categoryIdFor(characterId, id.trim()) : "";

  const submit = () => {
    setError(null);
    const fd = new FormData();
    fd.set("characterId", characterId);
    fd.set("categoryId", id);
    fd.set("categoryName", name);
    startTransition(async () => {
      try {
        const result = await createSubcategoryForSubmit(fd);
        feedback.success(`已创建分类：${result.name}`);
        onCreated({
          id: result.id,
          name: result.name,
          slug: result.slug,
          sortOrder: result.sortOrder,
          characterId: result.characterId,
        });
      } catch (e) {
        const message = e instanceof Error ? e.message : "创建失败。";
        setError(message);
        feedback.error(message);
      }
    });
  };

  return (
    <Modal>
      <Modal.Backdrop isOpen onOpenChange={(open) => !open && onClose()}>
        <Modal.Container>
          <Modal.Dialog
            className={`motion-panel modal-surface w-full max-w-md ${error ? "motion-shake" : ""}`}
          >
            <Modal.CloseTrigger
              aria-label="关闭弹窗"
              className="motion-press ui-focus absolute right-4 top-4 flex h-8 w-8 items-center justify-center rounded-lg border border-border-subtle bg-default-50 text-muted hover:text-foreground"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </Modal.CloseTrigger>
            <Modal.Header className="pr-12">
              <Modal.Heading>在「{parentName}」下新建子分类</Modal.Heading>
            </Modal.Header>
            <Modal.Body>
              <div className="flex flex-col gap-4">
                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-medium text-muted">分类短名（slug）</label>
                  <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto]">
                    <Input
                      value={id}
                      onChange={(e) => setId(e.target.value)}
                      placeholder="例如：2026 或 daily"
                      className="field-control modal-field"
                    />
                    <Button
                      type="button"
                      variant="soft"
                      onPress={() => setId(randomCategorySlug())}
                      className="motion-press"
                    >
                      <Shuffle className="h-4 w-4" aria-hidden="true" />
                      随机
                    </Button>
                  </div>
                  <span className="text-xs text-muted">
                    2–32 位字母、数字、下划线或短横线，同一角色下不可重复。
                  </span>
                </div>

                <div className="flex flex-col gap-1">
                  <span className="text-xs font-medium text-muted">生成的分类编号</span>
                  <span className="font-mono text-xs text-foreground/85 tabular-nums">
                    {previewId || `${characterId}_...`}
                  </span>
                </div>

                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-medium text-muted">分类显示名</label>
                  <Input
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="例如：2026 或 日常"
                    className="field-control modal-field"
                  />
                </div>
                {error ? <p className="text-sm text-danger">{error}</p> : null}
              </div>
            </Modal.Body>
            <Modal.Footer>
              <div className="flex w-full flex-col justify-end gap-2 sm:flex-row">
                <Button variant="ghost" onPress={onClose} className="motion-press">
                  取消
                </Button>
                <Button variant="primary" isPending={pending} onPress={submit} className="motion-press">
                  创建
                </Button>
              </div>
            </Modal.Footer>
          </Modal.Dialog>
        </Modal.Container>
      </Modal.Backdrop>
    </Modal>
  );
}
