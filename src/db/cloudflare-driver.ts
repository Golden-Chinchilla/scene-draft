import { drizzle } from "drizzle-orm/sqlite-proxy";
import { durableStorageContext } from "./cloudflare-context";
import * as schema from "./schema";

export function databaseScope() {
  const storage = durableStorageContext.getStore();
  if (!storage) throw new Error("SceneDraft database storage is unavailable");
  return storage;
}

type Statement = {
  sql: string;
  params: (string | number | ArrayBuffer | boolean | null)[];
  method: string;
};

function query({ sql, params, method }: Statement) {
  const args = params.map((value) => typeof value === "boolean" ? Number(value) : value);
  const rows = Array.from(databaseScope().sql.exec(sql, ...args).raw());
  return { rows: method === "get" ? rows[0] : rows };
}

export const db = drizzle(
  async (sql, params, method) => query({ sql, params, method }),
  async (statements) => databaseScope().transactionSync(() => statements.map(query)),
  { schema }
);

export async function executeSchema(sql: string) {
  databaseScope().sql.exec(sql);
}

export function runDbTransaction<T>(callback: (tx: typeof db) => Promise<T>) {
  return databaseScope().transaction(() => callback(db));
}
