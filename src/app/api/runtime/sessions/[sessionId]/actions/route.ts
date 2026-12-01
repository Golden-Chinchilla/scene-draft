import { NextResponse } from "next/server";
import { asc, desc, eq } from "drizzle-orm";
import { db, ensureDbReady, withDbWrite } from "@/db";
import { playSessions, sessionMessages, workVersions } from "@/db/schema";
import { executeWorkAction } from "@/lib/engine/runtime";
import { evaluateStateCondition } from "@/lib/engine/lorebook";
import { type StateValue, type WorkDocument } from "@/lib/schema/work";
import { createId } from "@/lib/utils";

export async function POST(
  req: Request,
  context: { params: Promise<{ sessionId: string }> }
) {
  await ensureDbReady();
  const { sessionId } = await context.params;
  const body = (await req.json().catch(() => null)) ?? {};
  const actionId = typeof body.actionId === "string" ? body.actionId : "";

  return withDbWrite(() => db.transaction(async (tx) => {
    const [session] = await tx
      .select()
      .from(playSessions)
      .where(eq(playSessions.id, sessionId))
      .limit(1);

    if (!session) {
      return NextResponse.json({ error: "游玩会话不存在" }, { status: 404 });
    }

    const [version] = await tx
      .select()
      .from(workVersions)
      .where(eq(workVersions.id, session.versionId))
      .limit(1);

    if (!version) {
      return NextResponse.json({ error: "作品版本不存在" }, { status: 404 });
    }

    const doc = JSON.parse(version.documentJson) as WorkDocument;
    const currentState = JSON.parse(session.stateJson) as Record<string, StateValue>;
    const page = doc.pages.find((item) => item.id === session.currentPageId);
    const entries = page?.layout === "dm_chat" ? page.quickActions : page?.elements;
    const actionAvailable = entries?.some(
      (entry) =>
        "actionId" in entry &&
        entry.actionId === actionId &&
        evaluateStateCondition(entry.visibleWhen, currentState)
    );
    if (!actionAvailable) {
      return NextResponse.json({ error: "当前页面无法执行此动作" }, { status: 400 });
    }

    const outcome = executeWorkAction({
      work: doc,
      actionId,
      currentPageId: session.currentPageId,
      currentState,
    });

    if (!outcome.ok) {
      return NextResponse.json({ error: outcome.error, outcome }, { status: 400 });
    }

    const [lastMessage] = await tx
      .select({ createdAt: sessionMessages.createdAt })
      .from(sessionMessages)
      .where(eq(sessionMessages.sessionId, sessionId))
      .orderBy(desc(sessionMessages.createdAt))
      .limit(1);
    const now = new Date(Math.max(
      Date.now(),
      Date.parse(session.updatedAt) + 1,
      lastMessage ? Date.parse(lastMessage.createdAt) + 1 : 0
    ));
    const timeLabel = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
    const stateJson = JSON.stringify(outcome.nextState);

    await tx
      .update(playSessions)
      .set({
        currentPageId: outcome.nextPageId,
        stateJson,
        updatedAt: now.toISOString(),
      })
      .where(eq(playSessions.id, sessionId));

    for (let i = 0; i < outcome.systemEvents.length; i++) {
      await tx.insert(sessionMessages).values({
        id: createId(`evt_${i}`),
        sessionId,
        sender: "system",
        content: outcome.systemEvents[i],
        pageId: session.currentPageId,
        timestampLabel: timeLabel,
        createdAt: new Date(now.getTime() + i).toISOString(),
      });
    }

    const messages = await tx
      .select()
      .from(sessionMessages)
      .where(eq(sessionMessages.sessionId, sessionId))
      .orderBy(asc(sessionMessages.createdAt));

    return NextResponse.json({
      outcome,
      session: {
        ...session,
        currentPageId: outcome.nextPageId,
        stateJson,
        state: outcome.nextState,
        updatedAt: now.toISOString(),
      },
      messages,
    });
  }));
}
