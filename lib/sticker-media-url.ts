import {
  COS_ORIGINAL_IMAGE_QUERY,
  storageKeyPrefix,
  storagePublicHost,
  storageUsesCosOriginalImage,
  type StorageEnv,
} from "./storage-config";

export interface MediaHosts {
  readonly cdnHost: string;
  readonly keyPrefix?: string;
  readonly cosOriginalImage?: boolean;
}

export function getStickerMediaHosts(env: StorageEnv = process.env): MediaHosts {
  return {
    cdnHost: storagePublicHost(env),
    keyPrefix: storageKeyPrefix(env),
    cosOriginalImage: storageUsesCosOriginalImage(env),
  };
}

export function stickerDownloadOrigin(target: URL, hosts: MediaHosts): URL | null {
  if (!trustedMediaPath(target, hosts)) return null;
  return applyCosOriginalImage(target, hosts.cosOriginalImage);
}

export function applyCosOriginalImage(url: URL, enabled?: boolean): URL {
  if (!enabled || url.searchParams.get(COS_ORIGINAL_IMAGE_QUERY.name) === COS_ORIGINAL_IMAGE_QUERY.value) return url;
  const original = new URL(url);
  original.searchParams.set(COS_ORIGINAL_IMAGE_QUERY.name, COS_ORIGINAL_IMAGE_QUERY.value);
  return original;
}

export function trustedMediaPath(target: URL, hosts: MediaHosts): string | null {
  if (target.username || target.password || target.protocol !== "https:" || target.port) return null;
  if (target.hostname !== hosts.cdnHost) return null;
  const prefix = hosts.keyPrefix ? `/${hosts.keyPrefix}/` : "/";
  if (!target.pathname.startsWith(prefix)) return null;
  const path = target.pathname.slice(prefix.length);
  return /^(stickers|previews|characters)\/.+/.test(path) ? path : null;
}
