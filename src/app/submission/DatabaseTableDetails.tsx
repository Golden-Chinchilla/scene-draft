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
              </tr>
            </thead>
            <tbody>
              {columns.map((column) => (
                <tr key={column.name}>
                  <th scope="row"><code>{column.name}</code></th>
                  <td><code>{column.getSQLType().toUpperCase()}</code></td>
                  <td>
                    {[
                      column.primary ? "主键" : column.notNull ? "非空" : "可为空",
                      column.isUnique && "唯一",
                    ].filter(Boolean).join(" · ")}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </details>
      ))}
    </section>
  );
}
