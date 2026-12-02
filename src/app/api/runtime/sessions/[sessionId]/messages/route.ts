import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { generateText } from "ai";
import { db, ensureDbReady, withDbTransaction } from "@/db";
import { loadConversationMemory } from "@/db/conversation-memory";
import { DEFAULT_WORK_ID } from "@/db/seed-data";
import {
  playSessions,
  sessionMessages,
  sessionMemories,
  sessionTurnTraces,
  workVersions,
} from "@/db/schema";
import { buildTurnContext } from "@/lib/engine/runtime";
import { getLanguageModel } from "@/lib/llm/client";
import { summarizeConversation } from "@/lib/llm/conversation-summary";
import { budgetUnits, MAX_PLAYER_INPUT, SUMMARY_THRESHOLD } from "@/lib/engine/conversation-memory";
import { type StateValue, type WorkDocument } from "@/lib/schema/work";
import { createId } from "@/lib/utils";

function buildContextAwareFallbackReply(params: {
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
  const body = (await req.json().catch(() => null)) ?? {};
  const content = typeof body.content === "string" ? body.content.trim() : "";

  if (!content) {
    return NextResponse.json({ error: "消息内容不能为空" }, { status: 400 });
  }

  if (budgetUnits(content) > MAX_PLAYER_INPUT) {
    return NextResponse.json({ error: "消息太长，请分成几条发送。" }, { status: 400 });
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
  if (!doc.pages.some((page) => page.id === session.currentPageId && page.layout === "dm_chat")) {
    return NextResponse.json({ error: "请返回私信页面后再发送消息" }, { status: 409 });
  }

  const gameplayState = JSON.parse(session.stateJson) as Record<string, StateValue>;

  const { history, stored, expired, recalled } = await loadConversationMemory(sessionId, content);
  const checkpoint = expired.length >= SUMMARY_THRESHOLD ? expired.at(-1) : undefined;
  const previousSummary = stored?.summary ?? "";
  const summary = checkpoint
    ? await summarizeConversation(previousSummary, expired, req.signal)
    : previousSummary;

  const lastMessage = history.at(-1);
  const now = new Date(Math.max(
    Date.now(),
    Date.parse(session.updatedAt) + 1,
    lastMessage ? Date.parse(lastMessage.createdAt) + 1 : 0
  ));
  const timeLabel = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
  const userMessageId = createId("msg_u");

  // Assemble exact context (state + lorebook + history)
  const assembled = buildTurnContext({
    work: doc,
    history,
    gameplayState,
    userMessage: content,
    summary,
    recalled,
  });

  const startedAt = Date.now();
  const llm = getLanguageModel("chat");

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
      if (!replyText) throw new Error("模型返回了空回复");
      modelUsed = llm.config.model;
      providerMode = "live_llm";
    } catch (err) {
      console.warn("Live LLM call failed, using context-aware fallback:", err);
      modelUsed = `${llm.config.model} (fallback)`;
    }
  }

  if (!replyText) {
    if (session.workId !== DEFAULT_WORK_ID) {
      return NextResponse.json({ error: "角色暂时无法回复，请稍后重试。" }, { status: 503 });
    }
    replyText = buildContextAwareFallbackReply({
      state: gameplayState,
      injectedLorebookTitles: assembled.lorebookEvaluations
        .filter((e) => assembled.injectedLorebookIds.includes(e.entryId))
        .map((e) => e.title),
      userMessage: content,
    });
  }

  const latencyMs = Date.now() - startedAt;
  const replyTime = new Date(Math.max(Date.now(), now.getTime() + 1));
  const replyLabel = `${String(replyTime.getHours()).padStart(2, "0")}:${String(replyTime.getMinutes()).padStart(2, "0")}`;
  const assistantMessageId = createId("msg_a");

  const playerMessage = {
    id: userMessageId,
    sessionId,
    sender: "player",
    content,
    pageId: session.currentPageId,
    timestampLabel: timeLabel,
    createdAt: now.toISOString(),
  };
  const assistantMessage = {
    id: assistantMessageId,
    sessionId,
    sender: "character",
    content: replyText,
    pageId: session.currentPageId,
    timestampLabel: replyLabel,
    createdAt: replyTime.toISOString(),
  };
  const traceId = createId("trace");

  return withDbTransaction(async (tx) => {
    const [latest] = await tx
      .select({ updatedAt: playSessions.updatedAt })
      .from(playSessions)
      .where(eq(playSessions.id, sessionId))
      .limit(1);
    if (latest?.updatedAt !== session.updatedAt) {
      return NextResponse.json({ error: "游玩会话已更新，请重新发送消息" }, { status: 409 });
    }

    await tx.insert(sessionMessages).values([playerMessage, assistantMessage]);
    if (checkpoint) {
      const memory = {
        summary,
        lastMessageAt: checkpoint.createdAt,
        lastMessageId: checkpoint.id,
      };
      await tx.insert(sessionMemories).values({ sessionId, ...memory })
        .onConflictDoUpdate({ target: sessionMemories.sessionId, set: memory });
    }
    await tx.insert(sessionTurnTraces).values({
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
    await tx.update(playSessions)
      .set({ updatedAt: replyTime.toISOString() })
      .where(eq(playSessions.id, sessionId));

    return NextResponse.json({
      playerMessage,
      assistantMessage,
      trace: {
        id: traceId,
        userMessageId,
        assistantMessageId,
        modelUsed,
        providerMode,
        systemPrompt: assembled.systemPrompt,
        contextUsage: {
          historyMessages: assembled.historyTurnCount,
          inputUnits: assembled.inputUnits,
          recalledMessageIds: assembled.recalledMessageIds,
          hasSummary: Boolean(summary),
        },
        messages: assembled.messages,
        stateSnapshot: assembled.stateSnapshot,
        lorebookEvaluations: assembled.lorebookEvaluations,
        injectedLorebookIds: assembled.injectedLorebookIds,
        latencyMs,
        createdAt: replyTime.toISOString(),
      },
    });
  });
}
