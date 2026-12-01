import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db, ensureDbReady } from "@/db";
import { workDrafts, works, workVersions } from "@/db/schema";
import { WorkDocumentSchema } from "@/lib/schema/work";

export async function PUT(
  req: Request,
  context: { params: Promise<{ workId: string }> }
) {
  await ensureDbReady();
  const { workId } = await context.params;
  const body = await req.json().catch(() => ({}));

  const [draft] = await db
    .select()
    .from(workDrafts)
    .where(eq(workDrafts.workId, workId))
    .limit(1);

  if (!draft) {
    return NextResponse.json({ error: "作品草稿不存在" }, { status: 404 });
  }

  let nextDoc = body.document;

  // Support loading an immutable historical version into active draft (non-destructive)
  if (typeof body.loadVersionId === "string") {
    const [ver] = await db
      .select()
      .from(workVersions)
      .where(eq(workVersions.id, body.loadVersionId))
      .limit(1);
    if (!ver || ver.workId !== workId) {
      return NextResponse.json({ error: "目标版本不存在" }, { status: 404 });
    }
    nextDoc = JSON.parse(ver.documentJson);
  }

  const parsed = WorkDocumentSchema.safeParse(nextDoc);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "作品数据结构校验失败", issues: parsed.error.issues },
      { status: 400 }
    );
  }

  const now = new Date().toISOString();
  const nextRevision = draft.revision + 1;

  await db
    .update(workDrafts)
    .set({
      revision: nextRevision,
      documentJson: JSON.stringify(parsed.data),
      updatedAt: now,
    })
    .where(eq(workDrafts.workId, workId));

  await db
    .update(works)
    .set({
      title: parsed.data.meta.title,
      description: parsed.data.meta.description,
      activeDraftRevision: nextRevision,
      updatedAt: now,
    })
    .where(eq(works.id, workId));

  return NextResponse.json({
    draft: {
      workId,
      revision: nextRevision,
      document: parsed.data,
      updatedAt: now,
    },
  });
}
