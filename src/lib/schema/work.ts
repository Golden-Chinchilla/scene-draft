import { z } from "zod";

export const StateValueSchema = z.union([z.string(), z.number(), z.boolean()]);
export type StateValue = z.infer<typeof StateValueSchema>;

export const StateConditionSchema = z.object({
  key: z.string().min(1),
  operator: z.enum(["eq", "neq", "gt", "gte", "lt", "lte"]).default("eq"),
  value: StateValueSchema,
});
export type StateCondition = z.infer<typeof StateConditionSchema>;

export const StateVariableSchema = z.object({
  key: z.string().min(1),
  label: z.string().min(1),
  type: z.enum(["boolean", "number", "string"]),
  defaultValue: StateValueSchema,
  description: z.string().default(""),
});
export type StateVariable = z.infer<typeof StateVariableSchema>;

export const CharacterSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  handle: z.string().min(1),
  avatar: z.string().default(""),
  role: z.string().min(1),
  statusBadge: z.string().default(""),
  persona: z.string().min(1),
  speakingStyle: z.string().min(1),
  relationship: z.string().min(1),
});
export type Character = z.infer<typeof CharacterSchema>;

export const OpeningMessageSchema = z.object({
  id: z.string().min(1),
  sender: z.enum(["character", "system", "player"]),
  content: z.string().min(1),
  timestampLabel: z.string().default("23:42"),
});
export type OpeningMessage = z.infer<typeof OpeningMessageSchema>;

export const ActionEffectSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("set_state"),
    key: z.string().min(1),
    value: StateValueSchema,
  }),
  z.object({
    type: z.literal("increment_state"),
    key: z.string().min(1),
    delta: z.number(),
  }),
  z.object({
    type: z.literal("navigate"),
    targetPageId: z.string().min(1),
  }),
  z.object({
    type: z.literal("append_system_event"),
    text: z.string().min(1),
  }),
  z.object({
    type: z.literal("toast"),
    message: z.string().min(1),
  }),
]);
export type ActionEffect = z.infer<typeof ActionEffectSchema>;

export const ActionDefinitionSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  description: z.string().default(""),
  effects: z.array(ActionEffectSchema).min(1),
  condition: StateConditionSchema.optional(),
  onceStateKey: z.string().optional(),
  completedLabel: z.string().optional(),
});
export type ActionDefinition = z.infer<typeof ActionDefinitionSchema>;

export const QuickActionSchema = z.object({
  id: z.string().min(1),
  label: z.string().min(1),
  subtitle: z.string().optional(),
  icon: z.string().optional(),
  actionId: z.string().min(1),
  style: z.enum(["pill", "card"]).default("pill"),
  visibleWhen: StateConditionSchema.optional(),
});
export type QuickAction = z.infer<typeof QuickActionSchema>;

export const DmChatPageSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  layout: z.literal("dm_chat"),
  headerSubtitle: z.string().default("在线 · 手机私信"),
  theme: z.enum(["im_dark", "im_light"]).default("im_dark"),
  quickActions: z.array(QuickActionSchema).default([]),
});
export type DmChatPage = z.infer<typeof DmChatPageSchema>;

export const HotspotRectSchema = z.object({
  x: z.number().min(0).max(100),
  y: z.number().min(0).max(100),
  width: z.number().min(4).max(100),
  height: z.number().min(4).max(100),
});

export const SceneElementSchema = z.discriminatedUnion("kind", [
  z.object({
    id: z.string().min(1),
    kind: z.literal("button"),
    label: z.string().min(1),
    description: z.string().optional(),
    icon: z.string().optional(),
    actionId: z.string().min(1),
    position: z.enum(["bottom_bar", "top_right", "floating"]).default("bottom_bar"),
    style: z.enum(["primary", "secondary", "ghost"]).default("primary"),
    visibleWhen: StateConditionSchema.optional(),
  }),
  z.object({
    id: z.string().min(1),
    kind: z.literal("hotspot"),
    label: z.string().min(1),
    hint: z.string().optional(),
    actionId: z.string().min(1),
    rect: HotspotRectSchema,
    pulse: z.boolean().default(true),
    visibleWhen: StateConditionSchema.optional(),
  }),
  z.object({
    id: z.string().min(1),
    kind: z.literal("status_badge"),
    label: z.string().min(1),
    stateKey: z.string().min(1),
    trueText: z.string().default("已完成"),
    falseText: z.string().default("未完成"),
    position: z.enum(["top_left", "top_right"]).default("top_left"),
  }),
]);
export type SceneElement = z.infer<typeof SceneElementSchema>;

export const InteractiveScenePageSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  layout: z.literal("interactive_scene"),
  subtitle: z.string().default(""),
  backgroundImage: z.string().min(1),
  ambientTag: z.string().default("深夜 · 合租公寓"),
  elements: z.array(SceneElementSchema).default([]),
});
export type InteractiveScenePage = z.infer<typeof InteractiveScenePageSchema>;

export const PageDefinitionSchema = z.discriminatedUnion("layout", [
  DmChatPageSchema,
  InteractiveScenePageSchema,
]);
export type PageDefinition = z.infer<typeof PageDefinitionSchema>;

export const LorebookTriggerSchema = z.object({
  mode: z.enum(["keywords_any", "keywords_all", "state_match", "always"]),
  keywords: z.array(z.string()).default([]),
  stateCondition: StateConditionSchema.optional(),
});
export type LorebookTrigger = z.infer<typeof LorebookTriggerSchema>;

export const LorebookEntrySchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  content: z.string().min(1),
  enabled: z.boolean().default(true),
  priority: z.number().int().min(1).max(100).default(50),
  trigger: LorebookTriggerSchema,
  description: z.string().default(""),
});
export type LorebookEntry = z.infer<typeof LorebookEntrySchema>;

export const WorkDocumentSchema = z.object({
  meta: z.object({
    title: z.string().min(1),
    subtitle: z.string().default(""),
    theme: z.string().default("合租日常 · 互动轻小说"),
    description: z.string().default(""),
  }),
  character: CharacterSchema,
  opening: z.object({
    initialPageId: z.string().min(1),
    initialState: z.record(z.string(), StateValueSchema).default({}),
    messages: z.array(OpeningMessageSchema).min(1),
  }),
  stateSchema: z.array(StateVariableSchema).default([]),
  actions: z.record(z.string(), ActionDefinitionSchema).default({}),
  pages: z.array(PageDefinitionSchema).min(1),
  lorebook: z.array(LorebookEntrySchema).default([]),
});
export type WorkDocument = z.infer<typeof WorkDocumentSchema>;
