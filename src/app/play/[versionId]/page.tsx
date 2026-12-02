import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { db, ensureDbReady } from "@/db";
import { workVersions } from "@/db/schema";
import { PlayWorkspace } from "@/components/player/PlayWorkspace";

export const dynamic = "force-dynamic";

export default async function PlayVersionPage({
  params,
  searchParams,
}: {
  params: Promise<{ versionId: string }>;
  searchParams: Promise<{ review?: string | string[] }>;
}) {
  await ensureDbReady();
  const { versionId } = await params;

  const [version] = await db
    .select()
    .from(workVersions)
    .where(eq(workVersions.id, versionId))
    .limit(1);

  if (!version) {
    notFound();
  }

  const allVersions = await db
    .select({
      id: workVersions.id,
      versionNumber: workVersions.versionNumber,
      label: workVersions.label,
      changeSummary: workVersions.changeSummary,
    })
    .from(workVersions)
    .where(eq(workVersions.workId, version.workId))
    .orderBy(workVersions.versionNumber);

  const reviewMode = (await searchParams).review === "1";

  return (
    <PlayWorkspace
      reviewMode={reviewMode}
      initialVersionId={version.id}
      workId={version.workId}
      versions={allVersions}
    />
  );
}
