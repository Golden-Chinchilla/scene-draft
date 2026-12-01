import { NextResponse } from "next/server";
import { asc, eq } from "drizzle-orm";
import { generateText } from "ai";
import { db, ensureDbReady } from "@/db";
import {
  playSessions,
  sessionMessages,
  sessionTurnTraces,
  workVersions,
} from "@/db/schema";
import { buildTurnContext, type SessionMessageRecord } from "@/lib/engine/runtime";
import { getLanguageModel } from "@/lib/llm/client";
import { type StateValue, type WorkDocument } from "@/lib/schema/work";
import { createId } from "@/lib/utils";

function buildContextAwareFallbackReply(params: {
  work: WorkDocument;
  state: Record<string, StateValue>;
  injectedLorebookTitles: string[];
  userMessage: string;
}): string {
  const { state, injectedLorebookTitles, userMessage } = params;

  if (injectedLorebookTitles.some((t) => t.includes("免单券"))) {
    return "等、等一下！！你怎么还留着那张我喝了果酒乱写的十万粉免单券啊 😳 咳咳，说好了算数就算数，那你今晚的小愿望先记账上，不许太过分哦！";
  }
  if (injectedLorebookTitles.some((t) => t.includes("合租公约"))) {
    return "诶我刚才下播前明明调小了麦的音量好不好！绝对没超过50分贝，生椰拿铁想都别想，除非你分我一口夜宵～";
  }
  if (state.snack_delivered === true) {
    const snack = String(state.snack_type || "夜宵");
    return `啊啊啊我闻到了！！客厅茶几上那份「${snack}」是你刚放的吧？你简直是全天下最好的合租室友，我套个外套马上出来吃！`;
  }
  if (userMessage.includes("夜宵") || userMessage.includes("饿") || userMessage.includes("吃")) {
    return "真的假的，你不会真的买了夜宵藏在客厅吧？我饿得连房门都快推不动了，快点放桌上让我去蹭一口！";
  }
  return "哈哈别笑我了，今天直播间弹幕太能整活了，嗓子都快冒烟了～你这么晚还没睡，在客厅忙什么呢？";
}

export async function POST(
  req: Request,
  context: { params: Promise<{ sessionId: string }> }
) {
  await ensureDbReady();
  const { sessionId } = await context.params;
  const body = await req.json().catch(() => ({}));
  const content = typeof body.content === "string" ? body.content.trim() : "";

  if (!content) {
    return NextResponse.json({ error: "消息内容不能为空" }, { status: 400 });
  }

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
  const gameplayState = JSON.parse(session.stateJson) as Record<string, StateValue>;

  const historyRows = await db
    .select()
    .from(sessionMessages)
    .where(eq(sessionMessages.sessionId, sessionId))
    .orderBy(asc(sessionMessages.createdAt));

  const history: SessionMessageRecord[] = historyRows.map((r) => ({
    id: r.id,
    sender: r.sender as SessionMessageRecord["sender"],
    content: r.content,
    pageId: r.pageId,
    timestampLabel: r.timestampLabel,
    createdAt: r.createdAt,
  }));

  const now = new Date();
  const timeLabel = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
  const userMessageId = createId("msg_u");

  await db.insert(sessionMessages).values({
    id: userMessageId,
    sessionId,
    sender: "player",
    content,
    pageId: session.currentPageId,
    timestampLabel: timeLabel,
    createdAt: now.toISOString(),
  });

  // Assemble exact context (state + lorebook + history)
  const assembled = buildTurnContext({
    work: doc,
    history,
    gameplayState,
    userMessage: content,
  });

  const startedAt = Date.now();
  const llm = getLanguageModel(body.llmOverride, "chat");

  let replyText = "";
  let modelUsed = "mock-context-responder";
  let providerMode: "live_llm" | "mock_fallback" = "mock_fallback";

  if (llm) {
    try {
      const result = await generateText({
        model: llm.model,
        system: assembled.systemPrompt,
        messages: assembled.messages,
        temperature: 0.75,
        maxTokens: 280,
      });
      replyText = result.text.trim();
      modelUsed = llm.config.model;
      providerMode = "live_llm";
    } catch (err) {
      console.warn("Live LLM call failed, using context-aware fallback:", err);
      replyText = buildContextAwareFallbackReply({
        work: doc,
        state: gameplayState,
        injectedLorebookTitles: assembled.lorebookEvaluations
          .filter((e) => e.matched)
          .map((e) => e.title),
        userMessage: content,
      });
      modelUsed = `${llm.config.model} (fallback)`;
      providerMode = "mock_fallback";
    }
  } else {
    replyText = buildContextAwareFallbackReply({
      work: doc,
      state: gameplayState,
      injectedLorebookTitles: assembled.lorebookEvaluations
        .filter((e) => e.matched)
        .map((e) => e.title),
      userMessage: content,
    });
  }

  const latencyMs = Date.now() - startedAt;
  const replyTime = new Date();
  const replyLabel = `${String(replyTime.getHours()).padStart(2, "0")}:${String(replyTime.getMinutes()).padStart(2, "0")}`;
  const assistantMessageId = createId("msg_a");

  await db.insert(sessionMessages).values({
    id: assistantMessageId,
    sessionId,
    sender: "character",
    content: replyText,
    pageId: session.currentPageId,
    timestampLabel: replyLabel,
    createdAt: replyTime.toISOString(),
  });

  const traceId = createId("trace");
  await db.insert(sessionTurnTraces).values({
    id: traceId,
    sessionId,
    userMessageId,
    assistantMessageId,
    modelUsed,
    providerMode,
    systemPrompt: assembled.systemPrompt,
    messagesJson: JSON.stringify(assembled.messages),
    stateSnapshotJson: JSON.stringify(assembled.stateSnapshot),
    lorebookEvaluationsJson: JSON.stringify(assembled.lorebookEvaluations),
    injectedLorebookIdsJson: JSON.stringify(assembled.injectedLorebookIds),
    latencyMs,
    createdAt: replyTime.toISOString(),
  });

  return NextResponse.json({
    playerMessage: {
      id: userMessageId,
      sessionId,
      sender: "player",
      content,
      pageId: session.currentPageId,
      timestampLabel: timeLabel,
      createdAt: now.toISOString(),
    },
    assistantMessage: {
      id: assistantMessageId,
      sessionId,
      sender: "character",
      content: replyText,
      pageId: session.currentPageId,
      timestampLabel: replyLabel,
      createdAt: replyTime.toISOString(),
    },
    trace: {
      id: traceId,
      userMessageId,
      assistantMessageId,
      modelUsed,
      providerMode,
      systemPrompt: assembled.systemPrompt,
      messages: assembled.messages,
      stateSnapshot: assembled.stateSnapshot,
      lorebookEvaluations: assembled.lorebookEvaluations,
      injectedLorebookIds: assembled.injectedLorebookIds,
      latencyMs,
      createdAt: replyTime.toISOString(),
    },
  });
}
