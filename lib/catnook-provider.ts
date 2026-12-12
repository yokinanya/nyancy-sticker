import type { OIDCConfig } from "next-auth/providers";
import { readVerifiedEmail } from "./oauth-identity";

interface CatNookProfile {
  sub: string;
  name?: string;
  preferred_username?: string;
  email?: string;
  email_verified?: boolean;
}

export function getCatNookProvider(
  env: Readonly<Record<string, string | undefined>>,
): OIDCConfig<CatNookProfile> | undefined {
  const issuer = env.AUTH_CATNOOK_ISSUER?.trim();
  const clientId = env.AUTH_CATNOOK_ID?.trim();
  const clientSecret = env.AUTH_CATNOOK_SECRET;

  if (!issuer && !clientId && !clientSecret) return undefined;
  if (!issuer || !clientId || !clientSecret?.trim()) {
    throw new Error("CatNook Account 登录需要同时设置 AUTH_CATNOOK_ISSUER、AUTH_CATNOOK_ID 和 AUTH_CATNOOK_SECRET。");
  }

  return {
    id: "catnook",
    name: "CatNook Account",
    type: "oidc",
    issuer,
    clientId,
    clientSecret,
    client: { token_endpoint_auth_method: "client_secret_basic" },
    allowDangerousEmailAccountLinking: true,
    authorization: { params: { scope: "openid profile email" } },
    checks: ["pkce", "state", "nonce"],
    profile(profile) {
      return {
        id: profile.sub,
        name: profile.name ?? profile.preferred_username ?? null,
        email: readVerifiedEmail(profile),
      };
    },
  };
}
