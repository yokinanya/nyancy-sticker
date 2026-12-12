import sharp from "sharp";

const FRAME_SIZE = 32;
const CHANNELS = 3;
const FRAME_BYTES = FRAME_SIZE * FRAME_SIZE * CHANNELS;
const TILE_SIZE = 4;
const TILE_BYTES = TILE_SIZE * TILE_SIZE * CHANNELS;
const MAX_SAMPLE_FRAMES = 8;
const GLOBAL_MEAN_LIMIT = 10;
const LOCAL_MEAN_LIMIT = 20;
const ANIMATED_LOCAL_MEAN_LIMIT = 48;

export async function generateVisualHashV3(buffer: Buffer): Promise<string> {
  const image = sharp(buffer, { animated: true });
  const { pages = 1 } = await image.metadata();
  const { data, info } = await image
    .resize(FRAME_SIZE, FRAME_SIZE, { fit: "contain", background: "#fff" })
    .flatten({ background: "#fff" })
    .toColourspace("srgb")
    .raw()
    .toBuffer({ resolveWithObject: true });

  if (info.width !== FRAME_SIZE || info.channels !== CHANNELS || data.length !== FRAME_BYTES * pages) {
    throw new Error("无法生成视觉指纹：采样帧尺寸异常。");
  }

  const count = Math.min(pages, MAX_SAMPLE_FRAMES);
  return Array.from({ length: count }, (_, index) => {
    const page = count === 1 ? 0 : Math.round(index * (pages - 1) / (count - 1));
    return data.subarray(page * FRAME_BYTES, (page + 1) * FRAME_BYTES).toString("base64url");
  }).join(".");
}

export function parseVisualHashV3(value: string): readonly Buffer[] {
  const frames = value.split(".");
  if (frames.length > MAX_SAMPLE_FRAMES) throw new Error("视觉指纹的采样帧过多。");
  return frames.map((frame) => {
    const decoded = Buffer.from(frame, "base64url");
    if (decoded.length !== FRAME_BYTES || decoded.toString("base64url") !== frame) {
      throw new Error("视觉指纹的采样帧内容无效。");
    }
    return decoded;
  });
}

export function matchVisualFrames(left: readonly Buffer[], right: readonly Buffer[]): boolean {
  const localLimit = left.length > 1 || right.length > 1 ? ANIMATED_LOCAL_MEAN_LIMIT : LOCAL_MEAN_LIMIT;
  return framesCover(left, right, localLimit) && framesCover(right, left, localLimit);
}

function framesCover(source: readonly Buffer[], candidates: readonly Buffer[], localLimit: number) {
  return source.every((frame) => candidates.some((candidate) => framesMatch(frame, candidate, localLimit)));
}

function framesMatch(left: Buffer, right: Buffer, localLimit: number) {
  let total = 0;
  for (let y = 0; y < FRAME_SIZE; y += TILE_SIZE) {
    for (let x = 0; x < FRAME_SIZE; x += TILE_SIZE) {
      const diff = tileDistance(left, right, y * FRAME_SIZE + x);
      if (diff > localLimit * TILE_BYTES) return false;
      total += diff;
    }
  }
  return total <= GLOBAL_MEAN_LIMIT * FRAME_BYTES;
}

function tileDistance(left: Buffer, right: Buffer, startPixel: number) {
  let diff = 0;
  for (let row = 0; row < TILE_SIZE; row += 1) {
    const start = (startPixel + row * FRAME_SIZE) * CHANNELS;
    for (let byte = start; byte < start + TILE_SIZE * CHANNELS; byte += 1) {
      diff += Math.abs(left[byte] - right[byte]);
    }
  }
  return diff;
}
