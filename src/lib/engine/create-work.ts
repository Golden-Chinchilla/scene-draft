import type { WorkDocument } from "../schema/work.ts";

export function createWorkDocument(input: {
  title: string;
  description?: string;
  characterName?: string;
}): WorkDocument {
  const name = input.characterName || "主角";
  const description = input.description || "";

  return {
    meta: { title: input.title, description, subtitle: "", theme: "互动故事" },
    character: {
      id: "character_main",
      name,
      handle: name,
      avatar: "",
      role: "故事主角",
      statusBadge: "",
      persona: description || "根据故事中已经建立的信息与玩家交流。",
      speakingStyle: "自然、简洁，符合故事语境。",
      relationship: "随着故事发展逐步建立与玩家的关系。",
    },
    opening: {
      initialPageId: "page_dm",
      initialState: {},
      messages: [{
        id: "opening_message",
        sender: description ? "system" : "character",
        content: description || "你好，想从哪儿说起？",
        timestampLabel: "",
      }],
    },
    pages: [{
      id: "page_dm",
      title: `${name} · 私信`,
      layout: "dm_chat",
      headerSubtitle: "私信",
      theme: "im_dark",
      quickActions: [],
    }],
    stateSchema: [],
    actions: {},
    lorebook: [],
  };
}
