import { NextResponse } from "next/server";
import { getStickerMediaHosts, stickerDownloadOrigin } from "@/lib/sticker-media-url";

export async function GET(request: Request) {
  const hosts = getStickerMediaHosts();
  const u = new URL(request.url);
  const target = u.searchParams.get("url");
  const filename = u.searchParams.get("name") ?? "download";
  if (!target) return NextResponse.json({ error: "missing url" }, { status: 400 });

  let parsed: URL;
  try {
    parsed = new URL(target);
  } catch {
    return NextResponse.json({ error: "invalid url" }, { status: 400 });
  }
  const origin = stickerDownloadOrigin(parsed, hosts);
  if (!origin) {
    return NextResponse.json({ error: "forbidden host" }, { status: 403 });
  }

  const upstream = await fetch(origin, { redirect: "error" });
  if (!upstream.ok || !upstream.body) {
    return NextResponse.json({ error: `upstream ${upstream.status}` }, { status: 502 });
  }

  const contentType = upstream.headers.get("Content-Type") ?? "application/octet-stream";
  const safeName = encodeURIComponent(filename);
  return new Response(upstream.body, {
    headers: {
      "Content-Type": contentType,
      "Content-Disposition": `attachment; filename="${safeName}"; filename*=UTF-8''${safeName}`,
      "Cache-Control": "private, no-store",
    },
  });
}
