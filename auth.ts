import NextAuth, { type NextAuthConfig, type Profile } from "next-auth";
import { DrizzleAdapter } from "@auth/drizzle-adapter";
import { db } from "@/lib/db";
import { accounts, sessions, users, verificationTokens } from "@/drizzle/schema";
import { getCatNookProvider } from "@/lib/catnook-provider";
import { githubProvider } from "@/lib/github-provider";
import { readVerifiedEmail } from "@/lib/oauth-identity";
import { createSharedAccountAdapter, findUserByNormalizedEmail } from "@/lib/shared-account-adapter";
import { readSessionUser, syncSessionUser } from "@/lib/session-user";

export const catNookProvider = getCatNookProvider(process.env);

const adapter = DrizzleAdapter(db, {
  usersTable: users,
  accountsTable: accounts,
  sessionsTable: sessions,
  verificationTokensTable: verificationTokens,
});

export const { handlers, auth, signIn, signOut } = NextAuth(createAuthConfig);

function createAuthConfig(): NextAuthConfig {
  let verifiedEmail: string | null = null;
  return {
    adapter: createSharedAccountAdapter(db, adapter, () => verifiedEmail),
    providers: catNookProvider ? [githubProvider, catNookProvider] : [githubProvider],
    session: { strategy: "jwt" },
    pages: { signIn: "/login", error: "/login" },
    callbacks: {
      async signIn({ profile, account }) {
        if (!account) throw new Error("登录响应缺少渠道账号。");
        readProviderLogin(account.provider, profile);
        verifiedEmail = readVerifiedEmail(profile);
        if (await adapter.getUserByAccount?.(account)) return true;
        if (!verifiedEmail) return "/login?error=VerifiedEmailRequired";
        const existing = await findUserByNormalizedEmail(db, verifiedEmail);
        return existing && !existing.emailVerified ? "/login?error=VerifyExistingEmail" : true;
      },
      async jwt({ token, user, account, profile }) {
        const userId = user?.id ?? token.id ?? token.sub;
        if (!userId) return null;

        const dbUser = account ? await syncSessionUser(db, userId, {
          provider: account.provider,
          login: readProviderLogin(account.provider, profile),
          email: verifiedEmail,
        }) : await readSessionUser(db, userId);
        if (!dbUser) return null;

        const { image, ...identity } = dbUser;
        return { ...token, ...identity, picture: image };
      },
      async session({ session, token }) {
        if (token.id) session.user.id = token.id;
        session.user.role = token.role ?? "user";
        session.user.githubLogin = token.githubLogin ?? null;
        session.user.catnookLogin = token.catnookLogin ?? null;
        return session;
      },
    },
  };
}

function readProviderLogin(provider: string, profile: Profile | undefined) {
  const login = provider === "github" ? profile?.login : profile?.preferred_username;
  if (typeof login !== "string" || login.trim() === "") {
    throw new Error(`${provider} 登录响应缺少用户名。`);
  }
  return login;
}
