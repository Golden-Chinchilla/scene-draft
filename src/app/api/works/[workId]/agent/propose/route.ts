import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db, ensureDbReady, withDbTransaction } from "@/db";
import { agentProposals, workDrafts } from "@/db/schema";
import { DEFAULT_WORK_ID } from "@/db/seed-data";
import { generateAgentProposal, type SimulateFailureMode } from "@/lib/engine/agent";
import { validateAndPreviewPatch } from "@/lib/engine/patch";
import { type WorkDocument } from "@/lib/schema/work";
import { createId } from "@/lib/utils";

export async function POST(
  req: Request,
  context: { params: Promise<{ workId: string }> }
) {
  await ensureDbReady();
  const { workId } = await context.params;
  const body = (await req.json().catch(() => null)) ?? {};

  const instruction = typeof body.instruction === "string" ? body.instruction.trim() : "";
  const demoWork = workId === DEFAULT_WORK_ID;
  const simulateFailure: SimulateFailureMode =
    demoWork && (body.simulateFailure === "missing_action" || body.simulateFailure === "stale_draft")
      ? body.simulateFailure
      : "none";

  if (!instruction && simulateFailure === "none") {
    return NextResponse.json({ error: "请输入修改指令" }, { status: 400 });
  }

  const [draft] = await db
    .select()
    .from(workDrafts)
    .where(eq(workDrafts.workId, workId))
    .limit(1);

  if (!draft) {
    return NextResponse.json({ error: "作品草稿不存在" }, { status: 404 });
  }

  const currentDoc = JSON.parse(draft.documentJson) as WorkDocument;
  const effectiveInstruction =
    instruction ||
    (simulateFailure === "missing_action"
      ? "演示引用不存在动作的非法修改"
      : "演示草稿版本冲突（stale draft）");

  const generated = await generateAgentProposal({
    doc: currentDoc,
    instruction: effectiveInstruction,
    simulateFailure,
    demoWork,
  });

  if (!generated) {
    return NextResponse.json(
      { error: "AI 助手暂时无法生成这项修改，请稍后重试。" },
      { status: 503 }
    );
  }

  // For stale_draft simulation, intentionally bind baseDraftRevision to an older revision
  const baseDraftRevision =
    simulateFailure === "stale_draft" ? Math.max(0, draft.revision - 1) : draft.revision;

  const validation = validateAndPreviewPatch({
    currentDoc,
    currentRevision: draft.revision,
    baseDraftRevision,
    operations: generated.payload.operations,
  });

  const proposalId = createId("prop");
  const now = new Date().toISOString();

  const inserted = await withDbTransaction(async (tx) => {
    const [existing] = await tx.select({ id: workDrafts.workId }).from(workDrafts)
      .where(eq(workDrafts.workId, workId)).limit(1);
    if (!existing) return false;
    await tx.insert(agentProposals).values({
      id: proposalId,
      workId,
      instruction: effectiveInstruction,
      baseDraftRevision,
      status: "pending",
      payloadJson: JSON.stringify(generated.payload),
      validationJson: JSON.stringify(validation),
      errorMessage: validation.valid ? null : validation.issues.map((i) => i.message).join("; "),
      createdAt: now,
    });
    return true;
  });
  if (!inserted) {
    return NextResponse.json({ error: "作品草稿不存在" }, { status: 404 });
  }

  return NextResponse.json({
    proposal: {
      id: proposalId,
      workId,
      instruction: effectiveInstruction,
      baseDraftRevision,
      status: "pending",
      payload: generated.payload,
      validation,
      mode: generated.mode,
      modelUsed: generated.modelUsed,
      createdAt: now,
    },
  });
}
