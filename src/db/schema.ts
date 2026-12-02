import { index, integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const works = sqliteTable("works", {
  id: text("id").primaryKey(),
  slug: text("slug").notNull().unique(),
  title: text("title").notNull(),
  description: text("description").notNull().default(""),
  activeDraftRevision: integer("active_draft_revision").notNull().default(1),
  latestVersionId: text("latest_version_id"),
  createdAt: text("created_at").notNull(),
  updatedAt: text("updated_at").notNull(),
});

export const workOwners = sqliteTable("work_owners", {
  workId: text("work_id").primaryKey(),
  tokenHash: text("token_hash").notNull(),
}, (table) => [
  index("work_owners_token_idx").on(table.tokenHash),
]);

export const workDrafts = sqliteTable("work_drafts", {
  workId: text("work_id").primaryKey(),
  revision: integer("revision").notNull().default(1),
  documentJson: text("document_json").notNull(),
  updatedAt: text("updated_at").notNull(),
});

export const workVersions = sqliteTable("work_versions", {
  id: text("id").primaryKey(),
  workId: text("work_id").notNull(),
  versionNumber: integer("version_number").notNull(),
  label: text("label").notNull(),
  changeSummary: text("change_summary").notNull().default(""),
  documentJson: text("document_json").notNull(),
  createdAt: text("created_at").notNull(),
});

export const agentProposals = sqliteTable("agent_proposals", {
  id: text("id").primaryKey(),
  workId: text("work_id").notNull(),
  instruction: text("instruction").notNull(),
  baseDraftRevision: integer("base_draft_revision").notNull(),
  status: text("status").notNull().default("pending"), // pending | applied | rejected | failed
  payloadJson: text("payload_json").notNull(),
  validationJson: text("validation_json").notNull(),
  errorMessage: text("error_message"),
  createdAt: text("created_at").notNull(),
  appliedAt: text("applied_at"),
});

export const playSessions = sqliteTable("play_sessions", {
  id: text("id").primaryKey(),
  workId: text("work_id").notNull(),
  versionId: text("version_id").notNull(),
  currentPageId: text("current_page_id").notNull(),
  stateJson: text("state_json").notNull(),
  createdAt: text("created_at").notNull(),
  updatedAt: text("updated_at").notNull(),
});

export const sessionMessages = sqliteTable("session_messages", {
  id: text("id").primaryKey(),
  sessionId: text("session_id").notNull(),
  sender: text("sender").notNull(), // character | player | system
  content: text("content").notNull(),
  pageId: text("page_id").notNull(),
  timestampLabel: text("timestamp_label").notNull(),
  createdAt: text("created_at").notNull(),
}, (table) => [
  index("session_messages_history_idx").on(table.sessionId, table.createdAt, table.id),
]);

export const sessionMemories = sqliteTable("session_memories", {
  sessionId: text("session_id").primaryKey(),
  summary: text("summary").notNull(),
  lastMessageAt: text("last_message_at").notNull(),
  lastMessageId: text("last_message_id").notNull(),
});

export const sessionTurnTraces = sqliteTable("session_turn_traces", {
  id: text("id").primaryKey(),
  sessionId: text("session_id").notNull(),
  userMessageId: text("user_message_id").notNull(),
  assistantMessageId: text("assistant_message_id").notNull(),
  modelUsed: text("model_used").notNull(),
  providerMode: text("provider_mode").notNull(), // live_llm | mock_fallback
  systemPrompt: text("system_prompt").notNull(),
  messagesJson: text("messages_json").notNull(),
  stateSnapshotJson: text("state_snapshot_json").notNull(),
  lorebookEvaluationsJson: text("lorebook_evaluations_json").notNull(),
  injectedLorebookIdsJson: text("injected_lorebook_ids_json").notNull(),
  latencyMs: integer("latency_ms").notNull().default(0),
  createdAt: text("created_at").notNull(),
});
