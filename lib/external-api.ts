import { createHash, timingSafeEqual } from "node:crypto";
import { ImageValidationError, matchesImageType, MAX_SIZE_BYTES } from "./image-shared";
import { matchesExternalUploadKey } from "./external-upload-key";
import type { Sticker } from "./types";

export const SEARCH_PAGE_SIZE = 20;

export interface ExternalSearchQuery {
  readonly q: string;
  readonly category: string | null;
  readonly page: number;
}

export interface ExternalSubmission {
  readonly category: string;
  readonly name: string;
  readonly tags: string;
  readonly file: File;
}

export interface ExternalPresignInput {
  readonly category: string;
  readonly fileName: string;
  readonly contentType: string;
  readonly size: number;
  readonly hash: string;
}

export interface ExternalCompletionInput {
  readonly category: string;
  readonly fileName: string;
  readonly key: string;
  readonly name: string;
  readonly tags: string;
  readonly hash: string;
}

export interface ExternalUploadAuthorization {
  readonly key: string;
  readonly uploadUrl: string;
  readonly headers: Readonly<Record<string, string>>;
}

interface ExternalApiOptions {
  readonly token: string | undefined;
  readonly search: (query: ExternalSearchQuery) => Promise<{ items: readonly Sticker[]; total: number }>;
  readonly submit: (submission: ExternalSubmission) => Promise<string>;
  readonly categories: () => Promise<readonly { id: string; name: string; characterId: string; characterName: string }[]>;
  readonly presign: (input: ExternalPresignInput) => Promise<ExternalUploadAuthorization>;
  readonly complete: (input: ExternalCompletionInput) => Promise<string>;
}

export class ExternalApiError extends Error {
  constructor(readonly status: number, readonly code: string, message: string) {
    super(message);
  }
}

export function createExternalStickerApi(options: ExternalApiOptions) {
  return {
    search: (request: Request) => handleRequest(request, options.token, async () => {
      const query = readSearchQuery(request.url);
      const result = await options.search(query);
      return json({ ...result, page: query.page, pageSize: SEARCH_PAGE_SIZE });
    }),
    submit: (request: Request) => handleRequest(request, options.token, async () => {
      const id = await options.submit(await readSubmission(request));
      return json({ id, status: "pending" }, 201);
    }),
    presign: (request: Request) => handleRequest(request, options.token, async () => {
      return json(await options.presign(await readPresignInput(request)));
    }),
    complete: (request: Request) => handleRequest(request, options.token, async () => {
      const input = await readCompletionInput(request);
      const id = await options.complete(input);
      return json({ id, status: "pending" }, 201);
    }),
    categories: (request: Request) => handleRequest(request, options.token, async () => {
      return json({ items: await options.categories() });
    }),
  };
}

async function handleRequest(request: Request, token: string | undefined, act: () => Promise<Response>) {
  const authorization = request.headers.get("Authorization");
  try {
    authorize(authorization, token);
    return await act();
  } catch (error) {
    if (error instanceof ImageValidationError) {
      const status = error.reason === "too_large" ? 413 : 400;
      return json({ error: { code: error.reason, message: error.message } }, status);
    }
    if (error instanceof ExternalApiError) {
      const headers = error.status === 401 ? { "WWW-Authenticate": "Bearer" } : undefined;
      return json({ error: { code: error.code, message: error.message } }, error.status, headers);
    }
    console.error("外部贴纸 API 执行失败", error);
    return json({ error: { code: "internal_error", message: "处理请求失败。" } }, 500);
  }
}

function authorize(authorization: string | null, token: string | undefined) {
  if (!token) throw new ExternalApiError(503, "api_disabled", "外部 API 尚未配置。");
  const supplied = /^Bearer ([^\s]+)$/i.exec(authorization ?? "")?.[1];
  if (!supplied || !timingSafeEqual(tokenDigest(supplied), tokenDigest(token))) {
    throw new ExternalApiError(401, "unauthorized", "缺少有效的 Bearer Token。");
  }
}

function tokenDigest(token: string) {
  return createHash("sha256").update(token).digest();
}

