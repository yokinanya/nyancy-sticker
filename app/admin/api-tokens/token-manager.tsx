"use client";

import { Blocks, KeyRound, Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition, type FormEvent } from "react";
import { Button, Chip, Input } from "@/components/ui/heroui-compat";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { useFeedback } from "@/components/feedback";
import { createApiApp, revokeApiToken } from "./actions";
import { TokenDialog } from "./token-dialog";

interface Application {
  readonly id: string;
  readonly name: string;
}

interface TokenRow {
  readonly id: string;
  readonly name: string;
  readonly appId: string;
  readonly canRead: boolean;
  readonly canSubmit: boolean;
  readonly expiration: string;
  readonly state: "active" | "expired" | "revoked";
}

interface Props {
  readonly apps: readonly Application[];
  readonly tokens: readonly TokenRow[];
}

const stateText = { active: "有效", expired: "已过期", revoked: "已撤销" };

export function ApiTokenManager({ apps, tokens }: Props) {
  const [selectedId, select] = useState<string | null>(null);
  const [issuance, setIssuance] = useState<Application | null>(null);
  const issueButton = useRef<HTMLButtonElement>(null);
  const router = useRouter();
  const app = apps.find(({ id }) => id === selectedId) ?? apps[0];

  return (
    <div className="admin-panel grid divide-y divide-border-subtle overflow-hidden md:grid-cols-[15rem_minmax(0,1fr)] md:divide-x md:divide-y-0">
      <ApplicationList apps={apps} selectedId={app?.id} onSelect={select} />
      <section aria-label="API 令牌" className="min-w-0">
        {app ? (
          <>
            <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border-subtle px-4 py-4 sm:px-6">
              <div className="min-w-0">
                <h2 className="admin-section-title break-words">{app.name}</h2>
                <p className="admin-section-description mt-0.5">API 令牌</p>
              </div>
              <Button ref={issueButton} variant="primary" onPress={() => setIssuance(app)}>
                <Plus className="size-4" aria-hidden="true" />签发令牌
              </Button>
            </header>
            <TokenInventory key={app.id} tokens={tokens.filter((token) => token.appId === app.id)} />
          </>
        ) : <EmptyState message="创建外部应用后即可签发令牌。" />}
      </section>
      {issuance && (
        <TokenDialog app={issuance} onIssued={() => router.refresh()} onClose={() => setIssuance(null)}
          restoreFocus={() => issueButton.current?.focus()} />
      )}
    </div>
  );
}

function ApplicationList({ apps, selectedId, onSelect }: {
  readonly apps: Props["apps"];
  readonly selectedId?: string;
  readonly onSelect: (id: string) => void;
}) {
  const [editing, setEditing] = useState(false);
  const createButton = useRef<HTMLButtonElement>(null);
  function closeForm() {
    setEditing(false);
    createButton.current?.focus();
  }
  return (
    <aside aria-label="外部应用" className="min-w-0 bg-default-50/60 p-3 sm:p-4">
      <div className="mb-2 flex items-center justify-between gap-2 pl-2">
        <h2 className="admin-section-title">外部应用</h2>
        <Button ref={createButton} size="sm" variant="ghost" aria-expanded={editing}
          onPress={() => editing ? closeForm() : setEditing(true)}>
          <Plus className="size-4" aria-hidden="true" />新建
        </Button>
      </div>
      {editing && <AppForm onCancel={closeForm} onCreated={(id) => { onSelect(id); closeForm(); }} />}
      {apps.length ? (
        <ul className="grid gap-1">
          {apps.map(({ id, name }) => (
            <li key={id}>
              <Button variant={id === selectedId ? "soft" : "ghost"} aria-pressed={id === selectedId}
                className="w-full justify-start gap-2.5 px-2.5" onPress={() => onSelect(id)}>
                <Blocks className="size-4 shrink-0 text-muted" aria-hidden="true" />
                <span className="truncate">{name}</span>
              </Button>
            </li>
          ))}
        </ul>
      ) : <p className="px-2 py-2 text-sm text-muted">暂无应用</p>}
    </aside>
  );
}

function AppForm({ onCreated, onCancel }: { onCreated: (id: string) => void; onCancel: () => void }) {
  const [pending, start] = useTransition();
  const input = useRef<HTMLInputElement>(null);
  const router = useRouter();
  const feedback = useFeedback();
  useEffect(() => { input.current?.focus(); }, []);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    start(async () => {
      try {
        const result = await createApiApp(form);
        if ("error" in result) {
          feedback.error(result.error);
          return;
        }
        router.refresh();
        onCreated(result.appId);
      } catch {
        feedback.error("创建应用失败。");
      }
    });
  }

  return (
    <form onSubmit={submit} className="mb-3 grid gap-2 rounded-lg border border-border-subtle bg-surface p-2.5"
      onKeyDown={(event) => { if (event.key === "Escape" && !pending) onCancel(); }}>
      <label className="grid gap-1.5 text-xs font-medium">
        应用名称
        <Input ref={input} name="name" placeholder="例如 QQ 机器人" required disabled={pending} />
      </label>
      <div className="flex justify-end gap-1.5">
        <Button variant="ghost" size="sm" onPress={onCancel} isDisabled={pending}>取消</Button>
        <Button variant="primary" size="sm" type="submit" isPending={pending}>创建</Button>
      </div>
    </form>
  );
}

function TokenInventory({ tokens }: { readonly tokens: Props["tokens"] }) {
  const [revoking, setRevoking] = useState<string | null>(null);
  const router = useRouter();
  const feedback = useFeedback();

  async function revoke(id: string) {
    setRevoking(id);
    const data = new FormData();
    data.set("id", id);
    try {
      await revokeApiToken(data);
      setRevoking(null);
      router.refresh();
      feedback.success("令牌已撤销。");
    } catch {
      setRevoking(null);
      feedback.error("撤销令牌失败。");
    }
  }

  if (!tokens.length) return <EmptyState message="该应用还没有令牌。" />;
  return (
    <ul aria-label="已签发令牌" className="divide-y divide-border-subtle">
      {tokens.map((token) => (
        <li key={token.id} className="grid gap-x-4 gap-y-2 px-4 py-3.5 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center sm:px-6">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
              <span className="min-w-0 break-words text-sm font-medium">{token.name}</span>
              <Chip variant={token.state === "active" ? "primary" : "soft"} size="sm">{stateText[token.state]}</Chip>
            </div>
            <p className="mt-1 text-xs text-muted tabular-nums">
              {[token.canRead && "搜索与分类", token.canSubmit && "投稿"].filter(Boolean).join("、")}
              {" · "}{token.expiration} 到期
            </p>
          </div>
          {token.state === "active" && (
            <ConfirmButton label="撤销" confirmLabel="确认撤销" variant="ghost" className="justify-self-end"
              isPending={revoking === token.id} isDisabled={revoking !== null}
              onConfirm={() => revoke(token.id)} />
          )}
        </li>
      ))}
    </ul>
  );
}

function EmptyState({ message }: { readonly message: string }) {
  return (
    <div className="flex min-h-48 flex-col items-center justify-center gap-3 px-4 py-8 text-center text-muted">
      <span className="rounded-xl border border-border-subtle bg-default-50 p-3">
        <KeyRound className="size-5" aria-hidden="true" />
      </span>
      <p className="text-sm">{message}</p>
    </div>
  );
}
