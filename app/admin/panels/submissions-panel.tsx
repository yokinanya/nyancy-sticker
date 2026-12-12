import { and, asc, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { categories, externalApps, stickers, users } from "@/drizzle/schema";
import { listExternalApps } from "@/lib/external-tokens";
import { listCachedCategories } from "@/lib/queries/categories";
import { listCachedAllCharactersWithCounts } from "@/lib/queries/characters";
import { findSimilarStickersForSources } from "@/lib/queries/similar-stickers";
import { SubmissionList } from "@/app/admin/submissions/submission-list";
import type {
  CharacterRef,
  SimilarCandidate,
  SubmissionReviewItem,
} from "@/lib/types";
import type { SimilarSticker } from "@/lib/similarity-groups";
import { requireEditor } from "@/lib/auth-helpers";

export async function SubmissionsPanel({ source }: { readonly source: string }) {
  await requireEditor();
  const [pending, categories, characters, apps] = await Promise.all([
    listPendingSubmissions(source),
    listCachedCategories(),
    listCachedAllCharactersWithCounts(),
    listExternalApps(),
  ]);

  const filter = apps.length > 0 && <SourceFilter apps={apps} source={source} />;
  if (pending.length === 0) {
    return (
      <>
        {filter}
        <p className="rounded-lg border border-default-200 bg-content1 p-6 text-center text-sm text-default-500">
          当前没有待审核投稿。
        </p>
      </>
    );
  }

  const similarById = await findSimilarStickersForSources(pending);
  const submissions = pending.map((submission) =>
    toReviewItem(submission, similarById.get(submission.id) ?? []),
  );
  const characterRefs: CharacterRef[] = characters.map(({ id, name }) => ({ id, name }));
  return (
    <>
      {filter}
      <SubmissionList key={source} submissions={submissions} categories={categories} characters={characterRefs} />
    </>
  );
}

function SourceFilter({ apps, source }: { readonly apps: Awaited<ReturnType<typeof listExternalApps>>; readonly source: string }) {
  return (
    <form className="admin-panel mb-4 flex flex-wrap items-center gap-3 p-3" action="/admin/submissions">
      <label className="flex flex-wrap items-center gap-2 text-sm">
        投稿来源
        <select name="source" defaultValue={source} className="rounded-lg border border-border-subtle bg-default-50 px-3 py-2">
          <option value="">全部来源</option>
          {apps.map(({ id, name }) => <option value={id} key={id}>{name}</option>)}
        </select>
      </label>
      <button type="submit" className="rounded-lg border border-border-subtle px-3 py-2 text-sm">筛选</button>
    </form>
  );
}

function listPendingSubmissions(source: string) {
  return db
    .select({
      id: stickers.id,
      characterId: categories.characterId,
      name: stickers.name,
      previewSrc: stickers.previewSrc,
      width: stickers.width,
      height: stickers.height,
      visualHashV2: stickers.visualHashV2,
      visualHashV3: stickers.visualHashV3,
      categoryId: stickers.categoryId,
      tags: stickers.tags,
      submittedAt: stickers.submittedAt,
      submitterName: users.name,
      submitterLogin: users.githubLogin,
      externalAppName: externalApps.name,
    })
    .from(stickers)
    .innerJoin(categories, eq(stickers.categoryId, categories.id))
    .leftJoin(users, eq(stickers.submittedById, users.id))
    .leftJoin(externalApps, eq(stickers.externalAppId, externalApps.id))
    .where(and(eq(stickers.status, "pending"), source ? eq(stickers.externalAppId, source) : undefined))
    .orderBy(asc(stickers.submittedAt));
}

type PendingSubmission = Awaited<ReturnType<typeof listPendingSubmissions>>[number] & {
  previewSrc: string | null;
};

function toReviewItem(
  submission: PendingSubmission,
  similar: readonly SimilarSticker[],
): SubmissionReviewItem {
  if (!submission.previewSrc) {
    throw new Error(`投稿缺少 previewSrc：${submission.id}，请先运行 pnpm db:backfill-previews。`);
  }
  return {
    id: submission.id,
    name: submission.name,
    previewSrc: submission.previewSrc,
    width: submission.width,
    height: submission.height,
    categoryId: submission.categoryId,
    tags: submission.tags,
    submittedAt: submission.submittedAt.toISOString(),
    submitterName: submission.submitterName,
    submitterLogin: submission.submitterLogin,
    externalAppName: submission.externalAppName,
    similarCandidates: similar.map(toSimilarCandidate),
  };
}

function toSimilarCandidate(candidate: SimilarSticker): SimilarCandidate {
  return {
    id: candidate.id,
    name: candidate.name,
    previewSrc: candidate.previewSrc,
    status: candidate.status,
    distance: candidate.distance,
  };
}
