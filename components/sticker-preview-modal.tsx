"use client";

import Image from "next/image";
import { Check, ChevronLeft, ChevronRight, Copy, Download, Link2, X } from "lucide-react";
import { Button, Modal } from "@/components/ui/heroui-compat";
import { useEffect, useState } from "react";
import { copyImage, copyText, downloadFile } from "@/lib/clipboard";
import { useFeedback } from "@/components/feedback";
import { useFilterStore } from "@/lib/store";
import type { Sticker } from "@/lib/types";

type BusyAction = "image" | "link" | "download";
type DoneAction = "image" | "link" | null;
type DoneState = { readonly stickerId: string; readonly action: "image" | "link" } | null;

const DONE_RESET_MS = 3000;

interface Props {
  sticker: Sticker | null;
  categoryLabel?: string;
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  currentIndex?: number;
  totalCount?: number;
  onPrev?: () => void;
  onNext?: () => void;
  onSelectTag?: (tag: string) => void;
}

const COPY_IMAGE_ERROR_MESSAGES = {
  unsupported: "当前浏览器不支持复制图片，请改用「复制链接」或「下载原图」",
  "fetch-failed": "图片下载失败，请检查网络",
  denied: "复制被拒绝，请确认浏览器权限",
  "decode-failed": "图片解码失败（GIF 仅会复制首帧，建议直接下载）",
} as const;

export function StickerPreviewModal({
  sticker,
  categoryLabel,
  isOpen,
  onOpenChange,
  currentIndex,
  totalCount,
  onPrev,
  onNext,
  onSelectTag,
}: Props) {
  const actions = useStickerActions(sticker);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "ArrowLeft" && onPrev) {
        event.preventDefault();
        onPrev();
      } else if (event.key === "ArrowRight" && onNext) {
        event.preventDefault();
        onNext();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, onPrev, onNext]);

  if (!sticker) return null;

  const isGif = sticker.ext === "gif";
  const hasNavigation = Boolean(onPrev && onNext && totalCount && totalCount > 1);

  return (
    <Modal>
      <Modal.Backdrop isOpen={isOpen} onOpenChange={onOpenChange}>
        <Modal.Container>
          <Modal.Dialog
            onOpenAutoFocus={(event) => event.preventDefault()}
            className="motion-panel modal-surface sticker-modal-surface w-full max-w-2xl overflow-hidden"
          >
            <Modal.CloseTrigger
              aria-label="关闭预览"
              className="motion-press ui-focus absolute right-4 top-4 z-20 flex h-8 w-8 items-center justify-center rounded-lg border border-border-subtle bg-default-50 text-muted hover:border-default-300 hover:text-foreground"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </Modal.CloseTrigger>

            <div className="grid sm:grid-cols-[minmax(0,1.12fr)_minmax(0,0.88fr)]">
              <div className="relative flex items-center justify-center border-b border-[var(--glass-border-muted)] p-5 sm:border-b-0 sm:border-r sm:p-6">
                <StickerImage
                  sticker={sticker}
                  isGif={isGif}
                  onPrev={hasNavigation ? onPrev : undefined}
                  onNext={hasNavigation ? onNext : undefined}
                />
              </div>

              <div className="flex flex-col justify-between gap-5 p-5 sm:p-6">
                <div className="flex flex-col gap-4 pr-8 sm:pr-6">
                  <div>
                    <Modal.Heading className="break-words text-lg font-semibold leading-snug text-foreground">
                      {sticker.name}
                    </Modal.Heading>
                    {hasNavigation && typeof currentIndex === "number" && totalCount ? (
                      <p className="mt-1 text-xs font-medium text-muted tabular-nums">
                        {currentIndex + 1} / {totalCount}
                      </p>
                    ) : null}
                    <Modal.Description className="sr-only">
                      预览表情包图片，并提供分类、ID、尺寸、标签、复制和下载操作。
                    </Modal.Description>
                  </div>
                  <StickerMetadata
                    sticker={sticker}
                    categoryLabel={categoryLabel}
                    onSelectTag={onSelectTag}
                  />
                </div>

                <StickerActions actions={actions} isGif={isGif} />
              </div>
            </div>
          </Modal.Dialog>
        </Modal.Container>
      </Modal.Backdrop>
    </Modal>
  );
}

function NavArrowButton({
  direction,
  onClick,
}: {
  readonly direction: "prev" | "next";
  readonly onClick: () => void;
}) {
  const isPrev = direction === "prev";
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={isPrev ? "上一张" : "下一张"}
      className={`motion-press ui-focus absolute top-1/2 z-20 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg border border-border-subtle bg-surface text-foreground shadow-xs hover:border-primary hover:text-primary ${
        isPrev ? "left-2.5" : "right-2.5"
      }`}
    >
      {isPrev ? (
        <ChevronLeft className="h-4 w-4" aria-hidden="true" />
      ) : (
        <ChevronRight className="h-4 w-4" aria-hidden="true" />
      )}
    </button>
  );
}

