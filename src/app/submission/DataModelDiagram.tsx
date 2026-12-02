"use client";

import { useState } from "react";
import { useReducedMotion } from "motion/react";
import styles from "./submission.module.css";

type FocusId = "all" | "authoring" | "publish" | "runtime";

type TableCard = {
  id: "drafts" | "proposals" | "versions" | "sessions" | "runtime_children";
  domain: string;
  tableName: string;
  extraTables?: string;
  x: number;
  y: number;
  w: number;
  h: number;
  accent: string;
  tint: string;
  fields: readonly { name: string; note: string; key?: "PK" | "FK" }[];
  rule: string;
  activeIn: readonly FocusId[];
};

type RelationEdge = {
  id: string;
  d: string;
  label: string;
  labelX: number;
  labelY: number;
  color: string;
  dashed?: boolean;
  activeIn: readonly FocusId[];
};

const FOCUS_OPTIONS: readonly { id: FocusId; label: string; caption: string }[] = [
  {
    id: "all",
    label: "全景关系",
    caption: "9 张 SQLite / LibSQL 表按「草稿 → 提案 → 快照 → 会话」划分读写边界，核心业务结构存在 JSON 文档字段中。",
  },
  {
    id: "authoring",
    label: "① 提案审核边界",
    caption: "AI 提案先写入 agent_proposals；只有经过 validateAndPreviewPatch 复核且 revision 未冲突，才更新 work_drafts；失败仅改提案状态。",
  },
  {
    id: "publish",
    label: "② 快照隔离边界",
    caption: "每次发布向 work_versions 只追加一份完整 WorkDocument 快照，分配独立 versionId；草稿继续编辑或提案失败均不影响旧版。",
  },
  {
    id: "runtime",
    label: "③ 游玩会话边界",
    caption: "试玩会话按 version_id 只读作品快照，运行时状态、场景事件、记忆摘要与上下文追踪全部隔离写入当前会话的四张表。",
  },
];

const TABLE_CARDS: readonly TableCard[] = [
  {
    id: "drafts",
    domain: "创作草稿",
    tableName: "work_drafts",
    extraTables: "works · work_owners",
    x: 16,
    y: 26,
    w: 236,
    h: 164,
    accent: "#a23311",
    tint: "#fff6ef",
    fields: [
      { name: "work_id", note: "作品主键", key: "PK" },
      { name: "revision", note: "乐观锁修订号" },
      { name: "document_json", note: "WorkDocument" },
      { name: "updated_at", note: "最近编辑时间" },
    ],
    rule: "受 revision 并发保护",
    activeIn: ["all", "authoring", "publish"],
  },
  {
    id: "proposals",
    domain: "AI 修改提案",
    tableName: "agent_proposals",
    x: 16,
    y: 222,
    w: 236,
    h: 180,
    accent: "#b45309",
    tint: "#fffbeb",
    fields: [
      { name: "id", note: "提案主键", key: "PK" },
      { name: "work_id", note: "所属作品", key: "FK" },
      { name: "base_draft_revision", note: "基准修订号" },
      { name: "status", note: "pending/applied/failed" },
      { name: "payload_json", note: "PatchOperation[]" },
    ],
    rule: "校验失败仅写此表（409）",
    activeIn: ["all", "authoring"],
  },
  {
    id: "versions",
    domain: "发布快照",
    tableName: "work_versions",
    x: 344,
    y: 112,
    w: 244,
    h: 176,
    accent: "#0f766e",
    tint: "#f0fdfa",
    fields: [
      { name: "id", note: "versionId", key: "PK" },
      { name: "work_id", note: "所属作品", key: "FK" },
      { name: "version_number", note: "递增版本号" },
      { name: "label", note: "版本标题" },
      { name: "document_json", note: "冻结完整快照" },
    ],
    rule: "只追加不覆盖 · 试玩只读",
    activeIn: ["all", "publish", "runtime"],
  },
  {
    id: "sessions",
    domain: "游玩会话",
    tableName: "play_sessions",
    x: 680,
    y: 26,
    w: 244,
    h: 164,
    accent: "#1d4ed8",
    tint: "#eff6ff",
    fields: [
      { name: "id", note: "sessionId", key: "PK" },
      { name: "version_id", note: "绑定版本快照", key: "FK" },
      { name: "current_page_id", note: "当前所在页面" },
      { name: "state_json", note: "好感 / 场景状态" },
    ],
    rule: "动作只更新当前会话",
    activeIn: ["all", "runtime"],
  },
  {
    id: "runtime_children",
    domain: "会话记录与追踪（3 张子表）",
    tableName: "session_messages",
    extraTables: "session_memories · session_turn_traces",
    x: 680,
    y: 222,
    w: 424,
    h: 170,
    accent: "#4338ca",
    tint: "#eef2ff",
    fields: [
      { name: "session_messages", note: "player / character / system 场景事件", key: "FK" },
      { name: "session_memories", note: "长对话压缩摘要与检查点", key: "FK" },
      { name: "session_turn_traces", note: "systemPrompt + injected_lorebook_ids", key: "FK" },
    ],
    rule: "按 session_id 关联 · 供上下文组装与核对",
    activeIn: ["all", "runtime"],
  },
];

