import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { db, ensureDbReady, withDbWrite } from "@/db";
import { agentProposals, workDrafts, works, workVersions } from "@/db/schema";
import { validateAndPreviewPatch } from "@/lib/engine/patch";
import { type AgentProposalPayload } from "@/lib/schema/patch";
import { type WorkDocument } from "@/lib/schema/work";
import { createId } from "@/lib/utils";

export async function POST(
  req: Request,
  context: { params: Promise<{ workId: string; proposalId: string }> }
) {
  await ensureDbReady();
  const { workId, proposalId } = await context.params;
  const body = (await req.json().catch(() => null)) ?? {};
  const publishVersion = body.publishVersion !== false;

  return withDbWrite(() => db.transaction(async (tx) => {
    const [proposal] = await tx
      .select()
      .from(agentProposals)
      .where(eq(agentProposals.id, proposalId))
      .limit(1);

    if (!proposal || proposal.workId !== workId) {
      return NextResponse.json({ error: "提案不存在" }, { status: 404 });
    }

    if (proposal.status !== "pending" && proposal.status !== "failed") {
      return NextResponse.json({ error: "该提案已处理，无法应用" }, { status: 409 });
    }

    const [draft] = await tx
      .select()
      .from(workDrafts)
      .where(eq(workDrafts.workId, workId))
      .limit(1);

    if (!draft) {
      return NextResponse.json({ error: "作品草稿不存在" }, { status: 404 });
    }

    const currentDoc = JSON.parse(draft.documentJson) as WorkDocument;
    const payload = JSON.parse(proposal.payloadJson) as AgentProposalPayload;

    // Re-validate against LIVE draft revision & document before committing
    const validation = validateAndPreviewPatch({
      currentDoc,
      currentRevision: draft.revision,
      baseDraftRevision: proposal.baseDraftRevision,
      operations: payload.operations,
    });

    if (!validation.valid || !validation.previewDocument) {
      const errorMessage = validation.issues.map((i) => `[${i.code}] ${i.message}`).join(" | ");
      await tx
        .update(agentProposals)
        .set({
          status: "failed",
          validationJson: JSON.stringify(validation),
          errorMessage,
        })
        .where(eq(agentProposals.id, proposalId));

      return NextResponse.json(
        {
          error: "修改提案校验未通过，已阻断写入。当前草稿与已发布可玩版本保持不变。",
          validation,
        },
        { status: 409 }
      );
    }

    const document = validation.previewDocument;
    const now = new Date().toISOString();
    const nextRevision = draft.revision + 1;
    const nextDocJson = JSON.stringify(document);

    await tx
      .update(workDrafts)
      .set({
        revision: nextRevision,
        documentJson: nextDocJson,
        updatedAt: now,
      })
      .where(eq(workDrafts.workId, workId));

    let publishedVersion = null;
    if (publishVersion) {
      const existingVersions = await tx
        .select()
        .from(workVersions)
        .where(eq(workVersions.workId, workId))
        .orderBy(desc(workVersions.versionNumber))
        .limit(1);

      const nextVerNum = (existingVersions[0]?.versionNumber ?? 0) + 1;
      const versionId = createId(`ver_v${nextVerNum}`);
      const label =
        typeof body.versionLabel === "string" && body.versionLabel.trim().length > 0
          ? body.versionLabel.trim()
          : `v${nextVerNum} · ${payload.summary.slice(0, 18)}`;

      await tx.insert(workVersions).values({
        id: versionId,
        workId,
        versionNumber: nextVerNum,
        label,
        changeSummary: payload.summary,
        documentJson: nextDocJson,
        createdAt: now,
      });

      publishedVersion = {
        id: versionId,
        workId,
        versionNumber: nextVerNum,
        label,
        changeSummary: payload.summary,
        document,
        createdAt: now,
      };
    }

    await tx
      .update(works)
      .set({
        title: document.meta.title,
        description: document.meta.description,
        activeDraftRevision: nextRevision,
        latestVersionId: publishedVersion?.id,
        updatedAt: now,
      })
      .where(eq(works.id, workId));

    await tx
      .update(agentProposals)
      .set({
        status: "applied",
        validationJson: JSON.stringify(validation),
        errorMessage: null,
        appliedAt: now,
      })
      .where(eq(agentProposals.id, proposalId));

    return NextResponse.json({
      ok: true,
      draft: {
        workId,
        revision: nextRevision,
        document,
        updatedAt: now,
      },
      publishedVersion,
    });
  }));
}
