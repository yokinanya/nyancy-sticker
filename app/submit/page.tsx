import { requireUser } from "@/lib/auth-helpers";
import { listCachedCategories } from "@/lib/queries/categories";
import { listCachedCharactersWithCounts } from "@/lib/queries/characters";
import { BatchUploadForm } from "@/components/batch-upload-form";
import "./submit.css";

export const metadata = { title: "投稿表情包" };

export default async function SubmitPage() {
  await requireUser();
  const [categories, characters] = await Promise.all([
    listCachedCategories(),
    listCachedCharactersWithCounts(),
  ]);
  return (
    <div className="motion-page page-shell flex max-w-3xl flex-col gap-5">
      <section className="surface p-5 sm:p-6">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">投稿表情包</h1>
        <p className="mt-1.5 text-sm leading-relaxed text-muted">
          选择角色和子分类后拖入图片即可批量投稿，系统会自动查重并逐张进入审核队列。
        </p>
      </section>
      <BatchUploadForm
        categories={categories}
        characters={characters}
        endpoint="/api/submit"
        submitLabel="开始上传"
        allowCreateSubcategory
      />
    </div>
  );
}
