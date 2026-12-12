import { and, eq, isNull, isNotNull } from "drizzle-orm";
import { users } from "@/drizzle/schema";
import { effectiveUserRole } from "@/lib/admin-seeds";
import type { Db } from "@/lib/db";
import { decideEmailVerificationUpdate } from "@/lib/oauth-identity";

const sessionUserColumns = {
  id: users.id,
  role: effectiveUserRole,
  name: users.name,
  image: users.image,
  email: users.email,
  githubLogin: users.githubLogin,
  catnookLogin: users.catnookLogin,
};

interface SignInIdentity {
  readonly provider: string;
  readonly login: string;
  readonly email: string | null;
}

export async function readSessionUser(db: Db, userId: string) {
  const [user] = await db.select(sessionUserColumns).from(users).where(eq(users.id, userId)).limit(1);
  return user;
}

export async function syncSessionUser(db: Db, userId: string, identity: SignInIdentity) {
  const [currentUser] = await db.select({
    email: users.email,
    emailVerified: users.emailVerified,
  }).from(users).where(eq(users.id, userId)).limit(1);
  if (!currentUser) return undefined;

  const emailUpdate = decideEmailVerificationUpdate(
    currentUser.email,
    currentUser.emailVerified !== null,
    identity.email,
  );
  if (emailUpdate?.kind === "revoke") {
    await db.update(users).set({ emailVerified: null }).where(and(
      eq(users.id, userId),
      isNotNull(users.emailVerified),
      currentUser.email ? eq(users.email, currentUser.email) : isNull(users.email),
    ));
  } else if (emailUpdate?.kind === "verify-existing") {
    await db.update(users).set({ emailVerified: new Date() }).where(and(
      eq(users.id, userId),
      isNull(users.emailVerified),
      eq(users.email, currentUser.email!),
    ));
  } else if (emailUpdate?.kind === "set-initial") {
    await db.update(users).set({
      email: emailUpdate.email,
      emailVerified: new Date(),
    }).where(and(eq(users.id, userId), isNull(users.email), isNull(users.emailVerified)));
  }

  const patch = identity.provider === "github"
    ? { githubLogin: identity.login }
    : { catnookLogin: identity.login };
  const [user] = await db.update(users).set(patch).where(eq(users.id, userId)).returning(sessionUserColumns);
  return user;
}
