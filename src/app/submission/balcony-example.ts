import { WORK_V1_INITIAL } from "@/db/seed-data";
import type { WorkDocument } from "@/lib/schema/work";

export const balconyExample: WorkDocument = {
  ...WORK_V1_INITIAL,
  stateSchema: [
    { key: "watched_night_view", label: "已看夜景", type: "boolean", defaultValue: false, description: "玩家在阳台看过夜景" },
  ],
  actions: {
    go_balcony: {
      id: "go_balcony",
      name: "去深夜阳台",
      description: "从私信进入阳台",
      effects: [{ type: "navigate", targetPageId: "page_balcony" }],
    },
    watch_night_view: {
      id: "watch_night_view",
      name: "看夜景",
      description: "记录看夜景的场景动作",
      effects: [
        { type: "set_state", key: "watched_night_view", value: true },
        { type: "append_system_event", text: "你在阳台看了一会儿夜景。" },
      ],
      onceStateKey: "watched_night_view",
      completedLabel: "已看过夜景",
    },
    return_to_dm: {
      id: "return_to_dm",
      name: "回到私信",
      description: "带着阳台活动记录回到聊天",
      effects: [{ type: "navigate", targetPageId: WORK_V1_INITIAL.opening.initialPageId }],
    },
  },
  pages: [
    {
      id: WORK_V1_INITIAL.opening.initialPageId,
      title: "林小满 · 私信",
      layout: "dm_chat",
      headerSubtitle: "手机私信",
      theme: "im_dark",
      quickActions: [{ id: "open_balcony", label: "去深夜阳台", actionId: "go_balcony", style: "pill" }],
    },
    {
      id: "page_balcony",
      title: "深夜阳台",
      layout: "interactive_scene",
      subtitle: "远处的楼还亮着几扇窗。",
      ambientTag: "深夜 · 阳台",
      backgroundImage: "/assets/scene-living-room.jpg",
      elements: [
        { id: "watch_view", kind: "hotspot", label: "看夜景", actionId: "watch_night_view", rect: { x: 22, y: 24, width: 56, height: 32 }, pulse: true },
        { id: "back_to_dm", kind: "button", label: "回到私信", actionId: "return_to_dm", position: "bottom_bar", style: "secondary" },
      ],
    },
  ],
};
