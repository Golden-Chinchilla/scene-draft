import { AsyncLocalStorage } from "node:async_hooks";

type SqlValue = string | number | ArrayBuffer | null;

export type DurableDatabaseStorage = {
  sql: {
    exec(statement: string, ...params: SqlValue[]): {
      raw(): Iterable<SqlValue[]>;
    };
  };
  transaction<T>(callback: () => Promise<T>): Promise<T>;
  transactionSync<T>(callback: () => T): T;
};

// OpenNext bundles the route modules separately from the Worker entry point.
const workerGlobal = globalThis as typeof globalThis & {
  __sceneDraftStorageContext?: AsyncLocalStorage<DurableDatabaseStorage>;
};
export const durableStorageContext = workerGlobal.__sceneDraftStorageContext ??=
  new AsyncLocalStorage<DurableDatabaseStorage>();
