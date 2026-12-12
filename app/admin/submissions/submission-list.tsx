"use client";

import Image from "next/image";
import { Check, CheckCheck, AlertTriangle } from "lucide-react";
import { useEffect, useMemo, useRef, useState, useTransition, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { Button, Chip, Input } from "@/components/ui/heroui-compat";
import { useFeedback } from "@/components/feedback";
import type {
  Category,
  CharacterRef,
  SimilarCandidate,
  SubmissionReviewItem,
} from "@/lib/types";
import { CategorySelect } from "@/app/admin/category-select";
import {
  approveSubmission,
  approveSubmissionsBatch,
  rejectSubmission,
} from "./actions";

interface Props {
  submissions: readonly SubmissionReviewItem[];
  categories: readonly Category[];
  characters: readonly CharacterRef[];
}

export function SubmissionList({ submissions, categories, characters }: Props) {
  const router = useRouter();
  const feedback = useFeedback();
  const [batchPending, startBatch] = useTransition();
  const [activeIndex, setActiveIndex] = useState(0);
  const cardRefs = useRef<(HTMLElement | null)[]>([]);

  const categoryIdSet = useMemo(() => new Set(categories.map((c) => c.id)), [categories]);
  const safeBatchEntries = useMemo(
    () =>
      submissions
        .filter(
          (item) =>
            item.similarCandidates.length === 0 &&
            categoryIdSet.has(item.categoryId) &&
            item.name.trim().length > 0,
        )
        .map((item) => ({
          id: item.id,
          category: item.categoryId,
          name: item.name,
          tags: item.tags.join(", "),
        })),
    [categoryIdSet, submissions],
  );

  useEffect(() => {
    if (submissions.length === 0) return;
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target;
      if (
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        target instanceof HTMLSelectElement ||
        (target instanceof HTMLElement && target.isContentEditable)
      ) {
        return;
      }
      if (event.key === "j" || event.key === "ArrowDown") {
        event.preventDefault();
        setActiveIndex((current) => {
          const next = Math.min(submissions.length - 1, current + 1);
          cardRefs.current[next]?.scrollIntoView({ behavior: "smooth", block: "nearest" });
          return next;
        });
      } else if (event.key === "k" || event.key === "ArrowUp") {
        event.preventDefault();
        setActiveIndex((current) => {
          const next = Math.max(0, current - 1);
          cardRefs.current[next]?.scrollIntoView({ behavior: "smooth", block: "nearest" });
          return next;
        });
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [submissions.length]);

  const handleBatchApprove = () => {
    if (safeBatchEntries.length === 0) return;
    startBatch(async () => {
      try {
        const approved = await approveSubmissionsBatch(safeBatchEntries);
        feedback.success(`已批量批准 ${approved} 条投稿`);
        router.refresh();
      } catch (error) {
        feedback.error(error instanceof Error ? error.message : "批量批准失败。");
      }
    });
  };

  if (submissions.length === 0) {
    return (
      <div className="admin-panel p-10 text-center text-sm text-muted">
        暂无待审核投稿。
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-4">
      <div className="admin-toolbar flex flex-wrap items-center justify-between gap-3 px-4 py-3">
        <span className="text-xs font-medium text-muted tabular-nums sm:text-sm">
          共 {submissions.length} 条待审核
          {safeBatchEntries.length < submissions.length
            ? ` · 其中 ${submissions.length - safeBatchEntries.length} 条含疑似相似或待补全分类`
            : ""}
        </span>
        {safeBatchEntries.length > 0 ? (
          <ConfirmButton
            size="sm"
            variant="primary"
            label={
              <>
                <CheckCheck className="h-3.5 w-3.5" aria-hidden="true" />
                批量批准 {safeBatchEntries.length} 条
              </>
            }
            confirmLabel={`确认批准 ${safeBatchEntries.length} 条`}
            isPending={batchPending}
            onConfirm={handleBatchApprove}
          />
        ) : null}
      </div>
      {submissions.map((submission, index) => (
        <SubmissionCard
          key={submission.id}
          cardRef={(el) => {
            cardRefs.current[index] = el;
          }}
          isFocused={index === activeIndex}
          onFocusCard={() => setActiveIndex(index)}
          submission={submission}
          categories={categories}
          characters={characters}
        />
      ))}
    </div>
  );
}

function SubmissionCard({
  cardRef,
  isFocused,
  onFocusCard,
  submission,
  categories,
  characters,
}: {
  cardRef: (el: HTMLElement | null) => void;
  isFocused: boolean;
  onFocusCard: () => void;
  submission: SubmissionReviewItem;
  categories: readonly Category[];
  characters: readonly CharacterRef[];
}) {
  const router = useRouter();
  const feedback = useFeedback();
  const [pending, startTransition] = useTransition();
  const initial = initialSelection(submission.categoryId, categories);
  const [character, setCharacter] = useState(initial.character);
  const [subCategory, setSubCategory] = useState(initial.subCategory);
  const [name, setName] = useState(submission.name);
  const [tags, setTags] = useState(submission.tags.join(", "));
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);

  const approve = () =>
    runApproval({ name, subCategory, tags, submission, setError, startTransition, feedback, router });
  const reject = () =>
    runRejection({ reason, submission, setError, startTransition, feedback, router });

  return (
    <article
      ref={cardRef}
      onClick={onFocusCard}
      className={`motion-list-item admin-panel overflow-hidden p-5 transition-colors duration-150 ${
        isFocused ? "border-primary/45 ring-2 ring-primary/15" : ""
      } ${error ? "motion-shake" : ""}`}
    >
      <div className="grid gap-5 md:grid-cols-[14rem_minmax(0,1fr)]">
        <SubmissionPreview submission={submission} />
        <div className="flex min-w-0 flex-col gap-3">
          <SubmissionFields
            categories={categories}
            characters={characters}
            character={character}
            name={name}
            reason={reason}
            setCharacter={setCharacter}
            setName={setName}
            setReason={setReason}
            setSubCategory={setSubCategory}
            setTags={setTags}
            subCategory={subCategory}
            tags={tags}
          />
          <SimilarCandidates candidates={submission.similarCandidates} />
          <SubmissionActions pending={pending} onApprove={approve} onReject={reject} />
          {error ? <p className="text-sm text-danger">{error}</p> : null}
        </div>
      </div>
    </article>
  );
}

function SubmissionPreview({ submission }: { submission: SubmissionReviewItem }) {
  return (
    <div className="flex flex-col gap-3">
      <div className="sticker-stage flex aspect-square w-full items-center justify-center overflow-hidden rounded-lg border border-border-subtle p-3">
        <Image
          src={submission.previewSrc}
          alt={submission.name}
          width={submission.width}
          height={submission.height}
          className="max-h-full w-full object-contain"
          unoptimized
        />
      </div>
      <dl className="grid gap-1 text-xs text-muted tabular-nums">
        <div>
          尺寸：<span className="font-mono text-foreground">{submission.width}×{submission.height}</span>
        </div>
        <div className="truncate">
          {submission.externalAppName ? "投稿来源：" : "投稿者："}
          <span className="text-foreground">
            {submission.externalAppName ?? (submission.submitterLogin
              ? `@${submission.submitterLogin}`
              : (submission.submitterName ?? "未知"))}
          </span>
        </div>
        <div>
          时间：{new Date(submission.submittedAt).toLocaleString("zh-CN")}
        </div>
      </dl>
    </div>
  );
}

function SubmissionFields(props: SubmissionFieldsProps) {
  const subCategories = props.categories.filter((item) => item.characterId === props.character);
  return (
    <>
      <Field label="名称">
        <Input value={props.name} onChange={(event) => props.setName(event.target.value)} />
      </Field>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="角色">
          <CategorySelect
            categories={props.characters}
            value={props.character}
            onChange={(value) => {
              props.setCharacter(value);
              props.setSubCategory("");
            }}
          />
        </Field>
        <Field label="子分类">
          <CategorySelect
            categories={subCategories}
            value={props.subCategory}
            onChange={props.setSubCategory}
          />
        </Field>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="标签（逗号分隔）">
          <Input value={props.tags} onChange={(event) => props.setTags(event.target.value)} />
        </Field>
        <Field label="拒绝理由（可选）">
          <Input value={props.reason} onChange={(event) => props.setReason(event.target.value)} />
        </Field>
      </div>
    </>
  );
}

function SimilarCandidates({ candidates }: { candidates: readonly SimilarCandidate[] }) {
  if (candidates.length === 0) return null;
  return (
    <section className="rounded-xl border border-warning/35 bg-warning/8 p-3.5">
      <div className="flex items-center gap-1.5 text-xs font-semibold text-warning">
        <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
        <span>发现疑似相似表情包</span>
      </div>
      <div className="mt-2.5 grid gap-2 sm:grid-cols-2">
        {candidates.map((candidate) => (
          <SimilarCandidateCard key={candidate.id} candidate={candidate} />
        ))}
      </div>
    </section>
  );
}

function SimilarCandidateCard({ candidate }: { candidate: SimilarCandidate }) {
  return (
    <div className="grid min-w-0 grid-cols-[3.5rem_minmax(0,1fr)] gap-2.5 rounded-xl border border-[var(--glass-border)] bg-[var(--glass-field-bg)] p-2">
      <div className="sticker-stage flex h-14 w-14 items-center justify-center overflow-hidden rounded-lg p-1">
        <Image
          src={candidate.previewSrc}
          alt={candidate.name}
          width={56}
          height={56}
          className="h-full w-full object-contain"
          unoptimized
        />
      </div>
      <div className="min-w-0">
        <p className="truncate text-sm font-medium text-foreground">{candidate.name}</p>
        <p className="truncate font-mono text-[11px] text-muted">{candidate.id}</p>
        <div className="mt-1 flex flex-wrap gap-1">
          <Chip size="sm" variant="soft">
            <Chip.Label>距离 {formatDistance(candidate.distance)}</Chip.Label>
          </Chip>
          <Chip size="sm" variant={candidate.status === "approved" ? "primary" : "secondary"}>
            <Chip.Label>{candidate.status === "approved" ? "已发布" : "待审核"}</Chip.Label>
          </Chip>
        </div>
      </div>
    </div>
  );
}

function SubmissionActions({ pending, onApprove, onReject }: SubmissionActionsProps) {
  return (
    <div className="mt-1 flex flex-wrap items-center gap-2.5 border-t border-[var(--glass-border-muted)] pt-3.5">
      <Button
        size="sm"
        variant="primary"
        isPending={pending}
        onPress={onApprove}
        className="motion-press"
      >
        <Check className="h-3.5 w-3.5" aria-hidden="true" />
        批准通过
      </Button>
      <ConfirmButton
        label="拒绝"
        confirmLabel="确认拒绝"
        variant="danger"
        size="sm"
        isPending={pending}
        onConfirm={onReject}
      />
    </div>
  );
}

function Field({ children, label }: { children: ReactNode; label: string }) {
  return (
    <div className="flex flex-col gap-1.5">
      <label className="text-xs font-medium text-muted">{label}</label>
      {children}
    </div>
  );
}

function runApproval(
  options: SubmissionMutationOptions & { name: string; subCategory: string; tags: string },
) {
  options.setError(null);
  if (!options.subCategory) {
    options.setError("请选择子分类。");
    return;
  }
  options.startTransition(() => {
    void runSubmissionAction(options, approveSubmission, approvalFormData(options));
  });
}

function runRejection(options: SubmissionMutationOptions & { reason: string }) {
  options.setError(null);
  options.startTransition(() => {
    void runSubmissionAction(options, rejectSubmission, rejectionFormData(options));
  });
}

async function runSubmissionAction(
  options: SubmissionMutationOptions,
  action: (formData: FormData) => Promise<void>,
  formData: FormData,
) {
  try {
    await action(formData);
    options.feedback.success(`已处理：${options.submission.name}`);
    options.router.refresh();
  } catch (error) {
    const message = error instanceof Error ? error.message : "操作失败。";
    options.setError(message);
    options.feedback.error(message);
  }
}

function approvalFormData(options: {
  submission: SubmissionReviewItem;
  subCategory: string;
  name: string;
  tags: string;
}) {
  const formData = new FormData();
  formData.set("id", options.submission.id);
  formData.set("category", options.subCategory);
  formData.set("name", options.name);
  formData.set("tags", options.tags);
  return formData;
}

function rejectionFormData(options: {
  submission: SubmissionReviewItem;
  reason: string;
}) {
  const formData = new FormData();
  formData.set("id", options.submission.id);
  formData.set("reason", options.reason);
  return formData;
}

function initialSelection(categoryId: string, categories: readonly Category[]) {
  const category = categories.find((item) => item.id === categoryId);
  return {
    character: category?.characterId ?? "",
    subCategory: category ? categoryId : "",
  };
}

function formatDistance(distance: number): string {
  return distance.toFixed(1);
}

interface SubmissionFieldsProps {
  categories: readonly Category[];
  characters: readonly CharacterRef[];
  character: string;
  name: string;
  reason: string;
  setCharacter: (value: string) => void;
  setName: (value: string) => void;
  setReason: (value: string) => void;
  setSubCategory: (value: string) => void;
  setTags: (value: string) => void;
  subCategory: string;
  tags: string;
}

interface SubmissionActionsProps {
  pending: boolean;
  onApprove: () => void;
  onReject: () => void;
}

interface SubmissionMutationOptions {
  feedback: ReturnType<typeof useFeedback>;
  router: ReturnType<typeof useRouter>;
  setError: (value: string | null) => void;
  startTransition: (callback: () => void) => void;
  submission: SubmissionReviewItem;
}
