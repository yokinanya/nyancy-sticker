import { Suspense } from "react";
import { SubmissionsPanel } from "../panels/submissions-panel";
import { AdminPanelLoading } from "../panel-loading";

interface Props {
  readonly searchParams: Promise<{ source?: string | string[] }>;
}

export default function SubmissionsPage({ searchParams }: Props) {
  return (
    <Suspense fallback={<AdminPanelLoading tab="submissions" />}>
      <SubmissionsContent searchParams={searchParams} />
    </Suspense>
  );
}

async function SubmissionsContent({ searchParams }: Props) {
  const { source } = await searchParams;
  return <SubmissionsPanel source={typeof source === "string" ? source : ""} />;
}
