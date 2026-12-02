import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { db, ensureDbReady, withDbWrite } from "@/db";
import { workDrafts, works, workVersions } from "@/db/schema";
import { createWorkDocument } from "@/lib/engine/create-work";
import { resolveLlmConfig } from "@/lib/llm/client";
import { createId } from "@/lib/utils";
import { z } from "zod";

const CreateWorkBodySchema = z.object({
  title: z.string().trim().min(1).max(60),
  description: z.string().trim().max(300).optional(),
  characterName: z.string().trim().min(1).max(30).optional(),
});

export async function GET() {
  await ensureDbReady();
  const allWorks = await db.select().from(works).orderBy(desc(works.updatedAt));
  const allVersions = await db
    .select({
      id: workVersions.id,
      workId: workVersions.workId,
      versionNumber: workVersions.versionNumber,
      label: workVersions.label,
      changeSummary: workVersions.changeSummary,
      createdAt: workVersions.createdAt,
    })
    .from(workVersions)
    .orderBy(workVersions.versionNumber);

  const llmConfig = resolveLlmConfig();

  return NextResponse.json({
    works: allWorks.map((w) => ({
      ...w,
      versions: allVersions.filter((v) => v.workId === w.id),
    })),
    llmStatus: {
      configured: llmConfig.configured,
      model: llmConfig.model,
      baseURL: llmConfig.baseURL,
    },
  });
}

export async function POST(req: Request) {
  await ensureDbReady();
  const body = (await req.json().catch(() => null)) ?? {};
  const parsed = CreateWorkBodySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "参数校验失败", issues: parsed.error.issues },
      { status: 400 }
    );
  }

  const now = new Date().toISOString();
  const workId = createId("work");
  const versionId = createId("ver");
  const slug = `${workId}-${Math.random().toString(36).slice(2, 6)}`;

  const doc = createWorkDocument(parsed.data);

  await withDbWrite(() => db.batch([
    db.insert(works).values({
      id: workId,
      slug,
      title: doc.meta.title,
      description: doc.meta.description,
      activeDraftRevision: 1,
      latestVersionId: versionId,
      createdAt: now,
      updatedAt: now,
    }),
    db.insert(workDrafts).values({
      workId,
      revision: 1,
      documentJson: JSON.stringify(doc),
      updatedAt: now,
    }),
    db.insert(workVersions).values({
      id: versionId,
      workId,
      versionNumber: 1,
      label: "v1 · 初始版",
      changeSummary: "新建初始可玩作品",
      documentJson: JSON.stringify(doc),
      createdAt: now,
    }),
  ]));

  const created = await db.select().from(works).where(eq(works.id, workId)).limit(1);
  return NextResponse.json({ work: created[0], versionId }, { status: 201 });
}
