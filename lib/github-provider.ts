import GitHub from "next-auth/providers/github";

const githubApi = "https://api.github.com";

export const githubProvider = GitHub({
  allowDangerousEmailAccountLinking: true,
  userinfo: {
    async request({ tokens }: { readonly tokens: { readonly access_token?: string } }) {
      if (!tokens.access_token) throw new Error("GitHub 登录响应缺少访问令牌。");
      const headers = {
        Accept: "application/vnd.github+json",
        Authorization: `Bearer ${tokens.access_token}`,
        "User-Agent": "nyancy-sticker",
      };
      const [profile, emails] = await Promise.all([
        readGitHubJson("/user", headers),
        readGitHubJson("/user/emails", headers),
      ]);
      if (!Array.isArray(emails)) throw new Error("GitHub 邮箱响应格式错误。");
      const primary = emails.find((entry) => entry?.primary === true && entry?.verified === true);
      const email = typeof primary?.email === "string" ? primary.email.trim().toLowerCase() : null;
      return { ...profile, email, email_verified: email !== null };
    },
  },
});

async function readGitHubJson(path: string, headers: HeadersInit) {
  const response = await fetch(githubApi + path, { headers });
  if (!response.ok) throw new Error(`GitHub ${path} 请求失败（${response.status}）。`);
  return response.json();
}