const RELATIONS: readonly RelationEdge[] = [
  {
    id: "rel_prop_draft",
    d: "M 134 222 L 134 190",
    label: "复核通过后写入",
    labelX: 134,
    labelY: 207,
    color: "#b45309",
    activeIn: ["all", "authoring"],
  },
  {
    id: "rel_draft_ver",
    d: "M 252 108 C 296 108, 298 164, 344 164",
    label: "同事务追加快照",
    labelX: 298,
    labelY: 122,
    color: "#0f766e",
    activeIn: ["all", "publish"],
  },
  {
    id: "rel_ver_sess",
    d: "M 588 164 C 632 164, 634 108, 680 108",
    label: "按 version_id 只读",
    labelX: 634,
    labelY: 122,
    color: "#0f766e",
    dashed: true,
    activeIn: ["all", "runtime"],
  },
  {
    id: "rel_sess_children",
    d: "M 802 190 L 802 222",
    label: "1 : N 写入消息与追踪",
    labelX: 802,
    labelY: 207,
    color: "#4338ca",
    activeIn: ["all", "runtime"],
  },
];

const BOUNDARY_SUMMARIES: readonly {
  focus: FocusId;
  title: string;
  tables: string;
  responsibility: string;
  boundary: string;
}[] = [
  {
    focus: "authoring",
    title: "作品草稿",
    tables: "works · work_drafts · work_owners",
    responsibility: "存储角色、页面、动作、状态定义与世界书（WorkDocument JSON）。",
    boundary: "写入前核验 revision 乐观锁，防止并发覆盖。",
  },
  {
    focus: "authoring",
    title: "修改提案",
    tables: "agent_proposals",
    responsibility: "保存作者指令、PatchOperation[] 补丁明细与校验报告。",
    boundary: "复核通过才写草稿；409 拦截时仅此表记为 failed。",
  },
  {
    focus: "publish",
    title: "发布版本",
    tables: "work_versions",
    responsibility: "每次发布冻结一份完整 WorkDocument，分配独立 versionId。",
    boundary: "只追加不覆盖，试玩端按 version_id 稳定读取。",
  },
  {
    focus: "runtime",
    title: "游玩会话",
    tables: "play_sessions · session_messages · session_memories · session_turn_traces",
    responsibility: "分别保存页面与状态、对话与场景事件、摘要记忆和每轮 Prompt 追踪。",
    boundary: "按 session_id 隔离写入，动作与对话只影响当前会话。",
  },
];

