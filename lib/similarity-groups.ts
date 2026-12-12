import {
  VISUAL_HASH_HEX_LENGTH,
  VISUAL_SIMILAR_SCORE_V2,
  assertVisualHashV2,
  isSimilarFingerprint,
  visualFingerprintDistance,
  type VisualFingerprintDistance,
} from "./visual-hash";
import { matchVisualFrames, parseVisualHashV3 } from "./visual-hash-v3";

const AVERAGE_HASH_START = 0;
const DIFFERENCE_HASH_START = 16;
const PERCEPTUAL_HASH_START = 32;
const MAX_PERCEPTUAL_MATCH_DISTANCE = Math.floor(VISUAL_SIMILAR_SCORE_V2 / 0.55);
const MAX_SCORE_MATCH_DIFFERENCE_DISTANCE = Math.floor(VISUAL_SIMILAR_SCORE_V2 / 0.3);
const PERCEPTUAL_DISTANCE_LIMIT = 10;
const STRONG_PERCEPTUAL_DISTANCE_LIMIT = 2;
const DIFFERENCE_DISTANCE_LIMIT = 12;
const STRONG_AVERAGE_DISTANCE_LIMIT = 4;
const PERCEPTUAL_WEIGHT = 0.55;
const DIFFERENCE_WEIGHT = 0.3;
const AVERAGE_WEIGHT = 0.15;
const NIBBLE_BITS = [0, 1, 1, 2, 1, 2, 2, 3, 1, 2, 2, 3, 2, 3, 3, 4] as const;

export type ActiveStickerStatus = "approved" | "pending";

export interface SimilaritySource {
  id: string;
  characterId: string;
  visualHashV2: string;
  visualHashV3?: string | null;
}

export interface SimilarityCandidateRow extends SimilaritySource {
  name: string;
  previewSrc: string;
  status: ActiveStickerStatus;
}

export interface SimilarityRow extends SimilarityCandidateRow {
  src: string;
  width: number;
  height: number;
  categoryId: string;
  tags: string[];
  submitterLogin: string | null;
  submittedAt: Date;
}

export interface SimilarSticker {
  id: string;
  name: string;
  previewSrc: string;
  status: ActiveStickerStatus;
  distance: number;
  perceptualDistance: number;
}

export interface DuplicateSticker extends Omit<SimilarityRow, "visualHashV2" | "visualHashV3"> {
  nearestDistance: number;
}

export interface DuplicateGroup {
  id: string;
  minDistance: number;
  stickers: DuplicateSticker[];
}

export interface SimilarityOptions {
  ignoredPairs?: ReadonlySet<string>;
}

export function findSimilarRows(
  source: SimilaritySource,
  rows: readonly SimilarityCandidateRow[],
  options: SimilarityOptions = {},
): SimilarSticker[] {
  return findSimilarRowsInGroup(source, rows, { ...options, match: createPairMatcher() });
}

export function findSimilarRowsForSources(
  sources: readonly SimilaritySource[],
  rows: readonly SimilarityCandidateRow[],
  options: SimilarityOptions = {},
): Map<string, SimilarSticker[]> {
  const groupedRows = rowsByCharacter(rows);
  const match = createPairMatcher();
  return new Map(
    sources.map((source) => [
      source.id,
      findSimilarRowsInGroup(source, groupedRows.get(source.characterId) ?? [], { ...options, match }),
    ]),
  );
}

function findSimilarRowsInGroup(
  source: SimilaritySource,
  rows: readonly SimilarityCandidateRow[],
  options: SimilarityOptions & { match: PairMatcher },
): SimilarSticker[] {
  assertVisualHashV2(source.visualHashV2);
  const matches = rows.flatMap((row) => {
    if (row.id === source.id) return [];
    if (row.characterId !== source.characterId) return [];
    if (isIgnoredPair(source.id, row.id, options.ignoredPairs)) return [];
    const distance = options.match(source, row);
    return distance ? [toSimilarSticker(row, distance)] : [];
  });
  return matches.sort(compareSimilarStickers);
}

export function buildDuplicateGroups(
  rows: readonly SimilarityRow[],
  options: SimilarityOptions = {},
): DuplicateGroup[] {
  return [...rowsByCharacter(rows).values()]
    .flatMap((group) => groupDirectMatches(findCharacterMatches(group, options.ignoredPairs)))
    .sort(compareDuplicateGroups);
}

