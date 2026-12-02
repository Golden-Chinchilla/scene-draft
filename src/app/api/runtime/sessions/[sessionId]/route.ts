import { NextResponse, type NextRequest } from "next/server";
import { asc, eq } from "drizzle-orm";
import { db, ensureDbReady } from "@/db";
import {
  playSessions,
  sessionMessages,
  sessionTurnTraces,
  workVersions,
} from "@/db/schema";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ sessionId: string }> }
) {
  await ensureDbReady();
  const { sessionId } = await context.params;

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

  const messages = await db
    .select()
    .from(sessionMessages)
    .where(eq(sessionMessages.sessionId, sessionId))
    .orderBy(asc(sessionMessages.createdAt));

  const traces = req.nextUrl.searchParams.get("includeTraces") === "0"
    ? []
    : await db.select().from(sessionTurnTraces).where(eq(sessionTurnTraces.sessionId, sessionId))
        .orderBy(asc(sessionTurnTraces.createdAt));

  return NextResponse.json({
    session: {
      ...session,
      state: JSON.parse(session.stateJson),
    },
    workVersion: version
      ? {
          id: version.id,
          versionNumber: version.versionNumber,
          label: version.label,
          changeSummary: version.changeSummary,
          document: JSON.parse(version.documentJson),
        }
      : null,
    messages,
    turnTraces: traces.map((t) => ({
      id: t.id,
      userMessageId: t.userMessageId,
      assistantMessageId: t.assistantMessageId,
      modelUsed: t.modelUsed,
      providerMode: t.providerMode,
      systemPrompt: t.systemPrompt,
      messages: JSON.parse(t.messagesJson),
      stateSnapshot: JSON.parse(t.stateSnapshotJson),
      lorebookEvaluations: JSON.parse(t.lorebookEvaluationsJson),
      injectedLorebookIds: JSON.parse(t.injectedLorebookIdsJson),
      latencyMs: t.latencyMs,
      createdAt: t.createdAt,
    })),
  });
}
