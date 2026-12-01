import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db, ensureDbReady, withDbWrite } from "@/db";
import { workDrafts, works, workVersions } from "@/db/schema";
import { validateWorkDocument } from "@/lib/engine/patch";

export async function PUT(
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
      return NextResponse.json(
        { error: "草稿已更新，请刷新后重试。", code: "STALE_DRAFT" },
        { status: 409 }
      );
    }

    let nextDoc = body.document;

    // Support loading an immutable historical version into active draft (non-destructive)
    if (typeof body.loadVersionId === "string") {
      const [ver] = await tx
        .select()
        .from(workVersions)
        .where(eq(workVersions.id, body.loadVersionId))
        .limit(1);
      if (!ver || ver.workId !== workId) {
        return NextResponse.json({ error: "目标版本不存在" }, { status: 404 });
      }
      nextDoc = JSON.parse(ver.documentJson);
    }

    const { document, issues } = validateWorkDocument(nextDoc);
    if (!document) {
      return NextResponse.json(
        { error: "作品校验失败", issues },
        { status: 400 }
      );
    }

    const now = new Date().toISOString();
    const nextRevision = draft.revision + 1;

    await tx
      .update(workDrafts)
      .set({
        revision: nextRevision,
        documentJson: JSON.stringify(document),
        updatedAt: now,
      })
      .where(eq(workDrafts.workId, workId));

    await tx
      .update(works)
      .set({
        title: document.meta.title,
        description: document.meta.description,
        activeDraftRevision: nextRevision,
        updatedAt: now,
      })
      .where(eq(works.id, workId));

    return NextResponse.json({
      draft: {
        workId,
        revision: nextRevision,
        document,
        updatedAt: now,
      },
    });
  }));
}
