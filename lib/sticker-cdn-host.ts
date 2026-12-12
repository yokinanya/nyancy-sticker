const HTTPS_PREFIX = "https://";

export function resolveStickerCdnHost(value: string | undefined): string | undefined {
  return value?.trim() ? resolveHostname(value, "NEXT_PUBLIC_STICKER_CDN_HOST") : undefined;
}

export function resolveHostname(value: string, variable: string): string {
  const candidate = value.trim().toLowerCase();
  if (!candidate) throw new Error(`${variable} 不能为空。`);
  let url: URL;
  try {
    url = new URL(`${HTTPS_PREFIX}${candidate}`);
  } catch (cause) {
    throw new Error(`${variable} 不是有效主机名：${candidate}`, { cause });
  }

  if (!isBareHttpsHostname(url, candidate)) {
    throw new Error(`${variable} 必须是纯主机名：${candidate}`);
  }
  return candidate;
}

function isBareHttpsHostname(url: URL, candidate: string): boolean {
  return (
    url.protocol === "https:" &&
    url.username === "" &&
    url.password === "" &&
    url.host === candidate &&
    url.hostname === candidate &&
    url.pathname === "/" &&
    url.search === "" &&
    url.hash === ""
  );
}
