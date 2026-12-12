import { DuplicateReviewList } from "@/app/admin/duplicates/duplicate-list";
import { requireEditor } from "@/lib/auth-helpers";
import { countMissingDetailFingerprints, listDuplicateGroups } from "@/lib/queries/similar-stickers";

export async function DuplicatesPanel() {
  await requireEditor();
  const [groups, missing] = await Promise.all([listDuplicateGroups(), countMissingDetailFingerprints()]);
  return (
    <div className="flex flex-col gap-3">
      {missing > 0 && <p className="text-sm text-default-600">有 {missing} 张贴纸待补算细节指纹，暂按旧指纹比对。</p>}
      <DuplicateResults groups={groups} />
    </div>
  );
}

function DuplicateResults({ groups }: { groups: Awaited<ReturnType<typeof listDuplicateGroups>> }) {
  if (groups.length === 0) {
    return (
      <p className="rounded-lg border border-default-200 bg-content1 p-6 text-center text-sm text-default-500">
        当前没有疑似重复的 active 贴纸。
      </p>
    );
  }
  return <DuplicateReviewList groups={groups} />;
}
