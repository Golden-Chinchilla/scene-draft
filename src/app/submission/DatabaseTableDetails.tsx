import { getTableColumns, getTableName } from "drizzle-orm";
import { ChevronDown } from "lucide-react";
import * as schema from "@/db/schema";
import styles from "./submission.module.css";

const tableLabels = {
  works: "作品",
  workDrafts: "作品草稿",
  workOwners: "作品归属",
  agentProposals: "AI 修改提案",
  workVersions: "发布版本",
  playSessions: "试玩会话",
  sessionMessages: "会话消息",
  sessionMemories: "会话摘要",
  sessionTurnTraces: "对话轮次追踪",
} satisfies Record<keyof typeof schema, string>;

type ValueSpec = {
  enums?: readonly string[];
  note?: string;
};

const columnValueSpecs: Record<string, ValueSpec> = {
  "works.active_draft_revision": { note: ">= 1（默认 1）" },
  "works.description": { note: '默认 ""' },
  "work_drafts.revision": { note: ">= 1（默认 1，乐观锁递增）" },
  "work_drafts.document_json": { note: "WorkDocument JSON" },
  "work_owners.token_hash": { note: "SHA-256 哈希" },
  "agent_proposals.base_draft_revision": { note: ">= 0" },
  "agent_proposals.status": {
    enums: ["pending", "applied", "rejected", "failed"],
    note: "默认 pending",
  },
  "agent_proposals.payload_json": { note: "AgentProposalPayload JSON" },
  "agent_proposals.validation_json": { note: "ValidationResult JSON" },
  "work_versions.version_number": { note: ">= 1（按作品递增）" },
  "work_versions.change_summary": { note: '默认 ""' },
  "work_versions.document_json": { note: "冻结 WorkDocument JSON" },
  "play_sessions.state_json": { note: "Record<string, StateValue> JSON" },
  "session_messages.sender": {
    enums: ["character", "player", "system"],
  },
  "session_turn_traces.provider_mode": {
    enums: ["live_llm", "mock_fallback"],
  },
  "session_turn_traces.messages_json": { note: "对话消息数组 JSON" },
  "session_turn_traces.state_snapshot_json": { note: "状态快照 JSON" },
  "session_turn_traces.lorebook_evaluations_json": { note: "LorebookEvalResult[] JSON" },
  "session_turn_traces.injected_lorebook_ids_json": { note: "string[] JSON" },
  "session_turn_traces.latency_ms": { note: ">= 0（毫秒，默认 0）" },
};

const tables = (Object.keys(tableLabels) as (keyof typeof tableLabels)[]).map((key) => {
  const table = schema[key];
  return {
    name: getTableName(table),
    label: tableLabels[key],
    columns: Object.values(getTableColumns(table)),
  };
});

export function DatabaseTableDetails() {
  return (
    <section className={styles.schemaDetails} id="database-tables" aria-labelledby="database-tables-title">
      <h4 id="database-tables-title">{tables.length} 张数据表的字段</h4>
      {tables.map(({ name, label, columns }) => (
        <details className={styles.disclosure} key={name}>
          <summary>
            <span className={styles.schemaName}>
              <span>{label}</span>
              <code>{name}</code>
            </span>
            <span className={styles.schemaCount}>
              {columns.length} 个字段
              <ChevronDown size={16} aria-hidden="true" />
            </span>
          </summary>
          <table className={styles.schemaColumns} aria-label={`${name} 字段`}>
            <thead>
              <tr>
                <th scope="col">字段名</th>
                <th scope="col">类型</th>
                <th scope="col">约束</th>
                <th scope="col">取值范围</th>
              </tr>
            </thead>
            <tbody>
              {columns.map((column) => {
                const spec = columnValueSpecs[`${name}.${column.name}`];
                return (
                  <tr key={column.name}>
                    <th scope="row"><code>{column.name}</code></th>
                    <td><code>{column.getSQLType().toUpperCase()}</code></td>
                    <td>
                      {[
                        column.primary ? "主键" : column.notNull ? "非空" : "可为空",
                        column.isUnique && "唯一",
                      ].filter(Boolean).join(" · ")}
                    </td>
                    <td>
                      {spec ? (
                        <span className={styles.schemaRange}>
                          {spec.enums && (
                            <span className={styles.schemaEnums}>
                              {spec.enums.map((val) => (
                                <code key={val} className={styles.schemaEnumPill}>{val}</code>
                              ))}
                            </span>
                          )}
                          {spec.note && <span className={styles.schemaRangeNote}>{spec.note}</span>}
                        </span>
                      ) : (
                        <span className={styles.schemaRangeEmpty}>—</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </details>
      ))}
    </section>
  );
}