export function similarityPairKey(leftId: string, rightId: string): string {
  const [left, right] = normalizePair(leftId, rightId);
  return `${left}\0${right}`;
}

export function normalizePair(leftId: string, rightId: string): readonly [string, string] {
  if (leftId === rightId) throw new Error("相似关系不能指向同一张贴纸。");
  return leftId < rightId ? [leftId, rightId] : [rightId, leftId];
}

interface DirectMatch {
  readonly left: SimilarityRow;
  readonly right: SimilarityRow;
  readonly key: string;
  readonly score: number;
}

function findCharacterMatches(rows: readonly SimilarityRow[], ignoredPairs: ReadonlySet<string> | undefined) {
  rows.forEach((row) => assertVisualHashV2(row.visualHashV2, `贴纸 ${row.id} visualHashV2`));
  const match = createPairMatcher();
  return rows.flatMap((left, index) => matchingNeighbors(left, rows, { index, ignoredPairs, match }));
}

function matchingNeighbors(
  left: SimilarityRow,
  rows: readonly SimilarityRow[],
  options: { index: number; ignoredPairs: ReadonlySet<string> | undefined; match: PairMatcher },
): DirectMatch[] {
  const matches: DirectMatch[] = [];
  for (let index = options.index + 1; index < rows.length; index += 1) {
    const right = rows[index];
    const key = similarityPairKey(left.id, right.id);
    if (options.ignoredPairs?.has(key)) continue;
    const distance = options.match(left, right);
    if (distance) matches.push({ left, right, key, score: distance.score });
  }
  return matches;
}

type PairMatcher = (left: SimilaritySource, right: SimilaritySource) => VisualFingerprintDistance | null;

function createPairMatcher(): PairMatcher {
  const framesByFingerprint = new Map<string, readonly Buffer[]>();
  function frames(value: string) {
    const cached = framesByFingerprint.get(value);
    if (cached) return cached;
    const parsed = parseVisualHashV3(value);
    framesByFingerprint.set(value, parsed);
    return parsed;
  }

  return (left, right) => {
    if (!mightBeSimilarFingerprint(left.visualHashV2, right.visualHashV2)) return null;
    const distance = visualFingerprintDistance(left.visualHashV2, right.visualHashV2);
    if (!isSimilarFingerprint(distance)) return null;
    if (!left.visualHashV3 || !right.visualHashV3) return distance;
    return matchVisualFrames(frames(left.visualHashV3), frames(right.visualHashV3)) ? distance : null;
  };
}

function rowsByCharacter<T extends SimilaritySource>(rows: readonly T[]): Map<string, T[]> {
  const grouped = new Map<string, T[]>();
  for (const row of rows) {
    const group = grouped.get(row.characterId);
    if (group) group.push(row);
    else grouped.set(row.characterId, [row]);
  }
  return grouped;
}

function isIgnoredPair(
  leftId: string,
  rightId: string,
  ignoredPairs: ReadonlySet<string> | undefined,
): boolean {
  return ignoredPairs?.has(similarityPairKey(leftId, rightId)) ?? false;
}

function mightBeSimilarFingerprint(left: string, right: string): boolean {
  const perceptual = componentDistance(left, right, PERCEPTUAL_HASH_START);
  if (perceptual > MAX_PERCEPTUAL_MATCH_DISTANCE) return false;
  const difference = componentDistance(left, right, DIFFERENCE_HASH_START);
  if (perceptual > STRONG_PERCEPTUAL_DISTANCE_LIMIT && difference > MAX_SCORE_MATCH_DIFFERENCE_DISTANCE) {
    return false;
  }
  const average = componentDistance(left, right, AVERAGE_HASH_START);
  if (perceptual <= PERCEPTUAL_DISTANCE_LIMIT && difference <= DIFFERENCE_DISTANCE_LIMIT) return true;
  if (perceptual <= STRONG_PERCEPTUAL_DISTANCE_LIMIT && average <= STRONG_AVERAGE_DISTANCE_LIMIT) return true;
  const score = perceptual * PERCEPTUAL_WEIGHT + difference * DIFFERENCE_WEIGHT + average * AVERAGE_WEIGHT;
  return score <= VISUAL_SIMILAR_SCORE_V2;
}

