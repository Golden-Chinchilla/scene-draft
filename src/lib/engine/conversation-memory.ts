import type { SessionMessageRecord } from "./runtime.ts";

const encoder = new TextEncoder();
const decoder = new TextDecoder("utf-8", { fatal: false });
const segmenter = new Intl.Segmenter("zh", { granularity: "word" });

export const INPUT_BUDGET = 22_000;
export const MAX_PLAYER_INPUT = 4_000;
export const RECENT_MESSAGE_LIMIT = 18;
export const SUMMARY_BATCH = 12;
export const SUMMARY_THRESHOLD = 8;
export const SUMMARY_BUDGET = 2_000;

export function budgetUnits(text: string) {
  // UTF-8 bytes conservatively approximate tokens across compatible providers.
  return encoder.encode(text).length;
}

export function fitText(text: string, budget: number) {
  if (budget <= 0) return "";
  const bytes = encoder.encode(text);
  if (bytes.length <= budget) return text;
  if (budget < 3) return "";
  return decoder.decode(bytes.subarray(0, budget - 3)).replace(/\uFFFD$/, "") + "…";
}

export function selectRecentMessages<T extends SessionMessageRecord>(messages: T[]): T[] {
  let remaining = 4_500;
  const recent: T[] = [];
  for (const message of messages.slice(-RECENT_MESSAGE_LIMIT).reverse()) {
    const content = fitText(message.content, 2_000);
    remaining -= budgetUnits(content) + 64;
    if (remaining < 0) break;
    recent.push({ ...message, content });
  }
  return recent.reverse();
}

const ignoredWords = new Set([
  "我们", "你们", "他们", "这个", "那个", "那张", "那个时候", "之前", "刚才", "今天", "昨天",
  "说过", "过的", "还能", "提过", "提到", "说的", "记得", "什么", "怎么", "可以", "是不是", "还有", "其实",
  "about", "remember", "mentioned", "earlier", "before", "what", "when", "that", "this", "said",
]);

export function recallTerms(message: string): string[] {
  return Array.from(new Set(
    Array.from(segmenter.segment(message.toLowerCase()))
      .filter(({ segment, isWordLike }) => isWordLike && segment.length >= 2 && !ignoredWords.has(segment))
      .map(({ segment }) => segment)
  )).sort((a, b) => b.length - a.length).slice(0, 12);
}

export function recallExcerpt(text: string, terms: string[]) {
  if (budgetUnits(text) <= 500) return text;
  const termAt = terms.map((term) => text.toLowerCase().indexOf(term)).find((index) => index >= 0) ?? 0;
  const prefix = Array.from(text.slice(0, termAt)).slice(-24).join("");
  const excerpt = text.slice(termAt - prefix.length);
  return fitText((termAt > prefix.length ? "…" : "") + excerpt, 500);
}

export function formatMemoryMessage(message: SessionMessageRecord, budget = 500) {
  const sender = { player: "玩家", character: "角色", system: "场景事件" }[message.sender];
  return `${sender}：${JSON.stringify(fitText(message.content, budget))}`;
}

export function fallbackSummary(previous: string, batch: SessionMessageRecord[]) {
  const recent = batch.map((message) => formatMemoryMessage(message, 90)).join("\n");
  return fitText([fitText(previous, 650), recent].filter(Boolean).join("\n"), SUMMARY_BUDGET);
}
