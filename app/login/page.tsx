import Image from "next/image";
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
  const errorMessage =
    error && (Object.hasOwn(loginErrors, error) ? loginErrors[error] : "登录失败，请重试。");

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
    <main className="motion-page page-shell flex min-h-[70vh] max-w-md flex-col justify-center">
      <section className="surface-raised flex flex-col gap-6 p-6 sm:p-8">
        <div className="flex flex-col items-center text-center">
          <span className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl border border-[var(--glass-border)] bg-[var(--glass-field-bg)] shadow-[inset_0_1px_0_var(--glass-highlight),0_10px_24px_rgb(15_23_42/0.1)]">
            <Image
              src="/icons/favicon-64.png"
              alt=""
              width={36}
              height={36}
              className="h-9 w-9 object-contain"
              unoptimized
            />
          </span>
          <h1 className="text-xl font-semibold tracking-tight text-foreground">
            登录猫猫冲表情站
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-muted">
            {catNookProvider
              ? "两个渠道使用相同的已验证邮箱时，会自动关联到同一账号。"
              : "登录后即可批量投稿表情包。"}
          </p>
        </div>

        {errorMessage ? (
          <div
            className="rounded-xl border border-danger/30 bg-danger/10 px-3.5 py-2.5 text-sm text-danger"
            role="alert"
          >
            {errorMessage}
          </div>
        ) : null}

        <div className="flex flex-col gap-2.5">
          <LoginForm action={loginWithGitHub} label="使用 GitHub 登录" variant="primary" />
          {catNookProvider ? (
            <LoginForm action={loginWithCatNook} label="使用 CatNook Account 登录" variant="soft" />
          ) : null}
        </div>
      </section>
    </main>
  );
}

function LoginFallback() {
  return (
    <main className="page-shell flex min-h-[70vh] max-w-md flex-col justify-center">
      <section className="surface h-64 animate-pulse" />
    </main>
  );
}
