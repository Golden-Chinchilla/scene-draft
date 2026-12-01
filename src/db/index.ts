import fs from "node:fs";
import path from "node:path";
import { setTimeout } from "node:timers/promises";
import { createClient } from "@libsql/client";
import { drizzle } from "drizzle-orm/libsql";
import { eq } from "drizzle-orm";
import * as schema from "./schema";
import {
  DEFAULT_WORK_ID,
  VERSION_V1_ID,
  VERSION_V2_ID,
  VERSION_V3_ID,
  WORK_V1_INITIAL,
  WORK_V2_UI_MODIFIED,
  WORK_V3_FINAL,
} from "./seed-data";

const databaseUrl = process.env.DATABASE_URL || "file:./data/scene-draft.db";

// Ensure directory exists for local SQLite file URLs
if (databaseUrl.startsWith("file:")) {
  const relPath = databaseUrl.replace(/^file:/, "");
  const absPath = path.isAbsolute(relPath) ? relPath : path.resolve(process.cwd(), relPath);
  fs.mkdirSync(path.dirname(absPath), { recursive: true });
}

const globalForDb = globalThis as unknown as {
  __sceneDraftClient?: ReturnType<typeof createClient>;
  __sceneDraftInitPromise?: Promise<void>;
};

export const client =
  globalForDb.__sceneDraftClient ??
  createClient({
    url: databaseUrl,
  });

if (process.env.NODE_ENV !== "production") {
  globalForDb.__sceneDraftClient = client;
}

export const db = drizzle(client, { schema });

export async function withDbWrite<T>(write: () => PromiseLike<T>): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    try {
      return await write();
    } catch (error) {
      if (
        attempt >= 5 ||
        !(error instanceof Error) ||
        !("code" in error) ||
        error.code !== "SQLITE_BUSY"
      ) {
        throw error;
      }
      await setTimeout(10 * 2 ** attempt);
    }
  }
}

async function initTablesAndSeed() {
  await client.executeMultiple(`
    CREATE TABLE IF NOT EXISTS works (
      id TEXT PRIMARY KEY,
      slug TEXT NOT NULL UNIQUE,
      title TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      active_draft_revision INTEGER NOT NULL DEFAULT 1,
      latest_version_id TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS work_drafts (
      work_id TEXT PRIMARY KEY,
      revision INTEGER NOT NULL DEFAULT 1,
      document_json TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS work_versions (
      id TEXT PRIMARY KEY,
      work_id TEXT NOT NULL,
      version_number INTEGER NOT NULL,
      label TEXT NOT NULL,
      change_summary TEXT NOT NULL DEFAULT '',
      document_json TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS agent_proposals (
      id TEXT PRIMARY KEY,
      work_id TEXT NOT NULL,
      instruction TEXT NOT NULL,
      base_draft_revision INTEGER NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending',
      payload_json TEXT NOT NULL,
      validation_json TEXT NOT NULL,
      error_message TEXT,
      created_at TEXT NOT NULL,
      applied_at TEXT
    );

    CREATE TABLE IF NOT EXISTS play_sessions (
      id TEXT PRIMARY KEY,
      work_id TEXT NOT NULL,
      version_id TEXT NOT NULL,
      current_page_id TEXT NOT NULL,
      state_json TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS session_messages (
      id TEXT PRIMARY KEY,
      session_id TEXT NOT NULL,
      sender TEXT NOT NULL,
      content TEXT NOT NULL,
      page_id TEXT NOT NULL,
      timestamp_label TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS session_turn_traces (
      id TEXT PRIMARY KEY,
      session_id TEXT NOT NULL,
      user_message_id TEXT NOT NULL,
      assistant_message_id TEXT NOT NULL,
      model_used TEXT NOT NULL,
      provider_mode TEXT NOT NULL,
      system_prompt TEXT NOT NULL,
      messages_json TEXT NOT NULL,
      state_snapshot_json TEXT NOT NULL,
      lorebook_evaluations_json TEXT NOT NULL,
      injected_lorebook_ids_json TEXT NOT NULL,
      latency_ms INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );
  `);

  await withDbWrite(() => db.transaction(async (tx) => {
    const existing = await tx
      .select()
      .from(schema.works)
      .where(eq(schema.works.id, DEFAULT_WORK_ID))
      .limit(1);

    if (existing.length === 0) {
      const now = new Date().toISOString();
      await tx.insert(schema.works).values({
        id: DEFAULT_WORK_ID,
        slug: "my-roommate-is-a-streamer",
        title: WORK_V3_FINAL.meta.title,
        description: WORK_V3_FINAL.meta.description,
        activeDraftRevision: 3,
        latestVersionId: VERSION_V3_ID,
        createdAt: now,
        updatedAt: now,
      });

      await tx.insert(schema.workDrafts).values({
        workId: DEFAULT_WORK_ID,
        revision: 3,
        documentJson: JSON.stringify(WORK_V3_FINAL),
        updatedAt: now,
      });

      await tx.insert(schema.workVersions).values([
        {
          id: VERSION_V1_ID,
          workId: DEFAULT_WORK_ID,
          versionNumber: 1,
          label: "v1 · 初始版（纯私信对话）",
          changeSummary: "创建《我的合租室友是主播》初始作品：私信页面、角色林小满、开场消息与基础合租公约世界书。",
          documentJson: JSON.stringify(WORK_V1_INITIAL),
          createdAt: now,
        },
        {
          id: VERSION_V2_ID,
          workId: DEFAULT_WORK_ID,
          versionNumber: 2,
          label: "v2 · 界面修改版（客厅 + 茶几热区）",
          changeSummary: "新增可交互客厅场景、私信→客厅入口、复用动作「放下夜宵」并调整为茶几桌面热区。",
          documentJson: JSON.stringify(WORK_V2_UI_MODIFIED),
          createdAt: now,
        },
        {
          id: VERSION_V3_ID,
          workId: DEFAULT_WORK_ID,
          versionNumber: 3,
          label: "v3 · 最终版（界面 + 条件世界书）",
          changeSummary: "新增独立世界书条目「直播间隐藏福利：室友专属免单券」，支持关键词条件触发与上下文验证。",
          documentJson: JSON.stringify(WORK_V3_FINAL),
          createdAt: now,
        },
      ]);
    }
  }));
}

export async function ensureDbReady() {
  if (!globalForDb.__sceneDraftInitPromise) {
    globalForDb.__sceneDraftInitPromise = initTablesAndSeed().catch((error) => {
      globalForDb.__sceneDraftInitPromise = undefined;
      throw error;
    });
  }
  await globalForDb.__sceneDraftInitPromise;
}
