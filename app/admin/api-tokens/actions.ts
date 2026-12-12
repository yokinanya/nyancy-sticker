"use server";

import { requireAdmin } from "@/lib/auth-helpers";
import { createExternalApp, issueExternalToken, revokeExternalToken } from "@/lib/external-tokens";

export async function createApiApp(form: FormData): Promise<{ appId: string } | { error: string }> {
  await requireAdmin();
  const name = text(form, "name");
  if (!name) return { error: "请输入外部应用名称。" };
  const appId = await createExternalApp(name);
  return appId ? { appId } : { error: "这个应用名称已存在。" };
}

export async function createApiToken(form: FormData): Promise<{ token: string } | { error: string }> {
  await requireAdmin();
  const name = text(form, "name");
  const appId = text(form, "appId");
  const canRead = form.get("read") === "on";
  const canSubmit = form.get("submit") === "on";
  const expiresAt = expirationDate(text(form, "expiration"));
  if (!appId || !name) return { error: "请选择外部应用并填写令牌名称。" };
  if (!canRead && !canSubmit) return { error: "请至少选择一项权限。" };
  if (!expiresAt) return { error: "请选择有效的到期日。" };
  const token = await issueExternalToken({ name, appId, canRead, canSubmit, expiresAt });
  return token ? { token } : { error: "找不到指定的外部应用。" };
}

export async function revokeApiToken(form: FormData) {
  await requireAdmin();
  const id = text(form, "id");
  if (!id) throw new Error("缺少令牌 ID。");
  await revokeExternalToken(id);
}

function text(form: FormData, key: string) {
  const value = form.get(key);
  return typeof value === "string" ? value.trim() : "";
}

function expirationDate(day: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return null;
  const end = new Date(`${day}T23:59:59.999+08:00`);
  if (Number.isNaN(end.getTime()) || end.getTime() <= Date.now() || !end.toISOString().startsWith(day)) return null;
  return end;
}
