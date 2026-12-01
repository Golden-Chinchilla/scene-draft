import {
  evaluateLorebook,
  evaluateStateCondition,
  type LorebookEvalResult,
} from "./lorebook.ts";
import { type StateValue, type WorkDocument } from "../schema/work.ts";

export type SessionMessageRecord = {
  id: string;
  sender: "character" | "player" | "system";
  content: string;
  pageId: string;
  timestampLabel: string;
  createdAt: string;
};

export type ActionExecutionOutcome = {
  ok: boolean;
  error?: string;
  nextPageId: string;
  nextState: Record<string, StateValue>;
  stateChanges: Array<{ key: string; before: StateValue | undefined; after: StateValue }>;
  systemEvents: string[];
  toasts: string[];
};

export function getInitialWorkState(work: WorkDocument): Record<string, StateValue> {
  return {
    ...Object.fromEntries(work.stateSchema.map(({ key, defaultValue }) => [key, defaultValue])),
    ...work.opening.initialState,
  };
}

export function executeWorkAction(params: {
  work: WorkDocument;
  actionId: string;
  currentPageId: string;
  currentState: Record<string, StateValue>;
}): ActionExecutionOutcome {
  const { work, actionId, currentPageId, currentState } = params;
  const action = Object.hasOwn(work.actions, actionId) ? work.actions[actionId] : undefined;

  if (!action) {
    return {
      ok: false,
      error: `未找到动作定义: ${actionId}`,
      nextPageId: currentPageId,
      nextState: currentState,
      stateChanges: [],
      systemEvents: [],
      toasts: [],
    };
  }

  if (action.condition && !evaluateStateCondition(action.condition, currentState)) {
    return {
      ok: false,
      error: `动作「${action.name}」当前未满足触发条件。`,
      nextPageId: currentPageId,
      nextState: currentState,
      stateChanges: [],
      systemEvents: [],
      toasts: [],
    };
  }

  if (action.onceStateKey && currentState[action.onceStateKey] === true) {
    return {
      ok: true,
      nextPageId: currentPageId,
      nextState: currentState,
      stateChanges: [],
      systemEvents: [],
      toasts: [action.completedLabel || `已完成「${action.name}」`],
    };
  }

  const nextState: Record<string, StateValue> = { ...currentState };
  let nextPageId = currentPageId;
  const stateChanges: ActionExecutionOutcome["stateChanges"] = [];
  const systemEvents: string[] = [];
  const toasts: string[] = [];

  for (const effect of action.effects) {
    switch (effect.type) {
      case "set_state": {
        const before = nextState[effect.key];
        nextState[effect.key] = effect.value;
        stateChanges.push({ key: effect.key, before, after: effect.value });
        break;
      }
      case "increment_state": {
        const before = nextState[effect.key];
        const base = typeof before === "number" ? before : 0;
        const after = base + effect.delta;
        nextState[effect.key] = after;
        stateChanges.push({ key: effect.key, before, after });
        break;
      }
      case "navigate": {
        if (work.pages.some((p) => p.id === effect.targetPageId)) {
          nextPageId = effect.targetPageId;
        }
        break;
      }
      case "append_system_event": {
        systemEvents.push(effect.text);
        break;
      }
      case "toast": {
        toasts.push(effect.message);
        break;
      }
    }
  }

  return {
    ok: true,
    nextPageId,
    nextState,
    stateChanges,
    systemEvents,
    toasts,
  };
}

export type AssembledTurnContext = {
  systemPrompt: string;
  messages: Array<{ role: "user" | "assistant"; content: string }>;
  lorebookEvaluations: LorebookEvalResult[];
  injectedLorebookIds: string[];
  stateSnapshot: Record<string, StateValue>;
  historyTurnCount: number;
};

export function buildTurnContext(params: {
  work: WorkDocument;
  history: SessionMessageRecord[];
  gameplayState: Record<string, StateValue>;
  userMessage: string;
}): AssembledTurnContext {
  const { work, history, gameplayState, userMessage } = params;

  const { matchedEntries, allEvaluations } = evaluateLorebook({
    entries: work.lorebook,
    userMessage,
    gameplayState,
  });

  const stateLines = work.stateSchema.map((v) => {
    const val = gameplayState[v.key] ?? v.defaultValue;
    return `- ${v.label} (${v.key}): ${String(val)}${v.description ? ` — ${v.description}` : ""}`;
  });
  for (const [k, v] of Object.entries(gameplayState)) {
    if (!work.stateSchema.some((s) => s.key === k)) {
      stateLines.push(`- ${k}: ${String(v)}`);
    }
  }

  const lorebookSection =
    matchedEntries.length > 0
      ? matchedEntries
          .map(
            (e) =>
              `### [${e.title}] (ID: ${e.entryId}, 触发原因: ${e.reason})\n${e.content}`
          )
          .join("\n\n")
      : "（本轮未命中任何世界书条目）";

  const systemPrompt = [
    `你正在扮演互动作品《${work.meta.title}》中的角色「${work.character.name}」（${work.character.role}）。`,
    `【角色人设】\n${work.character.persona}`,
    `【说话风格】\n${work.character.speakingStyle}`,
    `【与玩家的关系】\n${work.character.relationship}`,
    `【当前游玩状态（由玩家在各场景中的真实操作实时更新）】\n${stateLines.join("\n") || "（无特殊状态）"}`,
    `【本轮命中的世界书设定（仅在命中时注入，请自然融入回复）】\n${lorebookSection}`,
    `【回复要求】\n1. 保持手机私信聊天的口语感与自然节奏，回复控制在 1~3 句，不要输出系统解释或旁白标签。\n2. 必须尊重【当前游玩状态】和最近发生的场景事件（例如玩家刚在客厅放了夜宵，你要自然地察觉或回应）。\n3. 如果本轮命中了世界书条目，请按条目的设定作出贴合人设的反应。`,
  ].join("\n\n");

  // Map recent history (up to last 18 messages) into LLM conversation format
  const recentHistory = history.slice(-18);
  const messages: Array<{ role: "user" | "assistant"; content: string }> = [];

  for (const msg of recentHistory) {
    if (msg.sender === "character") {
      messages.push({ role: "assistant", content: msg.content });
    } else if (msg.sender === "player") {
      messages.push({ role: "user", content: msg.content });
    } else {
      messages.push({
        role: "user",
        content: `[场景事件通知] ${msg.content}`,
      });
    }
  }

  messages.push({ role: "user", content: userMessage });

  return {
    systemPrompt,
    messages,
    lorebookEvaluations: allEvaluations,
    injectedLorebookIds: matchedEntries.map((e) => e.entryId),
    stateSnapshot: { ...gameplayState },
    historyTurnCount: recentHistory.length,
  };
}
