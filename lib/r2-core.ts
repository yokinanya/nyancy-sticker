import {
  CopyObjectCommand,
  DeleteObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { NodeHttpHandler } from "@smithy/node-http-handler";
import { HttpsProxyAgent } from "https-proxy-agent";
import { applyCosOriginalImage, getStickerMediaHosts, trustedMediaPath } from "./sticker-media-url";
import { IMAGE_CONTENT_TYPES } from "./image-shared";
import {
  COS_ORIGINAL_IMAGE_QUERY, storageConfig, storageKeyPrefix, storageObjectKey,
  storagePublicHost, storageUsesCosOriginalImage, type StorageEnv,
} from "./storage-config";
import type { StickerExt } from "@/lib/types";

const PERMANENT_CACHE = "public, max-age=31536000, immutable";

function connect(env: StorageEnv) {
  const { proxy, bucket, publicHost, ...options } = storageConfig(env);
  const client = new S3Client({
    ...options,
    requestChecksumCalculation: "WHEN_REQUIRED",
    requestHandler: proxy ? new NodeHttpHandler({ httpsAgent: new HttpsProxyAgent(proxy) }) : undefined,
  });
  const prefix = storageKeyPrefix(env);
  const cosOriginalImage = storageUsesCosOriginalImage(env);
  return { client, bucket, publicHost, cosOriginalImage, objectKey: (key: string) => storageObjectKey(key, prefix) };
}

function createStoreAccessor() {
  let store: ReturnType<typeof connect> | undefined;
  return () => store ??= connect(process.env);
}

const activeStore = createStoreAccessor();

export function publicUrlFor(key: string, env: StorageEnv = process.env): string {
  const path = storageObjectKey(key, storageKeyPrefix(env)).split("/").map(encodeURIComponent).join("/");
  const url = new URL(`https://${storagePublicHost(env)}/${path}`);
  return applyCosOriginalImage(url, storageUsesCosOriginalImage(env)).href;
}

export async function exists(key: string): Promise<boolean> {
  const { client, bucket, objectKey } = activeStore();
  try {
    await client.send(new HeadObjectCommand({ Bucket: bucket, Key: objectKey(key) }));
    return true;
  } catch (error) {
    if ((error as { $metadata?: { httpStatusCode?: number } }).$metadata?.httpStatusCode === 404) return false;
    if (error instanceof Error && error.name === "NotFound") return false;
    throw error;
  }
}

export async function upload(key: string, body: Buffer, ext: StickerExt): Promise<string> {
  const { client, bucket, objectKey } = activeStore();
  await client.send(new PutObjectCommand({
    Bucket: bucket,
    Key: objectKey(key),
    Body: body,
    ContentType: IMAGE_CONTENT_TYPES[ext],
    CacheControl: PERMANENT_CACHE,
  }));
  return publicUrlFor(key);
}

export function uploadWebp(key: string, body: Buffer) {
  return upload(key, body, "webp");
}

interface UploadOptions {
  readonly key: string;
  readonly contentType: string;
  readonly cacheControl: string;
  readonly expiresInSeconds: number;
}

export async function presignedPutObjectUrl(options: UploadOptions, env?: StorageEnv): Promise<string> {
  const { client, bucket, objectKey } = env ? connect(env) : activeStore();
  const command = new PutObjectCommand({
    Bucket: bucket,
    Key: objectKey(options.key),
    ContentType: options.contentType,
    CacheControl: options.cacheControl,
  });
  return getSignedUrl(client, command, {
    expiresIn: options.expiresInSeconds,
    signableHeaders: new Set(["content-type", "cache-control"]),
  });
}

export async function copy(sourceKey: string, targetKey: string): Promise<string> {
  const { client, bucket, objectKey } = activeStore();
  await client.send(new CopyObjectCommand({
    Bucket: bucket,
    CopySource: `${bucket}/${objectKey(sourceKey).split("/").map(encodeURIComponent).join("/")}`,
    Key: objectKey(targetKey),
    MetadataDirective: "COPY",
  }));
  return publicUrlFor(targetKey);
}

export async function download(key: string) {
  const { client, bucket, objectKey, cosOriginalImage } = activeStore();
  const command = new GetObjectCommand({ Bucket: bucket, Key: objectKey(key) });
  if (cosOriginalImage) {
    command.middlewareStack.add((next) => async (args) => {
      const request = args.request as { query: Record<string, string> };
      request.query[COS_ORIGINAL_IMAGE_QUERY.name] = COS_ORIGINAL_IMAGE_QUERY.value;
      return next(args);
    }, { step: "build", name: "requestCosOriginalImage" });
  }
  const result = await client.send(command);
  if (!result.Body) throw new Error(`存储对象内容为空：${key}`);
  return {
    buffer: Buffer.from(await result.Body.transformToByteArray()),
    contentLength: result.ContentLength ?? null,
    contentType: result.ContentType ?? null,
  };
}

export async function remove(key: string): Promise<void> {
  const { client, bucket, objectKey } = activeStore();
  await client.send(new DeleteObjectCommand({ Bucket: bucket, Key: objectKey(key) }));
}

export function keyFromUrl(source: string, env: StorageEnv = process.env): string | null {
  if (!URL.canParse(source)) return null;
  const path = trustedMediaPath(new URL(source), getStickerMediaHosts(env));
  return path ? decodeURIComponent(path) : null;
}
