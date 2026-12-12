import { Suspense } from "react";
import { catNookProvider, signIn } from "@/auth";
import { redirect } from "next/navigation";
import { getCurrentSession } from "@/lib/current-session";
import { LoginForm } from "./login-form";

export const metadata = { title: "登录" };

interface PageProps {
  searchParams: Promise<{ callbackUrl?: string; error?: string }>;
}

const loginErrors: Readonly<Record<string, string>> = {
  VerifiedEmailRequired: "请先在登录渠道验证邮箱，再试一次。",
  VerifyExistingEmail: "请先用原登录方式确认已有账号的邮箱，再使用另一个入口。",
  OAuthAccountNotLinked: "登录账号关联失败，请检查两个渠道的已验证邮箱。",
};

export default function LoginPage({ searchParams }: PageProps) {
  return (
    <Suspense fallback={<LoginFallback />}>
      <LoginContent searchParams={searchParams} />
    </Suspense>
  );
}

async function LoginContent({ searchParams }: PageProps) {
  const session = await getCurrentSession();
  if (session?.user?.id) redirect("/");
  const { callbackUrl, error } = await searchParams;
  const errorMessage = error && (Object.hasOwn(loginErrors, error) ? loginErrors[error] : "登录失败，请重试。");

  async function loginWithGitHub() {
    "use server";
    await signIn("github", { redirectTo: callbackUrl ?? "/" });
  }

  async function loginWithCatNook() {
    "use server";
    if (!catNookProvider) throw new Error("CatNook Account 登录尚未配置。");
    await signIn(catNookProvider.id, { redirectTo: callbackUrl ?? "/" });
  }

  return (
    <main className="motion-page page-shell flex min-h-[60vh] max-w-md flex-col justify-center">
      <section className="surface flex flex-col gap-4 p-5">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">登录到 猫猫冲表情站</h1>
          <p className="mt-2 text-sm text-muted">{catNookProvider
            ? "两个渠道使用相同的已验证邮箱时，会登录到同一个账号。"
            : "登录后可以投稿。"}</p>
        </div>
        {errorMessage && <p className="text-sm text-danger" role="alert">{errorMessage}</p>}
        <div className="flex flex-col gap-2">
          <LoginForm action={loginWithGitHub} label="使用 GitHub 登录" />
          {catNookProvider && <LoginForm action={loginWithCatNook} label="使用 CatNook Account 登录" />}
        </div>
      </section>
    </main>
  );
}

function LoginFallback() {
  return (
    <main className="page-shell flex min-h-[60vh] max-w-md flex-col justify-center">
      <section className="surface h-48 animate-pulse" />
    </main>
  );
}
