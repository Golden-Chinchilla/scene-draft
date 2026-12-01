import { z } from "zod";
import {
  ActionDefinitionSchema,
  CharacterSchema,
  LorebookEntrySchema,
  PageDefinitionSchema,
  QuickActionSchema,
  SceneElementSchema,
  StateVariableSchema,
} from "./work.ts";

export const PatchOperationSchema = z.discriminatedUnion("op", [
  z.object({
    op: z.literal("upsert_state_var"),
    variable: StateVariableSchema,
  }),
  z.object({
    op: z.literal("upsert_action"),
    action: ActionDefinitionSchema,
  }),
  z.object({
    op: z.literal("upsert_page"),
    page: PageDefinitionSchema,
  }),
  z.object({
    op: z.literal("upsert_dm_quick_action"),
    pageId: z.string().min(1),
    quickAction: QuickActionSchema,
  }),
  z.object({
    op: z.literal("remove_dm_quick_action"),
    pageId: z.string().min(1),
    quickActionId: z.string().min(1),
  }),
  z.object({
    op: z.literal("upsert_scene_element"),
    pageId: z.string().min(1),
    element: SceneElementSchema,
  }),
  z.object({
    op: z.literal("remove_scene_element"),
    pageId: z.string().min(1),
    elementId: z.string().min(1),
  }),
  z.object({
    op: z.literal("upsert_lorebook_entry"),
    entry: LorebookEntrySchema,
  }),
  z.object({
    op: z.literal("remove_lorebook_entry"),
    entryId: z.string().min(1),
  }),
  z.object({
    op: z.literal("update_character"),
    patch: CharacterSchema.partial(),
  }),
]);
export type PatchOperation = z.infer<typeof PatchOperationSchema>;

export const AgentProposalPayloadSchema = z.object({
  summary: z.string().min(1),
  reasoning: z.string().min(1),
  targetScope: z.array(z.string()).min(1),
  reusedActions: z.array(z.string()).default([]),
  operations: z.array(PatchOperationSchema).min(1),
});
export type AgentProposalPayload = z.infer<typeof AgentProposalPayloadSchema>;

export type ValidationIssue = {
  code:
    | "STALE_DRAFT"
    | "SCHEMA_INVALID"
    | "MISSING_PAGE"
    | "MISSING_ACTION_REF"
    | "INVALID_NAVIGATE_TARGET"
    | "INVALID_INITIAL_PAGE"
    | "INVALID_LOREBOOK_TRIGGER"
    | "LAYOUT_MISMATCH";
  path: string;
  message: string;
  recoveryHint: string;
};

export type DiffItem = {
  op: PatchOperation["op"];
  target: string;
  description: string;
  before?: unknown;
  after?: unknown;
};

export type ValidationResult = {
  valid: boolean;
  issues: ValidationIssue[];
  diffs: DiffItem[];
  reusedActions: string[];
  previewDocument?: import("./work").WorkDocument;
};
