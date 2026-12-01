import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { db, ensureDbReady } from "@/db";
import { agentProposals, workDrafts, works, workVersions } from "@/db/schema";
import { type WorkDocument } from "@/lib/schema/work";

export async function GET(
  _req: Request,
  context: { params: Promise<{ workId: string }> }
) {
  await ensureDbReady();
  const { workId } = await context.params;

  const [work] = await db.select().from(works).where(eq(works.id, workId)).limit(1);
  if (!work) {
    return NextResponse.json({ error: "作品不存在" }, { status: 404 });
  }

  const [draft] = await db
    .select()
    .from(workDrafts)
    .where(eq(workDrafts.workId, workId))
    .limit(1);

  const versions = await db
    .select()
    .from(workVersions)
    .where(eq(workVersions.workId, workId))
    .orderBy(workVersions.versionNumber);

  const proposals = await db
    .select()
    .from(agentProposals)
    .where(eq(agentProposals.workId, workId))
    .orderBy(desc(agentProposals.createdAt))
    .limit(20);

  return NextResponse.json({
    work,
    draft: draft
      ? {
          workId: draft.workId,
          revision: draft.revision,
          document: JSON.parse(draft.documentJson) as WorkDocument,
          updatedAt: draft.updatedAt,
        }
      : null,
    versions: versions.map((v) => ({
      id: v.id,
      workId: v.workId,
      versionNumber: v.versionNumber,
      label: v.label,
      changeSummary: v.changeSummary,
      document: JSON.parse(v.documentJson) as WorkDocument,
      createdAt: v.createdAt,
    })),
    proposals: proposals.map((p) => ({
      id: p.id,
      workId: p.workId,
      instruction: p.instruction,
      baseDraftRevision: p.baseDraftRevision,
      status: p.status,
      payload: JSON.parse(p.payloadJson),
      validation: JSON.parse(p.validationJson),
      errorMessage: p.errorMessage,
      createdAt: p.createdAt,
      appliedAt: p.appliedAt,
    })),
  });
}
