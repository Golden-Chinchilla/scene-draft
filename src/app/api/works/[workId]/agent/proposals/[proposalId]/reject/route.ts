import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db, ensureDbReady, withDbWrite } from "@/db";
import { agentProposals } from "@/db/schema";

export async function POST(
  _req: Request,
  context: { params: Promise<{ workId: string; proposalId: string }> }
) {
  await ensureDbReady();
  const { workId, proposalId } = await context.params;

  return withDbWrite(() => db.transaction(async (tx) => {
    const [proposal] = await tx
      .select()
      .from(agentProposals)
      .where(eq(agentProposals.id, proposalId))
      .limit(1);

    if (!proposal || proposal.workId !== workId) {
      return NextResponse.json({ error: "提案不存在" }, { status: 404 });
    }

    if (proposal.status === "applied") {
      return NextResponse.json({ error: "该提案已应用，无法拒绝" }, { status: 409 });
    }

    await tx
      .update(agentProposals)
      .set({ status: "rejected" })
      .where(eq(agentProposals.id, proposalId));

    return NextResponse.json({ ok: true });
  }));
}
