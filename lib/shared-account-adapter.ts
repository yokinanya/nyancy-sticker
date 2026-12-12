import type { Adapter, AdapterAccount, AdapterUser } from "next-auth/adapters";
import { and, eq, sql } from "drizzle-orm";
import { accounts, users } from "@/drizzle/schema";
import type { Db } from "@/lib/db";

export async function findUserByNormalizedEmail(db: Db, email: string) {
  const [user] = await db.select().from(users)
    .where(userEmailEquals(email));
  return user;
}

export function userEmailEquals(email: string) {
  return eq(sql`lower(btrim(${users.email}))`, email);
}

export function createSharedAccountAdapter(
  db: Db,
  adapter: Adapter,
  getVerifiedEmail: () => string | null,
): Adapter {
  function requireVerifiedEmail() {
    const email = getVerifiedEmail();
    if (!email) throw new Error("需要已验证的邮箱才能建立登录关联。");
    return email;
  }

  async function getUserByEmail(email: string) {
    const user = await findUserByNormalizedEmail(db, email);
    if (!user) return null;
    if (!user.emailVerified || !user.email) {
      throw new Error("现有账号的邮箱尚未确认，请先使用原登录方式。");
    }
    return { ...user, email: user.email };
  }

  async function createUser(data: AdapterUser) {
    const email = requireVerifiedEmail();
    const [user] = await db.insert(users)
      .values({ email, emailVerified: new Date(), name: data.name, image: data.image })
      .onConflictDoNothing()
      .returning();
    if (user) return { ...user, email };
    const existing = await getUserByEmail(email);
    if (!existing) throw new Error("创建站内账号失败。");
    return existing;
  }

  async function linkAccount(account: AdapterAccount) {
    const email = requireVerifiedEmail();
    const owner = await getUserByEmail(email);
    if (owner?.id !== account.userId) throw new Error("两个渠道的已验证邮箱不一致。");

    const [linked] = await db.insert(accounts).values(account).onConflictDoNothing()
      .returning({ userId: accounts.userId });
    if (linked) return;

    const [existing] = await db.select({ userId: accounts.userId }).from(accounts).where(and(
      eq(accounts.provider, account.provider),
      eq(accounts.providerAccountId, account.providerAccountId),
    ));
    if (existing?.userId !== account.userId) throw new Error("此渠道已关联另一个账号。");
  }

  return { ...adapter, getUserByEmail, createUser, linkAccount };
}
