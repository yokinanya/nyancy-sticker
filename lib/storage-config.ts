import { resolveStickerCdnHost } from "./sticker-cdn-host";

export type StorageEnv = Readonly<Record<string, string | undefined>>;
export type StorageProvider = "cos" | "bitiful";

export const COS_ORIGINAL_IMAGE_QUERY = { name: "ci-process", value: "originImage" } as const;

export function storageProvider(env: StorageEnv): StorageProvider {
  const provider = env.STORAGE_PROVIDER;
  if (provider === "cos" || provider === "bitiful") return provider;
  throw new Error("STORAGE_PROVIDER 必须为 cos 或 bitiful。");
}

export function storagePublicHost(env: StorageEnv): string {
  const host = resolveStickerCdnHost(env.NEXT_PUBLIC_STICKER_CDN_HOST);
  if (!host) throw new Error("使用 COS 或缤纷云时需设置 NEXT_PUBLIC_STICKER_CDN_HOST。");
  return host;
}

export function storageKeyPrefix(env: StorageEnv): string | undefined {
  const prefix = env.STORAGE_KEY_PREFIX?.trim();
  if (prefix && !/^[a-z0-9][a-z0-9_-]*$/i.test(prefix)) {
    throw new Error("STORAGE_KEY_PREFIX 必须是单层目录名。");
  }
  return prefix || undefined;
}

export function storageObjectKey(key: string, prefix?: string): string {
  return prefix ? `${prefix}/${key}` : key;
}

export function storageUsesCosOriginalImage(env: StorageEnv): boolean {
  return storageProvider(env) === "cos" && env.STORAGE_COS_ORIGIN_PROTECTION === "true";
}

export function storageConfig(env: StorageEnv) {
  const provider = storageProvider(env);
  const publicHost = storagePublicHost(env);
  const region = provider === "cos" ? required(env, "STORAGE_REGION") : "cn-east-1";
  if (!/^[a-z0-9-]+$/.test(region)) throw new Error("STORAGE_REGION 格式错误。");
  const bucket = required(env, "STORAGE_BUCKET");
  if (provider === "cos" && !/^[a-z0-9-]+-\d+$/.test(bucket)) {
    throw new Error("COS 的 STORAGE_BUCKET 必须包含数字 APPID 后缀。");
  }
  return {
    bucket,
    publicHost,
    endpoint: provider === "cos" ? `https://cos.${region}.myqcloud.com` : "https://s3.bitiful.net",
    region,
    forcePathStyle: false,
    credentials: {
      accessKeyId: required(env, "STORAGE_ACCESS_KEY_ID"),
      secretAccessKey: required(env, "STORAGE_SECRET_ACCESS_KEY"),
    },
    proxy: env.STORAGE_PROXY_URL,
  };
}

function required(env: StorageEnv, name: string) {
  const value = env[name]?.trim();
  if (!value) throw new Error(`缺少环境变量 ${name}。`);
  return value;
}
