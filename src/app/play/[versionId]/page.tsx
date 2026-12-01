import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { db, ensureDbReady } from "@/db";
import { workVersions } from "@/db/schema";
import { resolveLlmConfig } from "@/lib/llm/client";
import { PlayWorkspace } from "@/components/player/PlayWorkspace";

export const dynamic = "force-dynamic";

export default async function PlayVersionPage({
  params,
}: {
  params: Promise<{ versionId: string }>;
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

  const llmConfig = resolveLlmConfig();

  return (
    <PlayWorkspace
      initialVersionId={version.id}
      workId={version.workId}
      versions={allVersions}
      serverLlmConfigured={llmConfig.configured}
      serverLlmModel={llmConfig.model}
    />
  );
}
