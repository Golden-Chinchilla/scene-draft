import { NextResponse, type NextRequest } from "next/server";
import { desc, eq } from "drizzle-orm";
import { db, ensureDbReady, withDbWrite } from "@/db";
import { workDrafts, workOwners, works, workVersions } from "@/db/schema";
import { createWorkDocument } from "@/lib/engine/create-work";
import { resolveLlmConfig } from "@/lib/llm/client";
import { createId } from "@/lib/utils";
import { hashWorkOwner, readWorkOwnerToken, WORK_OWNER_COOKIE } from "@/lib/work-owner";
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

export async function POST(req: NextRequest) {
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
  const existingOwnerToken = await readWorkOwnerToken();
  const ownerToken = existingOwnerToken ?? crypto.randomUUID();
  const tokenHash = await hashWorkOwner(ownerToken);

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
    db.insert(workOwners).values({ workId, tokenHash }),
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
  const response = NextResponse.json({ work: created[0], versionId }, { status: 201 });
  response.cookies.set(WORK_OWNER_COOKIE, ownerToken, {
    httpOnly: true,
    sameSite: "strict",
    secure: req.nextUrl.protocol === "https:",
    maxAge: 60 * 60 * 24 * 365,
    path: "/",
  });
  return response;
}
