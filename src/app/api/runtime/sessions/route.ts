import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db, ensureDbReady, withDbTransaction } from "@/db";
import { playSessions, sessionMessages, workVersions } from "@/db/schema";
import { getInitialWorkState } from "@/lib/engine/runtime";
import { type WorkDocument } from "@/lib/schema/work";
import { createId } from "@/lib/utils";

export async function POST(req: Request) {
  await ensureDbReady();
  const body = (await req.json().catch(() => null)) ?? {};
  const versionId = typeof body.versionId === "string" ? body.versionId : "";

  if (!versionId) {
    return NextResponse.json({ error: "请提供 versionId" }, { status: 400 });
  }

  const [version] = await db
    .select()
    .from(workVersions)
    .where(eq(workVersions.id, versionId))
    .limit(1);

  if (!version) {
    return NextResponse.json({ error: "指定版本不存在" }, { status: 404 });
  }

  const doc = JSON.parse(version.documentJson) as WorkDocument;
  const sessionId = createId("sess");
  const startedAt = Date.now();
  const now = new Date(startedAt).toISOString();
  const state = getInitialWorkState(doc);

  const initialMessages = doc.opening.messages.map((m, idx) => ({
    id: createId(`msg_${idx}`),
    sessionId,
    sender: m.sender,
    content: m.content,
    pageId: doc.opening.initialPageId,
    timestampLabel: m.timestampLabel,
    createdAt: new Date(startedAt - doc.opening.messages.length + idx).toISOString(),
  }));

  const inserted = await withDbTransaction(async (tx) => {
    const [existing] = await tx.select({ id: workVersions.id }).from(workVersions)
      .where(eq(workVersions.id, version.id)).limit(1);
    if (!existing) return false;
    await tx.insert(playSessions).values({
      id: sessionId,
      workId: version.workId,
      versionId: version.id,
      currentPageId: doc.opening.initialPageId,
      stateJson: JSON.stringify(state),
      createdAt: now,
      updatedAt: now,
    });
    if (initialMessages.length > 0) await tx.insert(sessionMessages).values(initialMessages);
    return true;
  });
  if (!inserted) {
    return NextResponse.json({ error: "指定版本不存在" }, { status: 404 });
  }

  return NextResponse.json(
    {
      session: {
        id: sessionId,
        workId: version.workId,
        versionId: version.id,
        currentPageId: doc.opening.initialPageId,
        state,
        createdAt: now,
        updatedAt: now,
      },
      workVersion: {
        id: version.id,
        versionNumber: version.versionNumber,
        label: version.label,
        changeSummary: version.changeSummary,
        document: doc,
      },
      messages: initialMessages,
      turnTraces: [],
    },
    { status: 201 }
  );
}
