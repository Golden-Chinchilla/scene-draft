import { NextResponse } from "next/server";
import { and, desc, eq, inArray } from "drizzle-orm";
import { db, ensureDbReady, withDbTransaction } from "@/db";
import {
  agentProposals, playSessions, sessionMemories, sessionMessages, sessionTurnTraces,
  workDrafts, workOwners, works, workVersions,
} from "@/db/schema";
import { DEFAULT_WORK_ID } from "@/db/seed-data";
import { hashWorkOwner, readWorkOwnerToken } from "@/lib/work-owner";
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


export async function DELETE(
  _req: Request,
  context: { params: Promise<{ workId: string }> }
) {
  await ensureDbReady();
  const { workId } = await context.params;
  const owner = await readWorkOwnerToken();
  if (!owner || workId === DEFAULT_WORK_ID) {
    return NextResponse.json({ error: "当前浏览器无法删除这部作品。" }, { status: 403 });
  }
  const tokenHash = await hashWorkOwner(owner);

  return withDbTransaction(async (tx) => {
    const [claim] = await tx.select({ workId: workOwners.workId }).from(workOwners)
      .where(and(eq(workOwners.workId, workId), eq(workOwners.tokenHash, tokenHash))).limit(1);
    if (!claim) {
      return NextResponse.json({ error: "当前浏览器无法删除这部作品。" }, { status: 403 });
    }

    const sessions = tx.select({ id: playSessions.id }).from(playSessions).where(eq(playSessions.workId, workId));
    await tx.delete(sessionTurnTraces).where(inArray(sessionTurnTraces.sessionId, sessions));
    await tx.delete(sessionMemories).where(inArray(sessionMemories.sessionId, sessions));
    await tx.delete(sessionMessages).where(inArray(sessionMessages.sessionId, sessions));
    await tx.delete(playSessions).where(eq(playSessions.workId, workId));
    await tx.delete(agentProposals).where(eq(agentProposals.workId, workId));
    await tx.delete(workVersions).where(eq(workVersions.workId, workId));
    await tx.delete(workDrafts).where(eq(workDrafts.workId, workId));
    await tx.delete(workOwners).where(eq(workOwners.workId, workId));
    await tx.delete(works).where(eq(works.id, workId));
    return new NextResponse(null, { status: 204 });
  });
}
