import { NextResponse, type NextFetchEvent, type NextRequest } from "next/server";
import type { NextAuthRequest } from "next-auth";
import { auth } from "@/auth";

type AccessGuard = (request: NextAuthRequest, event: NextFetchEvent) => NextResponse | undefined;

const checkAccess: AccessGuard = (req) => {
  const { pathname } = req.nextUrl;
  const role = req.auth?.user?.role;
  const isLoggedIn = !!req.auth;
  const canEdit = role === "editor" || role === "admin";

  if (pathname.startsWith("/admin")) {
    if (!isLoggedIn) {
      const url = new URL("/login", req.url);
      url.searchParams.set("callbackUrl", req.url);
      return NextResponse.redirect(url);
    }
    if (!canEdit) return NextResponse.redirect(new URL("/", req.url));
  }
  if (pathname === "/submit" && !isLoggedIn) {
    const url = new URL("/login", req.url);
    url.searchParams.set("callbackUrl", req.url);
    return NextResponse.redirect(url);
  }
};

// Auth.js 按请求初始化时会异步返回包装后的处理函数。
const guard = auth(checkAccess);

export default async function proxy(request: NextRequest, event: NextFetchEvent) {
  const handle = await guard;
  return handle(request, event);
}

export const config = {
  matcher: ["/admin/:path*", "/submit"],
};
