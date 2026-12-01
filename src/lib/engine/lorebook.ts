import {
  type LorebookEntry,
  type StateCondition,
  type StateValue,
} from "../schema/work.ts";

export function evaluateStateCondition(
  condition: StateCondition | undefined,
  state: Record<string, StateValue>
): boolean {
  if (!condition) return true;
  const current = state[condition.key];
  const expected = condition.value;

  switch (condition.operator) {
    case "eq":
      return current === expected;
    case "neq":
      return current !== expected;
    case "gt":
      return typeof current === "number" && typeof expected === "number" && current > expected;
    case "gte":
      return typeof current === "number" && typeof expected === "number" && current >= expected;
    case "lt":
      return typeof current === "number" && typeof expected === "number" && current < expected;
    case "lte":
      return typeof current === "number" && typeof expected === "number" && current <= expected;
    default:
      return false;
  }
}

export type LorebookEvalResult = {
  entryId: string;
  title: string;
  enabled: boolean;
  priority: number;
  triggerMode: LorebookEntry["trigger"]["mode"];
  keywords: string[];
  matched: boolean;
  matchedKeywords: string[];
  stateConditionMet: boolean;
  reason: string;
  content: string;
};

export function evaluateLorebook(params: {
  entries: LorebookEntry[];
  userMessage: string;
  recentHistoryText?: string;
  gameplayState: Record<string, StateValue>;
}): {
  matchedEntries: LorebookEvalResult[];
  allEvaluations: LorebookEvalResult[];
} {
  const { entries, userMessage, recentHistoryText = "", gameplayState } = params;
  // Match primarily against current user input (+ optional recent scene/system context)
  const haystack = `${userMessage}\n${recentHistoryText}`.toLowerCase();
  const userLower = userMessage.toLowerCase();

  const evaluations: LorebookEvalResult[] = entries
    .slice()
    .sort((a, b) => b.priority - a.priority)
    .map((entry) => {
      if (!entry.enabled) {
        return {
          entryId: entry.id,
          title: entry.title,
          enabled: false,
          priority: entry.priority,
          triggerMode: entry.trigger.mode,
          keywords: entry.trigger.keywords,
          matched: false,
          matchedKeywords: [],
          stateConditionMet: false,
          reason: "条目已禁用",
          content: entry.content,
        };
      }

      const hasRequiredCondition = entry.trigger.mode !== "state_match" || !!entry.trigger.stateCondition;
      const stateMet = hasRequiredCondition && evaluateStateCondition(entry.trigger.stateCondition, gameplayState);
      const cleanKeywords = entry.trigger.keywords
        .map((k) => k.trim())
        .filter((k) => k.length > 0);

      const matchedKeywords = cleanKeywords.filter(
        (kw) => userLower.includes(kw.toLowerCase()) || haystack.includes(kw.toLowerCase())
      );

      let matched = false;
      let reason = "";

      switch (entry.trigger.mode) {
        case "always":
          matched = stateMet;
          reason = matched
            ? "常驻条目（Always）且状态条件满足"
            : `常驻条目，但状态条件未满足 (${entry.trigger.stateCondition?.key})`;
          break;
        case "state_match":
          matched = stateMet;
          if (!entry.trigger.stateCondition) {
            reason = "未配置状态触发条件";
            break;
          }
          reason = matched
            ? `状态条件命中 (${entry.trigger.stateCondition?.key} ${entry.trigger.stateCondition?.operator} ${String(entry.trigger.stateCondition?.value)})`
            : `状态条件未满足 (${entry.trigger.stateCondition?.key})`;
          break;
        case "keywords_any": {
          const kwHit = matchedKeywords.length > 0;
          matched = kwHit && stateMet;
          if (!kwHit) {
            reason = `未命中任何关键词（需包含：${cleanKeywords.join(" / ")}）`;
          } else if (!stateMet) {
            reason = `命中关键词 [${matchedKeywords.join(", ")}]，但状态条件未满足 (${entry.trigger.stateCondition?.key})`;
          } else {
            reason = `命中关键词 [${matchedKeywords.join(", ")}]${entry.trigger.stateCondition ? " 且状态条件满足" : ""}`;
          }
          break;
        }
        case "keywords_all": {
          const kwHit = cleanKeywords.length > 0 && matchedKeywords.length === cleanKeywords.length;
          matched = kwHit && stateMet;
          if (!kwHit) {
            reason = `未同时命中全部关键词（已命中：${matchedKeywords.join(", ") || "无"}；需全部包含：${cleanKeywords.join(" + ")}）`;
          } else if (!stateMet) {
            reason = `已命中全部关键词，但状态条件未满足 (${entry.trigger.stateCondition?.key})`;
          } else {
            reason = `全部关键词命中 [${matchedKeywords.join(", ")}]`;
          }
          break;
        }
      }

      return {
        entryId: entry.id,
        title: entry.title,
        enabled: true,
        priority: entry.priority,
        triggerMode: entry.trigger.mode,
        keywords: cleanKeywords,
        matched,
        matchedKeywords,
        stateConditionMet: stateMet,
        reason,
        content: entry.content,
      };
    });

  return {
    matchedEntries: evaluations.filter((e) => e.matched),
    allEvaluations: evaluations,
  };
}
