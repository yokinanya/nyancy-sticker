"use client";

import { RotateCcw, Save, TriangleAlert } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition, type ReactNode } from "react";
import { updateWarningBannerNotice } from "@/app/admin/notice-actions";
import { useFeedback } from "@/components/feedback";
import { Button, Input, Switch } from "@/components/ui/heroui-compat";
import { DEFAULT_WARNING_BANNER_MESSAGE } from "@/lib/site-notice-constants";
import type { EditableSiteNotice } from "@/lib/queries/site-notice";

interface NoticeDraft {
  readonly enabled: boolean;
  readonly message: string;
  readonly linkLabel: string;
  readonly linkUrl: string;
}

export function NoticeSettingsForm({ notice }: { notice: EditableSiteNotice | null }) {
  const [draft, setDraft] = useState<NoticeDraft>(() => initialDraft(notice));
  const [pending, startTransition] = useTransition();
  const feedback = useFeedback();
  const router = useRouter();

  const save = () => {
    startTransition(async () => {
      try {
        await updateWarningBannerNotice(toFormData(draft));
        feedback.success("公告设置已保存。");
        router.refresh();
      } catch (error) {
        feedback.error(error instanceof Error ? error.message : "公告设置保存失败。");
      }
    });
  };

  return (
    <section className="admin-panel p-5 sm:p-6">
      <div className="flex flex-col gap-5">
        <Header updatedAt={notice?.updatedAt ?? null} />
        <EnabledSwitch
          enabled={draft.enabled}
          onChange={(enabled) => setDraft({ ...draft, enabled })}
        />
        <NoticePreview draft={draft} />
        <NoticeFields draft={draft} onChange={setDraft} />
        <div className="flex flex-wrap justify-end gap-2.5 border-t border-[var(--glass-border-muted)] pt-4">
          <Button type="button" variant="soft" onPress={() => setDraft(defaultDraft())}>
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            恢复默认
          </Button>
          <Button type="button" variant="primary" isPending={pending} onPress={save}>
            <Save className="h-4 w-4" aria-hidden="true" />
            保存公告
          </Button>
        </div>
      </div>
    </section>
  );
}

function Header({ updatedAt }: { updatedAt: Date | null }) {
  return (
    <div>
      <h2 className="admin-section-title">全站悬浮公告条</h2>
      <p className="admin-section-description mt-1 tabular-nums">
        开启后会在全站底部悬浮展示提醒条。
        {updatedAt ? ` 上次更新：${formatDate(updatedAt)}` : ""}
      </p>
    </div>
  );
}

function EnabledSwitch({
  enabled,
  onChange,
}: {
  enabled: boolean;
  onChange: (enabled: boolean) => void;
}) {
  return (
    <Switch
      checked={enabled}
      onChange={onChange}
      label="启用全站悬浮公告条"
      tone="warning"
      className="w-full rounded-lg border border-border-subtle bg-default-50 px-4 py-3 hover:border-default-300"
    />
  );
}

function NoticePreview({ draft }: { draft: NoticeDraft }) {
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-xs font-medium text-muted">实时预览</span>
      <div
        className={`flex items-center gap-3 rounded-xl border border-warning/35 bg-warning/10 px-4 py-2.5 text-sm text-warning transition-opacity ${
          draft.enabled ? "opacity-100" : "opacity-45"
        }`}
      >
        <TriangleAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span className="min-w-0 flex-1 truncate font-medium">
          {draft.message.trim() || DEFAULT_WARNING_BANNER_MESSAGE}
        </span>
        {draft.linkUrl.trim() ? (
          <span className="shrink-0 rounded-md border border-warning/30 bg-warning/10 px-2.5 py-0.5 text-xs font-semibold">
            {draft.linkLabel.trim() || "查看详情"}
          </span>
        ) : null}
      </div>
    </div>
  );
}

function NoticeFields({
  draft,
  onChange,
}: {
  draft: NoticeDraft;
  onChange: (draft: NoticeDraft) => void;
}) {
  return (
    <div className="grid gap-3.5">
      <Field label="公告文案">
        <textarea
          value={draft.message}
          onChange={(event) => onChange({ ...draft, message: event.target.value })}
          className="field-control min-h-28 resize-y px-3.5 py-2.5"
          placeholder={DEFAULT_WARNING_BANNER_MESSAGE}
        />
      </Field>
      <div className="grid gap-3.5 md:grid-cols-2">
        <Field label="链接文字">
          <Input
            value={draft.linkLabel}
            onChange={(event) => onChange({ ...draft, linkLabel: event.target.value })}
            placeholder="查看详情"
          />
        </Field>
        <Field label="链接地址">
          <Input
            value={draft.linkUrl}
            onChange={(event) => onChange({ ...draft, linkUrl: event.target.value })}
            placeholder="/status 或 https://..."
          />
        </Field>
      </div>
    </div>
  );
}

function Field({ children, label }: { children: ReactNode; label: string }) {
  return (
    <label className="grid gap-1.5">
      <span className="text-xs font-medium text-muted">{label}</span>
      {children}
    </label>
  );
}

function initialDraft(notice: EditableSiteNotice | null): NoticeDraft {
  return {
    enabled: notice?.enabled ?? false,
    message: notice?.message ?? DEFAULT_WARNING_BANNER_MESSAGE,
    linkLabel: notice?.linkLabel ?? "",
    linkUrl: notice?.linkUrl ?? "",
  };
}

function defaultDraft(): NoticeDraft {
  return {
    enabled: false,
    message: DEFAULT_WARNING_BANNER_MESSAGE,
    linkLabel: "",
    linkUrl: "",
  };
}

function toFormData(draft: NoticeDraft): FormData {
  const formData = new FormData();
  if (draft.enabled) formData.set("enabled", "on");
  formData.set("message", draft.message);
  formData.set("linkLabel", draft.linkLabel);
  formData.set("linkUrl", draft.linkUrl);
  return formData;
}

function formatDate(date: Date): string {
  return new Intl.DateTimeFormat("zh-CN", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}