function readSearchQuery(url: string): ExternalSearchQuery {
  const params = new URL(url).searchParams;
  const q = params.get("q")?.trim();
  const page = Number(params.get("page") ?? "1");
  if (!q || !Number.isSafeInteger(page) || page < 1) {
    throw new ExternalApiError(400, "invalid_query", "需要搜索关键词 q，page 必须为正整数。");
  }
  return { q, page, category: params.get("category")?.trim() || null };
}

async function readSubmission(request: Request): Promise<ExternalSubmission> {
  let data: FormData;
  try {
    data = await request.formData();
  } catch {
    throw new ExternalApiError(400, "invalid_form", "请提交 multipart/form-data 表单。");
  }
  const category = readRequiredText(data, "category");
  const name = readRequiredText(data, "name");
  const tags = data.get("tags");
  const file = data.get("file");
  if (!(file instanceof File) || file.size === 0) {
    throw new ExternalApiError(400, "missing_file", "缺少非空图片文件。");
  }
  if (!matchesImageType(file.name, file.type)) {
    throw new ExternalApiError(415, "unsupported_image", "仅支持 PNG / JPG / GIF / WebP。");
  }
  if (file.size > MAX_SIZE_BYTES) throw new ExternalApiError(413, "file_too_large", "图片不能超过 8 MB。");
  return { category, name, tags: typeof tags === "string" ? tags : "", file };
}

async function readPresignInput(request: Request): Promise<ExternalPresignInput> {
  const body = await readJsonObject(request);
  const category = readJsonText(body.category, "category");
  const fileName = readJsonText(body.fileName, "fileName");
  const contentType = readJsonText(body.contentType, "contentType").toLowerCase();
  const size = body.size;
  if (typeof size !== "number" || !Number.isSafeInteger(size) || size < 1) {
    throw new ExternalApiError(400, "invalid_size", "size 必须为正整数。");
  }
  if (!matchesImageType(fileName, contentType)) {
    throw new ExternalApiError(415, "unsupported_image", "仅支持 PNG / JPG / GIF / WebP。");
  }
  if (size > MAX_SIZE_BYTES) throw new ExternalApiError(413, "file_too_large", "图片不能超过 8 MB。");
  const hash = readJsonText(body.hash, "hash").toLowerCase();
  if (!/^[a-f0-9]{16}$/.test(hash)) {
    throw new ExternalApiError(400, "invalid_hash", "hash 必须是图片 SHA-256 的前 16 位小写十六进制值。");
  }
  return { category, fileName, contentType, size, hash };
}

async function readCompletionInput(request: Request): Promise<ExternalCompletionInput> {
  const body = await readJsonObject(request);
  const category = readJsonText(body.category, "category");
  const fileName = readJsonText(body.fileName, "fileName");
  const key = readJsonText(body.key, "key");
  const name = readJsonText(body.name, "name");
  const hash = readJsonText(body.hash, "hash").toLowerCase();
  if (!matchesExternalUploadKey(key, fileName, hash)) {
    throw new ExternalApiError(400, "invalid_upload_key", "上传 key 必须是本 API 签发且扩展名匹配的临时对象。");
  }
  return {
    category,
    fileName,
    key,
    name,
    tags: typeof body.tags === "string" ? body.tags : "",
    hash,
  };
}

async function readJsonObject(request: Request): Promise<Record<string, unknown>> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    throw new ExternalApiError(400, "invalid_json", "请求内容必须是 JSON。");
  }
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    throw new ExternalApiError(400, "invalid_json", "请求内容必须是 JSON 对象。");
  }
  return body as Record<string, unknown>;
}

function readJsonText(value: unknown, key: string): string {
  if (typeof value !== "string" || !value.trim()) {
    throw new ExternalApiError(400, "missing_field", `缺少字段 ${key}。`);
  }
  return value.trim();
}

function readRequiredText(data: FormData, key: string) {
  const value = data.get(key);
  if (typeof value === "string" && value.trim()) return value.trim();
  throw new ExternalApiError(400, "missing_field", `缺少字段 ${key}。`);
}

function json(body: unknown, status = 200, headers?: Record<string, string>) {
  return Response.json(body, { status, headers: { "Cache-Control": "private, no-store", ...headers } });
}