function componentDistance(left: string, right: string, start: number): number {
  let distance = 0;
  for (let i = start; i < start + VISUAL_HASH_HEX_LENGTH; i += 1) {
    const diff = Number.parseInt(left[i], 16) ^ Number.parseInt(right[i], 16);
    distance += NIBBLE_BITS[diff];
  }
  return distance;
}

function groupDirectMatches(matches: readonly DirectMatch[]): DuplicateGroup[] {
  const scores = new Map(matches.map(({ key, score }) => [key, score]));
  const groupBySticker = new Map<string, readonly SimilarityRow[]>();
  const ranked = [...matches].sort((a, b) => a.score - b.score || a.key.localeCompare(b.key));
  for (const { left, right } of ranked) {
    const leftGroup = groupBySticker.get(left.id) ?? [left];
    const rightGroup = groupBySticker.get(right.id) ?? [right];
    if (leftGroup === rightGroup || !groupsMatch(leftGroup, rightGroup, scores)) continue;
    const joined = [...leftGroup, ...rightGroup];
    joined.forEach((row) => groupBySticker.set(row.id, joined));
  }

  // Direct matches between groups can still be reviewed individually.
  const groups = [...new Set(groupBySticker.values())].map((group) => toDuplicateGroup(group, scores));
  for (const { left, right } of ranked) {
    if (groupBySticker.get(left.id) !== groupBySticker.get(right.id)) {
      groups.push(toDuplicateGroup([left, right], scores));
    }
  }
  return groups;
}

function groupsMatch(left: readonly SimilarityRow[], right: readonly SimilarityRow[], scores: ReadonlyMap<string, number>) {
  return left.every((a) => right.every((b) => scores.has(similarityPairKey(a.id, b.id))));
}

function toDuplicateGroup(
  rows: readonly SimilarityRow[],
  scores: ReadonlyMap<string, number>,
): DuplicateGroup {
  const stickers = rows.map((row) => toDuplicateSticker(row, nearestInGroup(row, rows, scores)));
  const sorted = stickers.sort(compareDuplicateStickers);
  return {
    id: `duplicate:${sorted.map((row) => row.id).join("+")}`,
    minDistance: Math.min(...sorted.map((row) => row.nearestDistance)),
    stickers: sorted,
  };
}

function toDuplicateSticker(row: SimilarityRow, nearestDistance: number): DuplicateSticker {
  return {
    id: row.id,
    characterId: row.characterId,
    name: row.name,
    status: row.status,
    src: row.src,
    previewSrc: row.previewSrc,
    width: row.width,
    height: row.height,
    categoryId: row.categoryId,
    tags: row.tags,
    submitterLogin: row.submitterLogin,
    submittedAt: row.submittedAt,
    nearestDistance,
  };
}

function toSimilarSticker(
  row: SimilarityCandidateRow,
  distance: VisualFingerprintDistance,
): SimilarSticker {
  return {
    id: row.id,
    name: row.name,
    previewSrc: row.previewSrc,
    status: row.status,
    distance: distance.score,
    perceptualDistance: distance.perceptual,
  };
}

function nearestInGroup(row: SimilarityRow, rows: readonly SimilarityRow[], scores: ReadonlyMap<string, number>) {
  return Math.min(...rows.filter((candidate) => candidate.id !== row.id).map((candidate) => {
    const score = scores.get(similarityPairKey(row.id, candidate.id));
    if (score === undefined) throw new Error("疑似重复组缺少直接匹配。");
    return score;
  }));
}

function compareSimilarStickers(left: SimilarSticker, right: SimilarSticker) {
  return (
    left.distance - right.distance ||
    left.perceptualDistance - right.perceptualDistance ||
    left.name.localeCompare(right.name, "zh-CN") ||
    left.id.localeCompare(right.id)
  );
}

function compareDuplicateGroups(left: DuplicateGroup, right: DuplicateGroup) {
  return left.minDistance - right.minDistance || left.id.localeCompare(right.id);
}

function compareDuplicateStickers(left: DuplicateSticker, right: DuplicateSticker) {
  return (
    left.nearestDistance - right.nearestDistance ||
    statusRank(left.status) - statusRank(right.status) ||
    left.name.localeCompare(right.name, "zh-CN") ||
    left.id.localeCompare(right.id)
  );
}

function statusRank(status: ActiveStickerStatus): number {
  return status === "approved" ? 0 : 1;
}
