import "server-only";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { and, asc, eq, gt, isNull, sql } from "drizzle-orm";
import { externalApps, externalTokens } from "@/drizzle/schema";
import { db } from "@/lib/db";

const TOKEN_BYTES = 32;

export interface ExternalCredential {
  readonly id: string;
  readonly appId: string;
  readonly canRead: boolean;
  readonly canSubmit: boolean;
}

interface IssueTokenInput {
  readonly appId: string;
  readonly name: string;
  readonly canRead: boolean;
  readonly canSubmit: boolean;
  readonly expiresAt: Date;
}

function digest(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

export async function authenticateExternalToken(token: string): Promise<ExternalCredential | null> {
  if (!/^stkr_[A-Za-z0-9_-]{43}$/.test(token)) return null;
  const [row] = await db.select({
    id: externalTokens.id,
    appId: externalTokens.appId,
    canRead: externalTokens.canRead,
    canSubmit: externalTokens.canSubmit,
  }).from(externalTokens).where(and(
    eq(externalTokens.digest, digest(token)),
    isNull(externalTokens.revokedAt),
    gt(externalTokens.expiresAt, new Date()),
  )).limit(1);
  return row ?? null;
}

export function listExternalApps() {
  return db.select().from(externalApps).orderBy(asc(externalApps.name), asc(externalApps.id));
}

export function listExternalTokens() {
  return db.select({
    id: externalTokens.id, name: externalTokens.name, appId: externalTokens.appId,
    canRead: externalTokens.canRead, canSubmit: externalTokens.canSubmit,
    expiresAt: externalTokens.expiresAt, revokedAt: externalTokens.revokedAt,
    expired: sql<boolean>`${externalTokens.expiresAt} <= now()`,
  }).from(externalTokens)
    .innerJoin(externalApps, eq(externalTokens.appId, externalApps.id))
    .orderBy(asc(externalApps.name), asc(externalTokens.name), asc(externalTokens.id));
}

export async function createExternalApp(name: string): Promise<string | null> {
  const [row] = await db.insert(externalApps).values({ id: randomUUID(), name })
    .onConflictDoNothing({ target: externalApps.name }).returning({ id: externalApps.id });
  return row?.id ?? null;
}

export async function issueExternalToken(input: IssueTokenInput): Promise<string | null> {
  const [app] = await db.select({ id: externalApps.id }).from(externalApps)
    .where(eq(externalApps.id, input.appId)).limit(1);
  if (!app) return null;
  const token = "stkr_" + randomBytes(TOKEN_BYTES).toString("base64url");
  await db.insert(externalTokens).values({ ...input, id: randomUUID(), digest: digest(token) });
  return token;
}

export async function revokeExternalToken(id: string): Promise<void> {
  await db.update(externalTokens).set({ revokedAt: new Date() })
    .where(and(eq(externalTokens.id, id), isNull(externalTokens.revokedAt)));
}
