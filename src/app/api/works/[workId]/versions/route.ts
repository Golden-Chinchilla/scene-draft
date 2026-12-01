import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { db, ensureDbReady } from "@/db";
import { workDrafts, works, workVersions } from "@/db/schema";
import { createId } from "@/lib/utils";

export async function POST(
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

  const existingVersions = await db
    .select()
    .from(workVersions)
    .where(eq(workVersions.workId, workId))
    .orderBy(desc(workVersions.versionNumber));

  const nextVersionNumber = (existingVersions[0]?.versionNumber ?? 0) + 1;
  const versionId = createId(`ver_v${nextVersionNumber}`);
  const now = new Date().toISOString();
  const label =
    typeof body.label === "string" && body.label.trim().length > 0
      ? body.label.trim()
      : `v${nextVersionNumber} · 快照版本`;
  const changeSummary =
    typeof body.changeSummary === "string" ? body.changeSummary.trim() : "手动发布可玩版本快照";

  await db.insert(workVersions).values({
    id: versionId,
    workId,
    versionNumber: nextVersionNumber,
    label,
    changeSummary,
    documentJson: draft.documentJson,
    createdAt: now,
  });

  await db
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
        document: JSON.parse(draft.documentJson),
        createdAt: now,
      },
    },
    { status: 201 }
  );
}
