import { NextResponse } from "next/server";
import { asc, eq } from "drizzle-orm";
import { db, ensureDbReady } from "@/db";
import { playSessions, sessionMessages, workVersions } from "@/db/schema";
import { executeWorkAction } from "@/lib/engine/runtime";
import { type StateValue, type WorkDocument } from "@/lib/schema/work";
import { createId } from "@/lib/utils";

export async function POST(
  req: Request,
  context: { params: Promise<{ sessionId: string }> }
) {
  await ensureDbReady();
  const { sessionId } = await context.params;
  const body = await req.json().catch(() => ({}));
  const actionId = typeof body.actionId === "string" ? body.actionId : "";

  const [session] = await db
    .select()
    .from(playSessions)
    .where(eq(playSessions.id, sessionId))
    .limit(1);

  if (!session) {
    return NextResponse.json({ error: "游玩会话不存在" }, { status: 404 });
  }

  const [version] = await db
    .select()
    .from(workVersions)
    .where(eq(workVersions.id, session.versionId))
    .limit(1);

  if (!version) {
    return NextResponse.json({ error: "作品版本不存在" }, { status: 404 });
  }

  const doc = JSON.parse(version.documentJson) as WorkDocument;
  const currentState = JSON.parse(session.stateJson) as Record<string, StateValue>;

  const outcome = executeWorkAction({
    work: doc,
    actionId,
    currentPageId: session.currentPageId,
    currentState,
  });

  if (!outcome.ok) {
    return NextResponse.json({ error: outcome.error, outcome }, { status: 400 });
  }

  const now = new Date();
  const timeLabel = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;

  await db
    .update(playSessions)
    .set({
      currentPageId: outcome.nextPageId,
      stateJson: JSON.stringify(outcome.nextState),
      updatedAt: now.toISOString(),
    })
    .where(eq(playSessions.id, sessionId));

  for (let i = 0; i < outcome.systemEvents.length; i++) {
    await db.insert(sessionMessages).values({
      id: createId(`evt_${i}`),
      sessionId,
      sender: "system",
      content: outcome.systemEvents[i],
      pageId: session.currentPageId,
      timestampLabel: timeLabel,
      createdAt: new Date(now.getTime() + i * 5).toISOString(),
    });
  }

  const messages = await db
    .select()
    .from(sessionMessages)
    .where(eq(sessionMessages.sessionId, sessionId))
    .orderBy(asc(sessionMessages.createdAt));

  return NextResponse.json({
    outcome,
    session: {
      ...session,
      currentPageId: outcome.nextPageId,
      state: outcome.nextState,
      updatedAt: now.toISOString(),
    },
    messages,
  });
}
