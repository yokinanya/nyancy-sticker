import { createHmac, timingSafeEqual } from "node:crypto";
import { extOfName } from "./image-shared";

interface UploadIdentity {
  readonly category: string;
  readonly fileName: string;
  readonly hash: string;
  readonly userId: string;
}

interface UploadKeyInput extends UploadIdentity {
  readonly requestId?: string;
}

const EXTERNAL_UPLOAD_KEY_PATTERN =
  /^tmp\/uploads\/external\/([^/]+)\/([a-f0-9]{16})-([a-f0-9-]{36})-([a-f0-9]{32})\.(png|gif|webp|jpg|jpeg)$/;

export function issueExternalUploadKey(input: UploadKeyInput, secret: string): string {
  const extension = extOfName(input.fileName);
  if (!extension || !/^[a-f0-9]{16}$/.test(input.hash)) {
    throw new Error("外部上传签发参数无效。");
  }
  const requestId = input.requestId ?? crypto.randomUUID();
  if (!/^[a-f0-9-]{36}$/.test(requestId)) throw new Error("外部上传 request id 无效。");
  const signature = signatureFor(input, requestId, secret);
  return `tmp/uploads/external/${encodeURIComponent(input.userId)}/${input.hash}-${requestId}-${signature}.${extension}`;
}

export function matchesExternalUploadKey(key: string, fileName: string, hash: string): boolean {
  const match = EXTERNAL_UPLOAD_KEY_PATTERN.exec(key);
  return Boolean(match && match[2] === hash && match[5] === extOfName(fileName));
}

export function validateExternalUploadKey(key: string, input: UploadIdentity, secret: string): boolean {
  const match = EXTERNAL_UPLOAD_KEY_PATTERN.exec(key);
  if (!match || match[1] !== encodeURIComponent(input.userId)) return false;
  if (!matchesExternalUploadKey(key, input.fileName, input.hash)) return false;

  const expected = Buffer.from(signatureFor(input, match[3], secret), "hex");
  const actual = Buffer.from(match[4], "hex");
  return timingSafeEqual(expected, actual);
}

function signatureFor(input: UploadIdentity, requestId: string, secret: string): string {
  return createHmac("sha256", secret)
    .update([input.userId, input.category, input.fileName, input.hash, requestId].join("\0"))
    .digest("hex")
    .slice(0, 32);
}
