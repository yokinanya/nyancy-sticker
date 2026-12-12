"use server";

import { revalidatePath } from "next/cache";
import { and, eq, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { users } from "@/drizzle/schema";
import { requireAdmin } from "@/lib/auth-helpers";
import { listedAdmin } from "@/lib/admin-seeds";

const VALID_ROLES = ["user", "editor", "admin"] as const;
type Role = (typeof VALID_ROLES)[number];

export async function changeUserRole(formData: FormData): Promise<void> {
  const session = await requireAdmin();
  const userId = readText(formData, "userId");
  const role = readText(formData, "role");
  if (!(VALID_ROLES as readonly string[]).includes(role)) {
    throw new Error(`无效的角色：${role}`);
  }

  if (userId === session.user.id) {
    throw new Error("不能修改自己的角色。");
  }

  const [target] = await db
    .update(users)
    .set({ role: role as Role })
    .where(and(eq(users.id, userId), sql`not (${listedAdmin})`))
    .returning({ id: users.id });
  if (!target) await explainRoleChangeFailure(userId);

  revalidatePath("/admin");
}

async function explainRoleChangeFailure(userId: string): Promise<never> {
  const [user] = await db.select({ id: users.id }).from(users).where(eq(users.id, userId)).limit(1);
  if (!user) throw new Error("用户不存在。");
  throw new Error("此账号受 ADMIN_EMAILS 保护，请先从超管名单移除其邮箱。");
}

function readText(formData: FormData, key: string): string {
  const value = formData.get(key);
  if (typeof value !== "string" || value.trim().length === 0) {
    throw new Error(`缺少字段：${key}`);
  }
  return value.trim();
}