export function DataModelDiagram() {
  const [focus, setFocus] = useState<FocusId>("all");
  const reduceMotion = useReducedMotion();
  const activeOption = FOCUS_OPTIONS.find((item) => item.id === focus) ?? FOCUS_OPTIONS[0];

  return (
    <div className={styles.erWrap}>
      <div className={styles.erTop}>
        <div className={styles.erPills} role="group" aria-label="按读写边界高亮数据表">
          {FOCUS_OPTIONS.map((option) => (
            <button
              key={option.id}
              type="button"
              className={styles.phasePill}
              aria-pressed={focus === option.id}
              onClick={() => setFocus(option.id)}
            >
              {option.label}
            </button>
          ))}
        </div>
        <p className={styles.erCaption}>{activeOption.caption}</p>
      </div>

      <div className={styles.erCanvasWrap}>
        <svg
          className={styles.erSvg}
          viewBox="0 0 1120 412"
          role="img"
          aria-label="SceneDraft 核心数据库表结构与读写边界关系图"
        >
          <defs>
            <marker id="er-arrow-amber" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto">
              <path d="M 1 1.5 L 8.5 5 L 1 8.5 z" fill="#b45309" />
            </marker>
            <marker id="er-arrow-teal" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto">
              <path d="M 1 1.5 L 8.5 5 L 1 8.5 z" fill="#0f766e" />
            </marker>
            <marker id="er-arrow-indigo" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto">
              <path d="M 1 1.5 L 8.5 5 L 1 8.5 z" fill="#4338ca" />
            </marker>
            <marker id="er-arrow-dim" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
              <path d="M 1 1.5 L 8.5 5 L 1 8.5 z" fill="#c5bcb0" />
            </marker>
          </defs>

          {/* Relations */}
          {RELATIONS.map((rel) => {
            const active = rel.activeIn.includes(focus);
            const marker = !active
              ? "url(#er-arrow-dim)"
              : rel.color === "#b45309"
                ? "url(#er-arrow-amber)"
                : rel.color === "#4338ca"
                  ? "url(#er-arrow-indigo)"
                  : "url(#er-arrow-teal)";

            return (
              <g key={`${focus}-${rel.id}`} style={{ opacity: active ? 1 : 0.22 }}>
                <path
                  d={rel.d}
                  fill="none"
                  stroke={active ? rel.color : "#c5bcb0"}
                  strokeWidth={active ? 2.2 : 1.4}
                  strokeDasharray={rel.dashed ? "5 4" : undefined}
                  markerEnd={marker}
                />
                {active && !reduceMotion && (
                  <circle r={3.8} fill={rel.color} stroke="#fff" strokeWidth={1.3}>
                    <animateMotion dur="2.2s" repeatCount="indefinite" path={rel.d} />
                  </circle>
                )}
                <rect
                  x={rel.labelX - 58}
                  y={rel.labelY - 10}
                  width={116}
                  height={20}
                  rx={10}
                  fill="#fff"
                  stroke={active ? rel.color : "#ded6ca"}
                  strokeWidth={1}
                />
                <text
                  x={rel.labelX}
                  y={rel.labelY + 3.5}
                  textAnchor="middle"
                  className={styles.erRelText}
                  fill={active ? rel.color : "#8c8378"}
                >
                  {rel.label}
                </text>
              </g>
            );
          })}

          {/* Table Schema Cards */}
          {TABLE_CARDS.map((card) => {
            const active = card.activeIn.includes(focus);
            return (
              <g key={card.id} style={{ opacity: active ? 1 : 0.34, transition: "opacity 0.2s ease" }}>
                <rect
                  x={card.x}
                  y={card.y}
                  width={card.w}
                  height={card.h}
                  rx={10}
                  fill={active ? card.tint : "#fdfcf9"}
                  stroke={active ? card.accent : "#d8d0c4"}
                  strokeWidth={active ? 1.8 : 1.1}
                />
                {/* Table Header */}
                <path
                  d={`M ${card.x + 10} ${card.y} H ${card.x + card.w - 10} Q ${card.x + card.w} ${card.y} ${card.x + card.w} ${card.y + 10} V ${card.y + 42} H ${card.x} V ${card.y + 10} Q ${card.x} ${card.y} ${card.x + 10} ${card.y} Z`}
                  fill={active ? card.accent : "#7e756b"}
                />
                <text x={card.x + 12} y={card.y + 18} className={styles.erDomainText}>
                  {card.domain}
                </text>
                <text x={card.x + 12} y={card.y + 34} className={styles.erTableText}>
                  {card.tableName}
                  {card.extraTables ? ` (+ ${card.extraTables})` : ""}
                </text>

                {/* Columns */}
                {card.fields.map((field, fIdx) => {
                  const rowY = card.y + 59 + fIdx * 18.5;
                  return (
                    <g key={field.name}>
                      {field.key && (
                        <>
                          <rect
                            x={card.x + 10}
                            y={rowY - 10}
                            width={22}
                            height={14}
                            rx={3}
                            fill={field.key === "PK" ? "#211d19" : "#e7dfd3"}
                          />
                          <text
                            x={card.x + 21}
                            y={rowY + 0.5}
                            textAnchor="middle"
                            className={styles.erKeyText}
                            fill={field.key === "PK" ? "#fff" : "#5e5951"}
                          >
                            {field.key}
                          </text>
                        </>
                      )}
                      <text x={card.x + (field.key ? 38 : 12)} y={rowY + 1} className={styles.erFieldName}>
                        {field.name}
                      </text>
                      <text x={card.x + card.w - 11} y={rowY + 1} textAnchor="end" className={styles.erFieldNote}>
                        {field.note}
                      </text>
                    </g>
                  );
                })}

                {/* Footer boundary strip */}
                <line
                  x1={card.x + 10}
                  y1={card.y + card.h - 26}
                  x2={card.x + card.w - 10}
                  y2={card.y + card.h - 26}
                  stroke={active ? card.accent : "#ded6ca"}
                  strokeOpacity={0.28}
                />
                <text x={card.x + 12} y={card.y + card.h - 10} className={styles.erRuleText} fill={active ? card.accent : "#7d7469"}>
                  {card.rule}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {/* Concise table-backed boundary summary cards */}
      <div className={styles.boundaries}>
        {BOUNDARY_SUMMARIES.map((item) => (
          <article
            key={item.title}
            className={styles.boundaryCard}
            data-dim={focus !== "all" && focus !== item.focus}
          >
            <h4>{item.title}</h4>
            <code className={styles.boundaryTables}>{item.tables}</code>
            <p>{item.responsibility}</p>
            <strong>{item.boundary}</strong>
          </article>
        ))}
      </div>
    </div>
  );
}
