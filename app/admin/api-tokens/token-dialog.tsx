"use client";

import { Copy, KeyRound } from "lucide-react";
import { useState, useTransition, type FormEvent } from "react";
import { useFeedback } from "@/components/feedback";
import { Button, Checkbox, Input, Modal } from "@/components/ui/heroui-compat";
import { createApiToken } from "./actions";

interface Props {
  readonly app: { id: string; name: string };
  readonly onIssued: () => void;
  readonly onClose: () => void;
  readonly restoreFocus: () => void;
}

export function TokenDialog({ app, onIssued, onClose, restoreFocus }: Props) {
  const [secret, setSecret] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const feedback = useFeedback();

  function issue(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    data.set("appId", app.id);
    start(async () => {
      try {
        const result = await createApiToken(data);
        if ("error" in result) {
          feedback.error(result.error);
          return;
        }
        setSecret(result.token);
        onIssued();
      } catch {
        feedback.error("签发令牌失败。");
      }
    });
  }

  return (
    <Modal.Backdrop isOpen onOpenChange={(open) => { if (!open && !pending && !secret) onClose(); }}>
      <Modal.Container>
        <Modal.Dialog className="admin-panel max-h-[calc(100dvh-1.5rem)] w-full max-w-md overflow-y-auto"
          onCloseAutoFocus={(event) => { event.preventDefault(); restoreFocus(); }}>
          <Modal.Header>
            <Modal.Heading>{secret ? "令牌已签发" : "签发令牌"}</Modal.Heading>
            <Modal.Description>{secret ? "请立即保存，关闭后无法再次查看完整令牌。" : app.name}</Modal.Description>
          </Modal.Header>
          {secret
            ? <IssuedToken secret={secret} onDone={onClose} />
            : <IssueForm pending={pending} onSubmit={issue} onClose={onClose} />}
        </Modal.Dialog>
      </Modal.Container>
    </Modal.Backdrop>
  );
}

function IssueForm({ pending, onSubmit, onClose }: {
  pending: boolean; onSubmit: (event: FormEvent<HTMLFormElement>) => void; onClose: () => void;
}) {
  const [read, setRead] = useState(true);
  const [submit, setSubmit] = useState(false);
  return (
    <form onSubmit={onSubmit}>
      <Modal.Body className="grid gap-4">
        <label className="grid gap-1.5 text-sm font-medium">
          令牌名称
          <Input name="name" required disabled={pending} />
        </label>
        <label className="grid gap-1.5 text-sm font-medium">
          <span>到期日 <span className="font-normal text-muted">（UTC+8，含当天）</span></span>
          <Input name="expiration" type="date" required disabled={pending} />
        </label>
        <fieldset className="grid gap-2" disabled={pending}>
          <legend className="mb-1.5 text-sm font-medium">权限</legend>
          <div className="flex flex-wrap gap-3 text-sm">
            <Checkbox aria-label="搜索与分类" isSelected={read} onChange={setRead}>
              <Checkbox.Control /><span className="ml-2">搜索与分类</span>
            </Checkbox>
            <Checkbox aria-label="投稿" isSelected={submit} onChange={setSubmit}>
              <Checkbox.Control /><span className="ml-2">投稿</span>
            </Checkbox>
          </div>
          {read && <input type="hidden" name="read" value="on" />}
          {submit && <input type="hidden" name="submit" value="on" />}
        </fieldset>
      </Modal.Body>
      <Modal.Footer>
        <Button variant="ghost" onPress={onClose} isDisabled={pending}>取消</Button>
        <Button variant="primary" type="submit" isDisabled={!read && !submit} isPending={pending}>
          <KeyRound className="size-4" aria-hidden="true" />签发令牌
        </Button>
      </Modal.Footer>
    </form>
  );
}

function IssuedToken({ secret, onDone }: { secret: string; onDone: () => void }) {
  const feedback = useFeedback();
  async function copy() {
    try {
      await navigator.clipboard.writeText(secret);
      feedback.success("令牌已复制。");
    } catch {
      feedback.error("无法访问剪贴板，请手动复制。");
    }
  }
  return (
    <>
      <Modal.Body>
        <code className="block select-all break-all rounded-lg bg-default-50 px-3 py-2.5 font-mono text-sm">{secret}</code>
      </Modal.Body>
      <Modal.Footer>
        <Button variant="ghost" onPress={onDone}>完成</Button>
        <Button variant="primary" onPress={() => void copy()}>
          <Copy className="size-4" aria-hidden="true" />复制令牌
        </Button>
      </Modal.Footer>
    </>
  );
}
