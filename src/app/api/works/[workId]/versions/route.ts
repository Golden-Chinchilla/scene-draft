import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { db, ensureDbReady, withDbWrite } from "@/db";
import { workDrafts, works, workVersions } from "@/db/schema";
import { validateWorkDocument } from "@/lib/engine/patch";
import { createId } from "@/lib/utils";

export async function POST(
  req: Request,
  context: { params: Promise<{ workId: string }> }
) {
  await ensureDbReady();
  const { workId } = await context.params;
  const body = (await req.json().catch(() => null)) ?? {};

  return withDbWrite(() => db.transaction(async (tx) => {
    const [draft] = await tx
      .select()
      .from(workDrafts)
      .where(eq(workDrafts.workId, workId))
      .limit(1);

    if (!draft) {
      return NextResponse.json({ error: "作品草稿不存在" }, { status: 404 });
    }

    if (body.revision !== undefined && body.revision !== draft.revision) {
      return NextResponse.json({ error: "草稿已更新，请刷新后重试。" }, { status: 409 });
    }

    const { document, issues } = validateWorkDocument(JSON.parse(draft.documentJson));
    if (!document) {
      return NextResponse.json({ error: "作品校验失败", issues }, { status: 400 });
    }

    const existingVersions = await tx
      .select()
      .from(workVersions)
      .where(eq(workVersions.workId, workId))
      .orderBy(desc(workVersions.versionNumber))
      .limit(1);

    const nextVersionNumber = (existingVersions[0]?.versionNumber ?? 0) + 1;
    const versionId = createId(`ver_v${nextVersionNumber}`);
    const now = new Date().toISOString();
    const label =
      typeof body.label === "string" && body.label.trim().length > 0
        ? body.label.trim()
        : `v${nextVersionNumber} · 快照版本`;
    const changeSummary =
      typeof body.changeSummary === "string" ? body.changeSummary.trim() : "手动发布可玩版本快照";

    await tx.insert(workVersions).values({
      id: versionId,
      workId,
      versionNumber: nextVersionNumber,
      label,
      changeSummary,
      documentJson: JSON.stringify(document),
      createdAt: now,
    });

    await tx
      .update(works)
      .set({
        latestVersionId: versionId,
        updatedAt: now,
      })
      .where(eq(works.id, workId));

    return NextResponse.json(
      {
        version: {
          id: versionId,
          workId,
          versionNumber: nextVersionNumber,
          label,
          changeSummary,
          document,
          createdAt: now,
        },
      },
      { status: 201 }
    );
  }));
}
