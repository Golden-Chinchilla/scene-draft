import fs from "node:fs";
import path from "node:path";
import { createClient } from "@libsql/client";
import { drizzle } from "drizzle-orm/libsql";
import * as schema from "./schema";

const databaseUrl = process.env.DATABASE_URL || "file:./data/scene-draft.db";

// Ensure directory exists for local SQLite file URLs
if (databaseUrl.startsWith("file:")) {
  const relPath = databaseUrl.replace(/^file:/, "");
  const absPath = path.isAbsolute(relPath) ? relPath : path.resolve(process.cwd(), relPath);
  fs.mkdirSync(path.dirname(absPath), { recursive: true });
}

const globalForDb = globalThis as unknown as {
  __sceneDraftClient?: ReturnType<typeof createClient>;
};

const client =
  globalForDb.__sceneDraftClient ??
  createClient({
    url: databaseUrl,
  });

if (process.env.NODE_ENV !== "production") {
  globalForDb.__sceneDraftClient = client;
}

export const db = drizzle(client, { schema });

export const databaseScope = () => client;
export const executeSchema = (sql: string) => client.executeMultiple(sql);
export const runDbTransaction = db.transaction.bind(db) as typeof db.transaction;
