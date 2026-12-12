import { Suspense } from "react";
import { requireAdmin } from "@/lib/auth-helpers";
import { listExternalApps, listExternalTokens } from "@/lib/external-tokens";
import { AdminPanelLoading } from "../panel-loading";
import { ApiTokenManager } from "./token-manager";

const dateFormat = new Intl.DateTimeFormat("zh-CN", { timeZone: "Asia/Hong_Kong", dateStyle: "medium" });

export default function ApiTokensPage() {
  return <Suspense fallback={<AdminPanelLoading tab="api-tokens" />}><ApiTokensContent /></Suspense>;
}

async function ApiTokensContent() {
  await requireAdmin();
  const [apps, tokens] = await Promise.all([listExternalApps(), listExternalTokens()]);
  return <ApiTokenManager apps={apps} tokens={tokens.map(({ expiresAt, revokedAt, expired, ...token }) => ({
    ...token,
    expiration: dateFormat.format(expiresAt),
    state: revokedAt ? "revoked" : expired ? "expired" : "active",
  }))} />;
}
