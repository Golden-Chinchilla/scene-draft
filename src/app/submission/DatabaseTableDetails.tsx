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
  "work_drafts.document_json": { note: "WorkDocument JSON（见下方展开）" },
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
  "work_versions.document_json": { note: "冻结 WorkDocument JSON（见下方展开）" },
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

type DocFieldRow = {
  path: string;
  depth: 0 | 1 | 2 | 3;
  type: string;
  constraint: string;
  enums?: readonly string[];
  note?: string;
  branch?: string;
};

const workDocumentFields: readonly DocFieldRow[] = [
  // 1. meta
  { path: "meta", depth: 0, type: "object", constraint: "必填", note: "作品基础信息" },
  { path: "title", depth: 1, type: "string", constraint: "非空", note: "作品标题" },
  { path: "subtitle", depth: 1, type: "string", constraint: '默认 ""', note: "副标题" },
  { path: "theme", depth: 1, type: "string", constraint: '默认 "合租日常 · 互动轻小说"', note: "题材标签" },
  { path: "description", depth: 1, type: "string", constraint: '默认 ""', note: "作品简介" },

  // 2. character
  { path: "character", depth: 0, type: "object", constraint: "必填", note: "主角人设与展示信息" },
  { path: "id", depth: 1, type: "string", constraint: "非空", note: "角色唯一 ID" },
  { path: "name", depth: 1, type: "string", constraint: "非空", note: "角色名（如林小满）" },
  { path: "handle", depth: 1, type: "string", constraint: "非空", note: "账号/昵称标识" },
  { path: "avatar", depth: 1, type: "string", constraint: '默认 ""', note: "头像资源路径" },
  { path: "role", depth: 1, type: "string", constraint: "非空", note: "角色身份定位" },
  { path: "statusBadge", depth: 1, type: "string", constraint: '默认 ""', note: "在线状态角标" },
  { path: "persona", depth: 1, type: "string", constraint: "非空", note: "性格与背景设定" },
  { path: "speakingStyle", depth: 1, type: "string", constraint: "非空", note: "说话口吻与风格" },
  { path: "relationship", depth: 1, type: "string", constraint: "非空", note: "与玩家的关系设定" },

  // 3. opening
  { path: "opening", depth: 0, type: "object", constraint: "必填", note: "新会话开场配置" },
  { path: "initialPageId", depth: 1, type: "string", constraint: "非空", note: "开场进入的 page.id" },
  { path: "initialState", depth: 1, type: "Record<string, StateValue>", constraint: "默认 {}", note: "初始状态键值（string | number | boolean）" },
  { path: "messages[]", depth: 1, type: "OpeningMessage[]", constraint: "至少 1 条", note: "开场预置消息列表" },
  { path: "id", depth: 2, type: "string", constraint: "非空", note: "开场消息 ID" },
  { path: "sender", depth: 2, type: "enum", constraint: "必填", enums: ["character", "system", "player"] },
  { path: "content", depth: 2, type: "string", constraint: "非空", note: "消息正文" },
  { path: "timestampLabel", depth: 2, type: "string", constraint: '默认 "23:42"', note: "气泡显示时间标签" },

  // 4. stateSchema
  { path: "stateSchema[]", depth: 0, type: "StateVariable[]", constraint: "默认 []", note: "游戏状态变量声明" },
  { path: "key", depth: 1, type: "string", constraint: "非空", note: "状态键名（如 affection、snack_delivered）" },
  { path: "label", depth: 1, type: "string", constraint: "非空", note: "状态展示名" },
  { path: "type", depth: 1, type: "enum", constraint: "必填", enums: ["boolean", "number", "string"] },
  { path: "defaultValue", depth: 1, type: "StateValue", constraint: "必填", note: "默认值（string | number | boolean）" },
  { path: "description", depth: 1, type: "string", constraint: '默认 ""', note: "变量用途说明" },

  // 5. actions
  { path: "actions", depth: 0, type: "Record<string, ActionDefinition>", constraint: "默认 {}", note: "动作字典，按 actionId 索引供页面复用" },
  { path: "id", depth: 1, type: "string", constraint: "非空", note: "动作 ID（如 action_put_midnight_snack）" },
  { path: "name", depth: 1, type: "string", constraint: "非空", note: "动作名称" },
  { path: "description", depth: 1, type: "string", constraint: '默认 ""', note: "动作说明" },
  { path: "condition", depth: 1, type: "StateCondition", constraint: "可选", note: "触发前置条件（key / operator / value）" },
  { path: "key", depth: 2, type: "string", constraint: "非空", note: "被判断的状态键" },
  { path: "operator", depth: 2, type: "enum", constraint: '默认 "eq"', enums: ["eq", "neq", "gt", "gte", "lt", "lte"] },
  { path: "value", depth: 2, type: "StateValue", constraint: "必填", note: "比较目标值" },
  { path: "onceStateKey", depth: 1, type: "string", constraint: "可选", note: "一次性动作标记键（为 true 时不再重复触发）" },
  { path: "completedLabel", depth: 1, type: "string", constraint: "可选", note: "完成后按钮/提示文案" },
  { path: "effects[]", depth: 1, type: "ActionEffect[]", constraint: "至少 1 条", note: "按 type 区分 5 种声明式效果" },
  { path: "type = set_state", depth: 2, branch: "效果分支", type: "object", constraint: "必填", note: "含 key (string)、value (StateValue)" },
  { path: "type = increment_state", depth: 2, branch: "效果分支", type: "object", constraint: "必填", note: "含 key (string)、delta (number)" },
  { path: "type = navigate", depth: 2, branch: "效果分支", type: "object", constraint: "必填", note: "含 targetPageId (string)" },
  { path: "type = append_system_event", depth: 2, branch: "效果分支", type: "object", constraint: "必填", note: "含 text (string)，写入 session_messages" },
  { path: "type = toast", depth: 2, branch: "效果分支", type: "object", constraint: "必填", note: "含 message (string)，前端轻提示" },

  // 6. pages
  { path: "pages[]", depth: 0, type: "PageDefinition[]", constraint: "至少 1 页", note: "判别联合数组，按 layout 区分私信页与互动场景页" },
  { path: "layout = dm_chat", depth: 1, branch: "私信页", type: "DmChatPage", constraint: "布局分支", note: "手机私信聊天页面" },
  { path: "id / title", depth: 2, type: "string", constraint: "非空", note: "页面 ID 与标题" },
  { path: "headerSubtitle", depth: 2, type: "string", constraint: '默认 "在线 · 手机私信"', note: "顶栏副标题" },
  { path: "theme", depth: 2, type: "enum", constraint: '默认 "im_dark"', enums: ["im_dark", "im_light"] },
  { path: "quickActions[]", depth: 2, type: "QuickAction[]", constraint: "默认 []", note: "私信快捷入口（如「去客厅看看」）" },
  { path: "id / label / actionId", depth: 3, type: "string", constraint: "非空", note: "入口 ID、文案与绑定的动作 ID" },
  { path: "subtitle / icon", depth: 3, type: "string", constraint: "可选", note: "辅助说明与图标名" },
  { path: "style", depth: 3, type: "enum", constraint: '默认 "pill"', enums: ["pill", "card"] },
  { path: "visibleWhen", depth: 3, type: "StateCondition", constraint: "可选", note: "可见性条件（key / operator / value）" },

  { path: "layout = interactive_scene", depth: 1, branch: "场景页", type: "InteractiveScenePage", constraint: "布局分支", note: "带背景图与可交互元素的场景页" },
  { path: "id / title / backgroundImage", depth: 2, type: "string", constraint: "非空", note: "页面 ID、标题与背景图路径" },
  { path: "subtitle / ambientTag", depth: 2, type: "string", constraint: "有默认值", note: "场景描述与环境角标" },
  { path: "elements[]", depth: 2, type: "SceneElement[]", constraint: "默认 []", note: "按 kind 区分 3 种场景元素" },
  { path: "kind = button", depth: 3, branch: "元素分支", type: "object", constraint: "按钮元素", enums: ["bottom_bar", "top_right", "floating"], note: "id / label / description / icon / actionId / position / style(primary|secondary|ghost) / visibleWhen" },
  { path: "kind = hotspot", depth: 3, branch: "元素分支", type: "object", constraint: "热区元素", note: "id / label / hint / actionId / pulse(默认 true) / visibleWhen / rect { x, y, width, height }（百分比坐标，宽高至少为 4）" },
  { path: "kind = status_badge", depth: 3, branch: "元素分支", type: "object", constraint: "状态徽章", enums: ["top_left", "top_right"], note: "id / label / stateKey / trueText / falseText / position" },

  // 7. lorebook
  { path: "lorebook[]", depth: 0, type: "LorebookEntry[]", constraint: "默认 []", note: "条件世界书条目列表" },
  { path: "id / title / content", depth: 1, type: "string", constraint: "非空", note: "条目 ID、标题与注入到 Prompt 的设定正文" },
  { path: "enabled", depth: 1, type: "boolean", constraint: "默认 true", note: "是否启用该条目" },
  { path: "priority", depth: 1, type: "integer", constraint: "默认 50", note: "1–100，高优先级优先在预算内注入" },
  { path: "description", depth: 1, type: "string", constraint: '默认 ""', note: "给作者看的触发说明" },
  { path: "trigger", depth: 1, type: "LorebookTrigger", constraint: "必填", note: "本条世界书的触发规则" },
  { path: "mode", depth: 2, type: "enum", constraint: "必填", enums: ["keywords_any", "keywords_all", "state_match", "always"] },
  { path: "keywords[]", depth: 2, type: "string[]", constraint: "默认 []", note: "触发关键词列表（如「免单券」「满崽请客」）" },
  { path: "stateCondition", depth: 2, type: "StateCondition", constraint: "可选", note: "状态匹配条件（key / operator / value）" },
];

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

      <h4 className={styles.schemaSubheading} id="work-document-schema">核心 JSON 文档结构</h4>
      <details className={styles.disclosure}>
        <summary>
          <span className={styles.schemaName}>
            <span>作品文档完整结构</span>
            <code>document_json · WorkDocument</code>
          </span>
          <span className={styles.schemaCount}>
            7 个顶层字段（含全部嵌套）
            <ChevronDown size={16} aria-hidden="true" />
          </span>
        </summary>
        <table className={styles.schemaColumns} aria-label="document_json 完整嵌套字段">
          <thead>
            <tr>
              <th scope="col">字段路径</th>
              <th scope="col">类型</th>
              <th scope="col">约束 / 默认</th>
              <th scope="col">取值范围与说明</th>
            </tr>
          </thead>
          <tbody>
            {workDocumentFields.map((row, index) => (
              <tr
                key={`${row.path}-${index}`}
                className={row.depth === 0 ? styles.schemaRootRow : undefined}
              >
                <th scope="row">
                  <span className={styles.schemaTreeCell} data-depth={row.depth}>
                    {row.depth > 0 && <span className={styles.schemaTreeGuide} aria-hidden="true">└</span>}
                    {row.branch && <span className={styles.schemaBranchTag}>{row.branch}</span>}
                    <code>{row.path}</code>
                  </span>
                </th>
                <td><code>{row.type}</code></td>
                <td>{row.constraint}</td>
                <td>
                  <span className={styles.schemaRange}>
                    {row.enums && (
                      <span className={styles.schemaEnums}>
                        {row.enums.map((val) => (
                          <code key={val} className={styles.schemaEnumPill}>{val}</code>
                        ))}
                      </span>
                    )}
                    {row.note && <span className={styles.schemaRangeNote}>{row.note}</span>}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </section>
  );
}
