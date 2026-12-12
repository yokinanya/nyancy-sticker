import { ImageValidationError, matchesImageType, MAX_SIZE_BYTES } from "./image-shared";
import type { Sticker } from "./types";
import type { ExternalCredential } from "./external-tokens";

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
  readonly uploadId: string;
  readonly name: string;
  readonly tags: string;
}

export interface ExternalUploadAuthorization {
  readonly uploadId: string;
  readonly uploadUrl: string;
  readonly headers: Readonly<Record<string, string>>;
}

export interface ExternalSubmissionResult {
  readonly id: string;
  readonly status: "pending" | "approved" | "rejected";
}

interface ExternalApiOptions {
  readonly authenticate: (token: string) => Promise<ExternalCredential | null>;
  readonly search: (query: ExternalSearchQuery) => Promise<{ items: readonly Sticker[]; total: number }>;
  readonly submit: (submission: ExternalSubmission, credential: ExternalCredential) => Promise<string>;
  readonly categories: () => Promise<readonly { id: string; name: string; characterId: string; characterName: string }[]>;
  readonly presign: (input: ExternalPresignInput, credential: ExternalCredential) => Promise<ExternalUploadAuthorization>;
  readonly complete: (input: ExternalCompletionInput, credential: ExternalCredential) => Promise<ExternalSubmissionResult & { readonly created: boolean }>;
}

export class ExternalApiError extends Error {
  constructor(readonly status: number, readonly code: string, message: string) {
    super(message);
  }
}

export function duplicateExternalSticker() {
  return new ExternalApiError(409, "duplicate_sticker", "这张图已经存在或已在审核队列里。");
}

export function createExternalStickerApi(options: ExternalApiOptions) {
  const handle = createRequestHandler(options.authenticate);
  return {
    search: (request: Request) => handle(request, "canRead", async () => {
      const query = readSearchQuery(request.url);
      const result = await options.search(query);
      return json({ ...result, page: query.page, pageSize: SEARCH_PAGE_SIZE });
    }),
    submit: (request: Request) => handle(request, "canSubmit", async (credential) => {
      const id = await options.submit(await readSubmission(request), credential);
      return json({ id, status: "pending" }, 201);
    }),
    presign: (request: Request) => handle(request, "canSubmit", async (credential) => {
      return json(await options.presign(await readPresignInput(request), credential));
    }),
    complete: (request: Request) => handle(request, "canSubmit", async (credential) => {
      const { created, ...submission } = await options.complete(await readCompletionInput(request), credential);
      return json(submission, created ? 201 : 200);
    }),
    categories: (request: Request) => handle(request, "canRead", async () => {
      return json({ items: await options.categories() });
    }),
  };
}

function createRequestHandler(authenticate: ExternalApiOptions["authenticate"]) {
  return async function handle(
    request: Request,
    permission: "canRead" | "canSubmit",
    act: (credential: ExternalCredential) => Promise<Response>,
  ) {
    const authorization = request.headers.get("Authorization");
    try {
      const token = /^Bearer (\S+)$/i.exec(authorization ?? "")?.[1];
      const credential = token ? await authenticate(token) : null;
      if (!credential) throw new ExternalApiError(401, "unauthorized", "缺少有效的 Bearer Token。");
      if (!credential[permission]) throw new ExternalApiError(403, "insufficient_scope", "令牌没有此操作的权限。");
      return await act(credential);
    } catch (error) {
      return errorResponse(error);
    }
  };
}

function errorResponse(error: unknown) {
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
  const uploadId = readJsonText(body.uploadId, "uploadId");
  if (!/^[\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/i.test(uploadId)) {
    throw new ExternalApiError(400, "invalid_upload_id", "uploadId 格式错误。");
  }
  return {
    uploadId,
    name: readJsonText(body.name, "name"),
    tags: typeof body.tags === "string" ? body.tags : "",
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
