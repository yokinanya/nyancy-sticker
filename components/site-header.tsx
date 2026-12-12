import Link from "next/link";
import { Upload } from "lucide-react";
import { signOut } from "@/auth";
import {
  listCachedCharacterAccessRows,
} from "@/lib/queries/characters";
import { getCurrentSession } from "@/lib/current-session";
import type { CharacterRef } from "@/lib/types";
import { ThemeToggle } from "./theme-toggle";
import { HeaderUserMenu } from "./header-user-menu";
import { SiteTitle } from "./site-title";

export async function SiteHeader() {
  const [session, characterRows] = await Promise.all([
    getCurrentSession(),
    listCachedCharacterAccessRows(),
  ]);
  const user = session?.user;
  const canViewAdminOnly = user?.role === "admin" || user?.role === "editor";
  const characters = visibleCharacterRefs(characterRows, canViewAdminOnly);

  async function logoutAction() {
    "use server";
    await signOut({ redirectTo: "/" });
  }

  return (
    <header className="liquid-header sticky top-0 z-40">
      <div className="mx-auto flex h-16 w-full max-w-7xl items-center justify-between gap-3 px-4 sm:px-6">
        <SiteTitle siteName="猫猫冲表情站" characters={characters} />
        <div className="flex items-center gap-2 sm:gap-2.5">
          {user ? (
            <>
              <Link
                href="/submit"
                className="glass-pill motion-press ui-focus hidden h-9 items-center gap-1.5 px-3.5 text-sm font-medium text-foreground hover:border-primary/40 hover:text-primary sm:inline-flex"
              >
                <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                <span>投稿</span>
              </Link>
              <HeaderUserMenu
                user={{
                  name: user.name ?? user.githubLogin ?? "用户",
                  image: user.image ?? null,
                  role: user.role,
                  githubLogin: user.githubLogin ?? null,
                  catnookLogin: user.catnookLogin ?? null,
                }}
                logoutAction={logoutAction}
              />
            </>
          ) : (
            <Link
              href="/login"
              className="glass-pill motion-press ui-focus inline-flex h-9 shrink-0 items-center whitespace-nowrap px-3.5 text-sm font-medium text-foreground hover:border-primary/40 hover:text-primary"
            >
              登录
            </Link>
          )}
          <ThemeToggle />
        </div>
      </div>
    </header>
  );
}

function visibleCharacterRefs(
  rows: Awaited<ReturnType<typeof listCachedCharacterAccessRows>>,
  canViewAdminOnly: boolean,
): CharacterRef[] {
  return rows
    .filter((row) => {
      if (row.visibility === "public") return true;
      return canViewAdminOnly && row.visibility === "admin_only";
    })
    .map(({ id, name }) => ({ id, name }));
}
