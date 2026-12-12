import assert from "node:assert/strict";
import test from "node:test";
import { encode } from "next-auth/jwt";
import { NextRequest } from "next/server";
import { getCatNookProvider } from "../lib/catnook-provider";

const origin = "http://localhost:3000";
const testSecret = "test-secret";
const sessionCookie = "authjs.session-token";

process.env.AUTH_URL = origin;
process.env.AUTH_SECRET = testSecret;
process.env.DATABASE_URL = "postgresql://test:test@localhost/test";
process.env.AUTH_CATNOOK_ISSUER = "https://account.example.test";
process.env.AUTH_CATNOOK_ID = "test-client";
process.env.AUTH_CATNOOK_SECRET = "test-client-secret";
process.env.ADMIN_EMAILS = "";

test("CatNook Account is optional and incomplete configuration raises an error", () => {
  assert.equal(getCatNookProvider({}), undefined);
  assert.throws(
    () => getCatNookProvider({ AUTH_CATNOOK_ISSUER: "https://account.example.test" }),
    /AUTH_CATNOOK_ID.*AUTH_CATNOOK_SECRET/,
  );
});

test("configured CatNook Account and GitHub both expose sign-in callbacks", async () => {
  const { handlers } = await import("../auth");
  const response = await handlers.GET(new NextRequest(`${origin}/api/auth/providers`));
  assert.equal(response.status, 200);

  const providers = await response.json();
  assert.equal(providers.github?.callbackUrl, `${origin}/api/auth/callback/github`);
  assert.equal(providers.catnook?.callbackUrl, `${origin}/api/auth/callback/catnook`);
  assert.equal(providers.catnook?.type, "oidc");
});

test("Next.js proxy is callable with per-request Auth.js configuration", async () => {
  const { default: proxy } = await import("../proxy");
  assert.equal(typeof proxy, "function");
  const response = await proxy(new NextRequest(`${origin}/submit`), {} as import("next/server").NextFetchEvent);
  assert.ok(response instanceof Response);
  const redirect = new URL(response.headers.get("location")!);
  assert.equal(redirect.pathname, "/login");
  assert.equal(redirect.searchParams.get("callbackUrl"), `${origin}/submit`);
});

test("CatNook Account requests email and maps only a verified address", async () => {
  const provider = getCatNookProvider(process.env);
  assert.ok(provider);
  assert.equal(typeof provider.authorization === "object" && provider.authorization.params?.scope,
    "openid profile email");
  assert.ok(provider.profile);

  const profile = {
    sub: "42",
    preferred_username: "cat-nook-name",
    email: " Alice@Example.test ",
  };
  const verified = await provider.profile({ ...profile, email_verified: true }, {});
  assert.equal(verified.name, "cat-nook-name");
  assert.equal(verified.email, "alice@example.test");

  const unverified = await provider.profile({ ...profile, email_verified: false }, {});
  assert.equal(unverified.email, null);
});

test("an existing session reflects current site roles and ends when its user is removed", async (context) => {
  const userId = "catnook-local-user";
  const token = await encode({
    secret: testSecret,
    salt: sessionCookie,
    token: { id: userId, sub: userId, role: "admin" },
  });
  let databaseRole: "admin" | "editor" | "user" | null = "editor";

  context.mock.method(globalThis, "fetch", async (_url: string, options: RequestInit) => {
    const query = JSON.parse(String(options.body));
    assert.equal(query.params[0], userId);
    return Response.json({
      fields: ["id", "role", "name", "image", "email", "githubLogin", "catnookLogin"]
        .map((name) => ({ name, dataTypeID: 25 })),
      rows: databaseRole === null ? [] : [[userId, databaseRole, "站内显示名", null, null, "github-name", "catnook-name"]],
    });
  });

  const { handlers } = await import("../auth");
  for (const role of ["editor", "user", "admin", null] as const) {
    databaseRole = role;
    const response = await handlers.GET(new NextRequest(`${origin}/api/auth/session`, {
      headers: { cookie: `${sessionCookie}=${token}` },
    }));
    assert.equal(response.status, 200);
    const session = await response.json();
    assert.equal(session?.user.role ?? null, role);
    if (session) {
      assert.equal(session.user.name, "站内显示名");
      assert.equal(session.user.githubLogin, "github-name");
      assert.equal(session.user.catnookLogin, "catnook-name");
    }
  }
});