function useStickerActions(sticker: Sticker | null) {
  const [busy, setBusy] = useState<BusyAction | null>(null);
  const [doneState, setDoneState] = useState<DoneState>(null);
  const feedback = useFeedback();
  const pushRecent = useFilterStore((s) => s.pushRecent);
  const done: DoneAction =
    doneState && sticker && doneState.stickerId === sticker.id ? doneState.action : null;

  useEffect(() => {
    if (!doneState) return;
    const timer = window.setTimeout(() => setDoneState(null), DONE_RESET_MS);
    return () => window.clearTimeout(timer);
  }, [doneState]);

  const requireSticker = () => {
    if (!sticker) throw new Error("Sticker actions require an active sticker.");
    return sticker;
  };

  const onCopyImage = async () => {
    if (busy) return;
    const target = requireSticker();
    setBusy("image");
    const result = await copyImage(target.src);
    setBusy(null);
    if (!result.ok) {
      feedback.error(COPY_IMAGE_ERROR_MESSAGES[result.reason]);
      return;
    }
    pushRecent(target.id);
    setDoneState({ stickerId: target.id, action: "image" });
    feedback.success("图片已复制，去粘贴吧");
  };

  const onCopyLink = async () => {
    if (busy) return;
    const target = requireSticker();
    setBusy("link");
    const ok = await copyText(target.src);
    setBusy(null);
    pushRecent(target.id);
    if (ok) {
      setDoneState({ stickerId: target.id, action: "link" });
      feedback.success("链接已复制");
    } else {
      feedback.error("复制失败，请手动复制");
    }
  };

  const onDownload = async () => {
    if (busy) return;
    const target = requireSticker();
    setBusy("download");
    try {
      await downloadFile(target.src, filenameForSticker(target));
      pushRecent(target.id);
      feedback.success("已开始下载");
    } catch {
      feedback.error("下载失败，已尝试新标签页打开");
    } finally {
      setBusy(null);
    }
  };

  return { busy, done, onCopyImage, onCopyLink, onDownload };
}

function StickerImage({
  sticker,
  isGif,
  onPrev,
  onNext,
}: {
  sticker: Sticker;
  isGif: boolean;
  onPrev?: () => void;
  onNext?: () => void;
}) {
  return (
    <div className="sticker-stage relative aspect-square w-full max-w-[300px] overflow-hidden rounded-lg border border-border-subtle">
      {isGif ? (
        <span className="absolute left-2.5 top-2.5 z-10 rounded bg-black/65 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-white">
          GIF
        </span>
      ) : null}
      {onPrev ? <NavArrowButton direction="prev" onClick={onPrev} /> : null}
      {onNext ? <NavArrowButton direction="next" onClick={onNext} /> : null}
      <Image
        src={sticker.src}
        alt={sticker.name}
        fill
        sizes="320px"
        className="object-contain p-5"
        unoptimized={isGif}
        priority
      />
    </div>
  );
}

function StickerMetadata({
  sticker,
  categoryLabel,
  onSelectTag,
}: {
  sticker: Sticker;
  categoryLabel?: string;
  onSelectTag?: (tag: string) => void;
}) {
  return (
    <div className="flex flex-col gap-3">
      <dl className="grid grid-cols-2 gap-x-3 gap-y-2.5 text-xs">
        <div>
          <dt className="text-muted">分类</dt>
          <dd className="mt-0.5 truncate font-medium text-foreground">
            {categoryLabel || sticker.category}
          </dd>
        </div>
        <div>
          <dt className="text-muted">尺寸</dt>
          <dd className="mt-0.5 font-mono font-medium text-foreground tabular-nums">
            {formatDimensions(sticker.width, sticker.height)}
          </dd>
        </div>
        <div className="col-span-2">
          <dt className="text-muted">编号</dt>
          <dd className="mt-0.5 truncate font-mono text-foreground/85 tabular-nums">{sticker.id}</dd>
        </div>
      </dl>

      {sticker.tags.length > 0 ? (
        <div className="flex flex-wrap gap-1.5">
          {sticker.tags.map((tag) =>
            onSelectTag ? (
              <button
                key={tag}
                type="button"
                onClick={() => onSelectTag(tag)}
                className="motion-press ui-focus rounded-md border border-border-subtle bg-default-50 px-2 py-0.5 text-xs text-muted transition hover:border-primary hover:text-primary"
              >
                #{tag}
              </button>
            ) : (
              <span
                key={tag}
                className="rounded-md border border-border-subtle bg-default-50 px-2 py-0.5 text-xs text-muted"
              >
                #{tag}
              </span>
            ),
          )}
        </div>
      ) : null}
    </div>
  );
}

function StickerActions({
  actions,
  isGif,
}: {
  actions: ReturnType<typeof useStickerActions>;
  isGif: boolean;
}) {
  const { busy, done, onCopyImage, onCopyLink, onDownload } = actions;
  return (
    <div className="flex flex-col gap-2">
      {!isGif ? (
        <Button
          variant="primary"
          size="md"
          isDisabled={busy !== null && busy !== "image"}
          isPending={busy === "image"}
          onPress={onCopyImage}
          className="motion-press w-full"
        >
          {done === "image" ? (
            <>
              <Check className="h-4 w-4" aria-hidden="true" />
              已复制图片
            </>
          ) : (
            <>
              <Copy className="h-4 w-4" aria-hidden="true" />
              复制图片
            </>
          )}
        </Button>
      ) : null}
      <div className="grid grid-cols-2 gap-2">
        <Button
          variant={isGif ? "primary" : "soft"}
          size="md"
          isDisabled={busy !== null && busy !== "link"}
          isPending={busy === "link"}
          onPress={onCopyLink}
          className="motion-press w-full"
        >
          {done === "link" ? (
            <>
              <Check className="h-4 w-4" aria-hidden="true" />
              已复制
            </>
          ) : (
            <>
              <Link2 className="h-4 w-4" aria-hidden="true" />
              复制链接
            </>
          )}
        </Button>
        <Button
          variant="soft"
          size="md"
          isDisabled={busy !== null && busy !== "download"}
          isPending={busy === "download"}
          onPress={onDownload}
          className="motion-press w-full"
        >
          <Download className="h-4 w-4" aria-hidden="true" />
          下载原图
        </Button>
      </div>
    </div>
  );
}

function filenameForSticker(sticker: Sticker) {
  return `${sticker.name || sticker.id}.${sticker.ext}`;
}

function formatDimensions(width: number, height: number) {
  return `${width} × ${height}`;
}
