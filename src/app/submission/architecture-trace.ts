export type NodeId =
  | "ui_editor"
  | "ui_player"
  | "api_propose"
  | "api_apply"
  | "api_sessions"
  | "api_actions"
  | "api_messages"
  | "svc_llm_propose"
  | "svc_validate"
  | "svc_action"
  | "svc_context"
  | "svc_llm_chat"
  | "db_drafts"
  | "db_proposals"
  | "db_versions"
  | "db_sessions"
  | "db_messages"
  | "db_traces";

export type LayerId = "ui" | "api" | "service" | "db";

export type SystemNode = {
  id: NodeId;
  layer: LayerId;
  title: string;
  subtitle: string;
  code: string;
  x: number;
  y: number;
  w: number;
  h: number;
  defaultInfo: {
    input: string;
    work: string;
    output: string;
  };
};

export type EdgeId =
  | "e_editor_propose"
  | "e_propose_editor"
  | "e_editor_apply"
  | "e_apply_editor"
  | "e_player_sessions"
  | "e_sessions_player"
  | "e_player_actions"
  | "e_actions_player"
  | "e_player_messages"
  | "e_messages_player"
  | "e_propose_drafts"
  | "e_propose_llm"
  | "e_llm_validate"
  | "e_validate_proposals"
  | "e_apply_validate"
  | "e_validate_drafts"
  | "e_validate_versions"
  | "e_sessions_versions"
  | "e_sessions_sessionsdb"
  | "e_sessions_messagesdb"
  | "e_actions_versions"
  | "e_actions_sessionsdb"
  | "e_actions_exec"
  | "e_exec_sessionsdb"
  | "e_exec_messagesdb"
  | "e_messages_context"
  | "e_messagesdb_context"
  | "e_context_llmchat"
  | "e_llmchat_messagesdb"
  | "e_llmchat_tracesdb";

export type SystemEdge = {
  id: EdgeId;
  from: NodeId;
  to: NodeId;
  d: string;
  labelPos: { x: number; y: number };
  direction: "forward" | "return" | "read";
};

export type Tone = "default" | "error" | "success";

export type TraceStep = {
  id: string;
  phaseIndex: number;
  title: string;
  shortLabel: string;
  nodeId: NodeId;
  secondaryNodes?: NodeId[];
  protectedNodes?: NodeId[];
  activeEdges: EdgeId[];
  edgeLabel?: string;
  tone?: Tone;
  code: string;
  input: string;
  work: string;
  output: string;
  uiBadge?: {
    target: "ui_editor" | "ui_player";
    text: string;
    tone?: Tone;
  };
  playerPreview?: {
    screen: "scene" | "dm";
    snackPlaced: boolean;
    affinity: number;
    statusText: string;
    playerMessage?: string;
    replyText?: string;
    lorebookHit?: "none" | "miss" | "hit";
  };
};

export type ScenarioId = "edit-publish" | "failure-recovery" | "play-context";

export type ScenarioPhase = {
  id: string;
  label: string;
  startStep: number;
};

export type TraceScenario = {
  id: ScenarioId;
  order: number;
  title: string;
  summary: string;
  triggerLabel: string;
  triggerTarget: "ui_editor" | "ui_player";
  phases: readonly ScenarioPhase[];
  steps: readonly TraceStep[];
};

export const CANVAS_WIDTH = 1120;
export const CANVAS_HEIGHT = 608;

export const SYSTEM_LANES: readonly {
  id: LayerId;
  title: string;
  subtitle: string;
  x: number;
  w: number;
}[] = [
  { id: "ui", title: "前端界面", subtitle: "用户操作与渲染", x: 14, w: 224 },
  { id: "api", title: "API 路由", subtitle: "Next.js Route Handlers", x: 274, w: 244 },
  { id: "service", title: "服务端引擎与模型", subtitle: "规则计算 · 校验 · LLM", x: 554, w: 244 },
  { id: "db", title: "数据库", subtitle: "SQLite / LibSQL", x: 834, w: 272 },
];

export const SYSTEM_NODES: readonly SystemNode[] = [
  // Column 1: Frontend UI
  {
    id: "ui_editor",
    layer: "ui",
    title: "作者编辑器",
    subtitle: "EditorStudio",
    code: "EditorStudio · handlePropose / handleApplyProposal",
    x: 26,
    y: 86,
    w: 200,
    h: 132,
    defaultInfo: {
      input: "作者修改指令、提案审阅与发布确认",
      work: "提交结构化修改请求，展示 diff、校验结果和 409 错误原因。",
      output: "调用 /agent/propose 与 /proposals/{id}/apply，生成新版本试玩链接。",
    },
  },
  {
    id: "ui_player",
    layer: "ui",
    title: "玩家试玩端",
    subtitle: "PlayWorkspace · Player",
    code: "PlayWorkspace · MobileWorkPlayer · handleExecuteAction / handleSendMessage",
    x: 26,
    y: 334,
    w: 200,
    h: 170,
    defaultInfo: {
      input: "打开版本链接、点击场景热区/按钮或发送私信",
      work: "按会话展示当前页面、好感与场景图层，并实时刷新返回结果。",
      output: "调用 /runtime/sessions、/actions 与 /messages。",
    },
  },

  // Column 2: API Routes
  {
    id: "api_propose",
    layer: "api",
    title: "生成提案 API",
    subtitle: "POST .../agent/propose",
    code: "POST /api/works/{workId}/agent/propose",
    x: 286,
    y: 66,
    w: 220,
    h: 72,
    defaultInfo: {
      input: "workId 与作者修改指令",
      work: "读取当前草稿，调用模型生成提案并做预校验后写入提案表。",
      output: "返回待审提案、操作明细与校验结果。",
    },
  },
  {
    id: "api_apply",
    layer: "api",
    title: "应用与发布 API",
    subtitle: "POST .../proposals/{id}/apply",
    code: "POST /api/works/{workId}/agent/proposals/{proposalId}/apply",
    x: 286,
    y: 170,
    w: 220,
    h: 72,
    defaultInfo: {
      input: "workId、proposalId 与 publishVersion",
      work: "事务内重读最新草稿复核，通过则更新草稿并发布快照；失败返回 409。",
      output: "新草稿修订号与新 versionId，或 409 拦截报告。",
    },
  },
  {
    id: "api_sessions",
    layer: "api",
    title: "初始化会话 API",
    subtitle: "POST /api/runtime/sessions",
    code: "POST /api/runtime/sessions",
    x: 286,
    y: 274,
    w: 220,
    h: 72,
    defaultInfo: {
      input: "目标发布的 versionId",
      work: "读取该版本快照，调用 getInitialWorkState 创建独立会话与开场消息。",
      output: "201 返回新会话、初始状态、版本文档与开场消息。",
    },
  },
  {
    id: "api_actions",
    layer: "api",
    title: "动作执行 API",
    subtitle: "POST .../sessions/{id}/actions",
    code: "POST /api/runtime/sessions/{sessionId}/actions",
    x: 286,
    y: 378,
    w: 220,
    h: 72,
    defaultInfo: {
      input: "sessionId 与 actionId",
      work: "读取会话与对应版本，校验动作在当前页可用后交给规则引擎并落库。",
      output: "更新后的会话状态、当前页与消息列表。",
    },
  },
  {
    id: "api_messages",
    layer: "api",
    title: "私信对话 API",
    subtitle: "POST .../sessions/{id}/messages",
    code: "POST /api/runtime/sessions/{sessionId}/messages",
    x: 286,
    y: 482,
    w: 220,
    h: 72,
    defaultInfo: {
      input: "sessionId 与玩家输入文本",
      work: "读取版本、会话状态与对话记忆，组装上下文调用模型并保存追踪。",
      output: "玩家与角色消息及本轮上下文追踪 trace。",
    },
  },

  // Column 3: Server Engine & LLM
  {
    id: "svc_llm_propose",
    layer: "service",
    title: "提案生成模型",
    subtitle: "generateAgentProposal",
    code: "generateAgentProposal · generateObject (src/lib/engine/agent.ts)",
    x: 566,
    y: 66,
    w: 220,
    h: 72,
    defaultInfo: {
      input: "作品 JSON、支持的操作列表与作者指令",
      work: "通过 generateObject 输出结构化 PatchOperation 列表，优先复用已有动作。",
      output: "包含 summary 与 operations 的结构化提案。",
    },
  },
  {
    id: "svc_validate",
    layer: "service",
    title: "补丁校验引擎",
    subtitle: "validateAndPreviewPatch",
    code: "validateAndPreviewPatch (src/lib/engine/patch.ts)",
    x: 566,
    y: 170,
    w: 220,
    h: 72,
    defaultInfo: {
      input: "当前草稿、修订号、基准修订号与操作列表",
      work: "检查乐观锁、Schema 合法性与动作引用完整性，在副本上生成预览文档。",
      output: "校验通过的 previewDocument 或带错误码的 issues（如 MISSING_ACTION_REF）。",
    },
  },
  {
    id: "svc_action",
    layer: "service",
    title: "动作规则引擎",
    subtitle: "executeWorkAction",
    code: "executeWorkAction (src/lib/engine/runtime.ts)",
    x: 566,
    y: 300,
    w: 220,
    h: 72,
    defaultInfo: {
      input: "作品文档、actionId、当前页面与状态",
      work: "按声明式 effects 计算新状态、跳转页与系统场景事件（不调用 LLM）。",
      output: "nextState、nextPageId 与 systemEvents。",
    },
  },
  {
    id: "svc_context",
    layer: "service",
    title: "上下文组装",
    subtitle: "buildTurnContext",
    code: "loadConversationMemory · buildTurnContext (src/lib/engine/runtime.ts)",
    x: 566,
    y: 404,
    w: 220,
    h: 72,
    defaultInfo: {
      input: "会话历史、场景事件、游戏状态、世界书与玩家本轮输入",
      work: "载入近期对话与记忆摘要，逐条评估世界书触发条件，拼装 systemPrompt。",
      output: "systemPrompt、messages 与 lorebookEvaluations。",
    },
  },
  {
    id: "svc_llm_chat",
    layer: "service",
    title: "角色对话模型",
    subtitle: "generateText",
    code: "generateText (src/app/api/runtime/sessions/[sessionId]/messages/route.ts)",
    x: 566,
    y: 508,
    w: 220,
    h: 72,
    defaultInfo: {
      input: "组装后的 systemPrompt 与多轮 messages",
      work: "按当前状态、场景事件及命中的世界书生成角色回复。",
      output: "角色回复文本与模型耗时。",
    },
  },

  // Column 4: Database Tables
  {
    id: "db_drafts",
    layer: "db",
    title: "作品草稿",
    subtitle: "work_drafts · works",
    code: "work_drafts · works (src/db/schema.ts)",
    x: 848,
    y: 64,
    w: 244,
    h: 64,
    defaultInfo: {
      input: "校验通过的新作品文档与递增修订号",
      work: "保存可编辑的作品草稿与 active_draft_revision，受乐观锁保护。",
      output: "供编辑器读取或作为下一次提案的基准。",
    },
  },
  {
    id: "db_proposals",
    layer: "db",
    title: "修改提案",
    subtitle: "agent_proposals",
    code: "agent_proposals (src/db/schema.ts)",
    x: 848,
    y: 150,
    w: 244,
    h: 64,
    defaultInfo: {
      input: "提案指令、操作 JSON、校验结果与状态",
      work: "记录 pending / applied / failed 状态；校验拦截时仅更新此表。",
      output: "供作者审阅或查看失败原因与恢复提示。",
    },
  },
  {
    id: "db_versions",
    layer: "db",
    title: "发布快照",
    subtitle: "work_versions",
    code: "work_versions (src/db/schema.ts)",
    x: 848,
    y: 236,
    w: 244,
    h: 64,
    defaultInfo: {
      input: "每次发布写入一份完整作品文档",
      work: "只追加不覆盖，分配独立 versionId，失败提案不会改动已有版本。",
      output: "供试玩会话按 versionId 稳定读取。",
    },
  },
  {
    id: "db_sessions",
    layer: "db",
    title: "游玩会话",
    subtitle: "play_sessions",
    code: "play_sessions (src/db/schema.ts)",
    x: 848,
    y: 322,
    w: 244,
    h: 64,
    defaultInfo: {
      input: "versionId、current_page_id 与 state_json",
      work: "独立保存每个试玩会话的页面位置与游戏状态。",
      output: "供动作接口与私信接口读取当前状态。",
    },
  },
  {
    id: "db_messages",
    layer: "db",
    title: "消息与记忆",
    subtitle: "session_messages · memories",
    code: "session_messages · session_memories (src/db/schema.ts)",
    x: 848,
    y: 408,
    w: 244,
    h: 64,
    defaultInfo: {
      input: "开场消息、动作产生的 system 场景事件与双方对话",
      work: "按时间顺序存储会话消息及摘要，供下一轮对话上下文读取。",
      output: "历史消息流与场景事件记录。",
    },
  },
  {
    id: "db_traces",
    layer: "db",
    title: "对话追踪",
    subtitle: "session_turn_traces",
    code: "session_turn_traces (src/db/schema.ts)",
    x: 848,
    y: 494,
    w: 244,
    h: 64,
    defaultInfo: {
      input: "完整 systemPrompt、状态快照与世界书评估明细",
      work: "记录每一轮私信的模型输入与 injected_lorebook_ids。",
      output: "供调试与对照世界书是否进入当轮上下文。",
    },
  },
];

export const SYSTEM_NODES_BY_ID: Record<NodeId, SystemNode> = Object.fromEntries(
  SYSTEM_NODES.map((node) => [node.id, node])
) as Record<NodeId, SystemNode>;

export const SYSTEM_EDGES: readonly SystemEdge[] = [
  // UI Editor <-> API Propose / Apply
  {
    id: "e_editor_propose",
    from: "ui_editor",
    to: "api_propose",
    d: "M 226 112 C 254 112, 258 92, 286 92",
    labelPos: { x: 256, y: 84 },
    direction: "forward",
  },
  {
    id: "e_propose_editor",
    from: "api_propose",
    to: "ui_editor",
    d: "M 286 116 C 258 116, 254 134, 226 134",
    labelPos: { x: 256, y: 144 },
    direction: "return",
  },
  {
    id: "e_editor_apply",
    from: "ui_editor",
    to: "api_apply",
    d: "M 226 172 C 254 172, 258 194, 286 194",
    labelPos: { x: 256, y: 178 },
    direction: "forward",
  },
  {
    id: "e_apply_editor",
    from: "api_apply",
    to: "ui_editor",
    d: "M 286 218 C 258 218, 254 198, 226 198",
    labelPos: { x: 256, y: 226 },
    direction: "return",
  },

  // UI Player <-> Runtime APIs
  {
    id: "e_player_sessions",
    from: "ui_player",
    to: "api_sessions",
    d: "M 226 356 C 256 356, 256 300, 286 300",
    labelPos: { x: 256, y: 316 },
    direction: "forward",
  },
  {
    id: "e_sessions_player",
    from: "api_sessions",
    to: "ui_player",
    d: "M 286 322 C 256 322, 256 376, 226 376",
    labelPos: { x: 256, y: 364 },
    direction: "return",
  },
  {
    id: "e_player_actions",
    from: "ui_player",
    to: "api_actions",
    d: "M 226 404 C 256 404, 256 404, 286 404",
    labelPos: { x: 256, y: 394 },
    direction: "forward",
  },
  {
    id: "e_actions_player",
    from: "api_actions",
    to: "ui_player",
    d: "M 286 428 C 256 428, 256 428, 226 428",
    labelPos: { x: 256, y: 444 },
    direction: "return",
  },
  {
    id: "e_player_messages",
    from: "ui_player",
    to: "api_messages",
    d: "M 226 466 C 256 466, 256 508, 286 508",
    labelPos: { x: 256, y: 484 },
    direction: "forward",
  },
  {
    id: "e_messages_player",
    from: "api_messages",
    to: "ui_player",
    d: "M 286 532 C 256 532, 256 490, 226 490",
    labelPos: { x: 256, y: 534 },
    direction: "return",
  },

  // Authoring Pipeline (API -> Service -> DB)
  {
    id: "e_propose_drafts",
    from: "api_propose",
    to: "db_drafts",
    d: "M 480 66 C 520 46, 810 46, 848 76",
    labelPos: { x: 676, y: 44 },
    direction: "read",
  },
  {
    id: "e_propose_llm",
    from: "api_propose",
    to: "svc_llm_propose",
    d: "M 506 102 L 566 102",
    labelPos: { x: 536, y: 92 },
    direction: "forward",
  },
  {
    id: "e_llm_validate",
    from: "svc_llm_propose",
    to: "svc_validate",
    d: "M 676 138 L 676 170",
    labelPos: { x: 724, y: 156 },
    direction: "forward",
  },
  {
    id: "e_apply_validate",
    from: "api_apply",
    to: "svc_validate",
    d: "M 506 206 L 566 206",
    labelPos: { x: 536, y: 196 },
    direction: "forward",
  },
  {
    id: "e_validate_drafts",
    from: "svc_validate",
    to: "db_drafts",
    d: "M 786 186 C 818 186, 818 106, 848 106",
    labelPos: { x: 818, y: 132 },
    direction: "forward",
  },
  {
    id: "e_validate_proposals",
    from: "svc_validate",
    to: "db_proposals",
    d: "M 786 202 C 818 202, 818 182, 848 182",
    labelPos: { x: 818, y: 184 },
    direction: "forward",
  },
  {
    id: "e_validate_versions",
    from: "svc_validate",
    to: "db_versions",
    d: "M 786 222 C 818 222, 818 256, 848 256",
    labelPos: { x: 818, y: 244 },
    direction: "forward",
  },

  // Sessions API -> DB (through open corridor y=258..292)
  {
    id: "e_sessions_versions",
    from: "api_sessions",
    to: "db_versions",
    d: "M 506 294 C 542 268, 810 268, 848 272",
    labelPos: { x: 676, y: 262 },
    direction: "read",
  },
  {
    id: "e_sessions_sessionsdb",
    from: "api_sessions",
    to: "db_sessions",
    d: "M 506 312 C 538 282, 812 282, 848 338",
    labelPos: { x: 676, y: 284 },
    direction: "forward",
  },
  {
    id: "e_sessions_messagesdb",
    from: "api_sessions",
    to: "db_messages",
    d: "M 506 326 C 536 392, 814 392, 848 424",
    labelPos: { x: 818, y: 404 },
    direction: "forward",
  },

  // Actions API -> DB Reads / Engine -> DB Writes
  {
    id: "e_actions_versions",
    from: "api_actions",
    to: "db_versions",
    d: "M 506 392 C 540 288, 808 288, 848 286",
    labelPos: { x: 676, y: 282 },
    direction: "read",
  },
  {
    id: "e_actions_sessionsdb",
    from: "api_actions",
    to: "db_sessions",
    d: "M 506 404 C 544 388, 810 388, 848 366",
    labelPos: { x: 676, y: 386 },
    direction: "read",
  },
  {
    id: "e_actions_exec",
    from: "api_actions",
    to: "svc_action",
    d: "M 506 414 C 538 414, 538 336, 566 336",
    labelPos: { x: 536, y: 368 },
    direction: "forward",
  },
  {
    id: "e_exec_sessionsdb",
    from: "svc_action",
    to: "db_sessions",
    d: "M 786 330 C 818 330, 818 350, 848 350",
    labelPos: { x: 818, y: 332 },
    direction: "forward",
  },
  {
    id: "e_exec_messagesdb",
    from: "svc_action",
    to: "db_messages",
    d: "M 786 352 C 818 352, 818 430, 848 430",
    labelPos: { x: 818, y: 394 },
    direction: "forward",
  },

  // Messages API -> Context -> LLM Chat -> DB
  {
    id: "e_messages_context",
    from: "api_messages",
    to: "svc_context",
    d: "M 506 510 C 538 510, 538 440, 566 440",
    labelPos: { x: 536, y: 472 },
    direction: "forward",
  },
  {
    id: "e_messagesdb_context",
    from: "db_messages",
    to: "svc_context",
    d: "M 848 448 C 818 448, 818 448, 786 448",
    labelPos: { x: 818, y: 462 },
    direction: "read",
  },
  {
    id: "e_context_llmchat",
    from: "svc_context",
    to: "svc_llm_chat",
    d: "M 676 476 L 676 508",
    labelPos: { x: 726, y: 494 },
    direction: "forward",
  },
  {
    id: "e_llmchat_messagesdb",
    from: "svc_llm_chat",
    to: "db_messages",
    d: "M 786 526 C 818 526, 818 462, 848 462",
    labelPos: { x: 818, y: 498 },
    direction: "forward",
  },
  {
    id: "e_llmchat_tracesdb",
    from: "svc_llm_chat",
    to: "db_traces",
    d: "M 786 548 C 818 548, 818 526, 848 526",
    labelPos: { x: 818, y: 544 },
    direction: "forward",
  },
];

export const SYSTEM_EDGES_BY_ID: Record<EdgeId, SystemEdge> = Object.fromEntries(
  SYSTEM_EDGES.map((edge) => [edge.id, edge])
) as Record<EdgeId, SystemEdge>;

export const TRACE_SCENARIOS: readonly TraceScenario[] = [
  {
    id: "edit-publish",
    order: 1,
    title: "修改与发布",
    summary: "把「放下夜宵」从底部按钮移到茶几热区，复用原有 action_put_midnight_snack，校验通过后发布新快照并打开试玩。",
    triggerLabel: "提交「移到茶几热区」",
    triggerTarget: "ui_editor",
    phases: [
      { id: "propose", label: "① 生成并预校验提案", startStep: 0 },
      { id: "apply", label: "② 复核并发布快照", startStep: 6 },
      { id: "play", label: "③ 按版本 ID 打开试玩", startStep: 10 },
    ],
    steps: [
      {
        id: "ep-0",
        phaseIndex: 0,
        title: "作者输入局部修改指令",
        shortLabel: "输入修改指令",
        nodeId: "ui_editor",
        activeEdges: [],
        code: "EditorStudio · handlePropose",
        input: "「把放下夜宵从底部按钮移到茶几热区，复用原有动作」",
        work: "将作者指令封装为请求，发送至提案生成接口。",
        output: "POST /api/works/{workId}/agent/propose",
        uiBadge: { target: "ui_editor", text: "指令：移到茶几热区" },
      },
      {
        id: "ep-1",
        phaseIndex: 0,
        title: "提案接口读取当前草稿",
        shortLabel: "读取草稿",
        nodeId: "api_propose",
        secondaryNodes: ["db_drafts"],
        activeEdges: ["e_editor_propose", "e_propose_drafts"],
        edgeLabel: "读草稿与修订号",
        code: "POST /api/works/{workId}/agent/propose → work_drafts",
        input: "workId 与修改指令",
        work: "从 work_drafts 读取当前作品 JSON 和草稿修订号作为基准。",
        output: "currentDoc + baseDraftRevision",
      },
      {
        id: "ep-2",
        phaseIndex: 0,
        title: "模型输出结构化变更提案",
        shortLabel: "生成提案",
        nodeId: "svc_llm_propose",
        activeEdges: ["e_propose_llm"],
        edgeLabel: "复用原动作",
        code: "generateAgentProposal · generateObject",
        input: "编辑规则、当前作品 JSON 与作者指令",
        work: "生成 remove_scene_element + upsert_scene_element，绑定已有 action_put_midnight_snack。",
        output: "结构化 PatchOperation 列表（不新建重复动作）",
      },
      {
        id: "ep-3",
        phaseIndex: 0,
        title: "服务端预校验并生成预览",
        shortLabel: "服务端校验",
        nodeId: "svc_validate",
        activeEdges: ["e_llm_validate"],
        edgeLabel: "引用校验通过",
        code: "validateAndPreviewPatch",
        input: "operations、currentDoc 与 baseDraftRevision",
        work: "在草稿副本上执行操作，确认热区引用的 action_put_midnight_snack 存在。",
        output: "valid: true、变更明细与 reusedActions",
      },
      {
        id: "ep-4",
        phaseIndex: 0,
        title: "保存待审提案记录",
        shortLabel: "写提案表",
        nodeId: "db_proposals",
        activeEdges: ["e_validate_proposals"],
        edgeLabel: "status: pending",
        code: "agent_proposals (INSERT)",
        input: "提案 payload、validation 报告与基准修订号",
        work: "以 pending 状态写入 agent_proposals（此时尚未修改草稿和发布版本）。",
        output: "proposalId 与审阅数据",
      },
      {
        id: "ep-5",
        phaseIndex: 0,
        title: "编辑器展示变更明细供审阅",
        shortLabel: "返回审阅",
        nodeId: "ui_editor",
        activeEdges: ["e_propose_editor"],
        edgeLabel: "展示 diff",
        code: "EditorStudio",
        input: "提案 diff 与「复用 action_put_midnight_snack」校验结果",
        work: "在侧栏展示移除底部按钮、新增茶几热区的明细，等待作者确认。",
        output: "作者点击「应用并发布新版本」",
        uiBadge: { target: "ui_editor", text: "预校验通过 · 复用夜宵动作", tone: "success" },
      },
      {
        id: "ep-6",
        phaseIndex: 1,
        title: "作者确认并提交应用发布",
        shortLabel: "确认发布",
        nodeId: "api_apply",
        activeEdges: ["e_editor_apply"],
        edgeLabel: "apply & publish",
        code: "POST /api/works/{workId}/agent/proposals/{proposalId}/apply",
        input: "proposalId 与 publishVersion: true",
        work: "开启数据库事务，读取提案记录与最新 work_drafts。",
        output: "待复核的提案与实时草稿",
      },
      {
        id: "ep-7",
        phaseIndex: 1,
        title: "写入前再次复核并发与引用",
        shortLabel: "再次复核",
        nodeId: "svc_validate",
        activeEdges: ["e_apply_validate"],
        edgeLabel: "乐观锁 + 引用复核",
        code: "validateAndPreviewPatch",
        input: "最新草稿 revision 与提案 operations",
        work: "核验 baseDraftRevision === draft.revision，确认无冲突且引用完整。",
        output: "校验通过的 previewDocument",
      },
      {
        id: "ep-8",
        phaseIndex: 1,
        title: "同事务更新草稿、发布快照并标记提案",
        shortLabel: "事务落库",
        nodeId: "db_versions",
        secondaryNodes: ["db_drafts", "db_proposals"],
        activeEdges: ["e_validate_drafts", "e_validate_versions", "e_validate_proposals"],
        edgeLabel: "更新草稿 + 新快照",
        tone: "success",
        code: "work_drafts · work_versions · agent_proposals",
        input: "previewDocument 与 nextRevision",
        work: "同一事务中更新 work_drafts、向 work_versions 追加新快照 ver_v3，并标记提案 applied。",
        output: "新版本 ID（ver_v3）与更新后的草稿",
      },
      {
        id: "ep-9",
        phaseIndex: 1,
        title: "编辑器收到新版本试玩入口",
        shortLabel: "返回新版 ID",
        nodeId: "ui_editor",
        activeEdges: ["e_apply_editor"],
        edgeLabel: "返回 ver_v3",
        tone: "success",
        code: "EditorStudio",
        input: "publishedVersion (ver_v3)",
        work: "更新发布历史列表并生成 /play/ver_v3 试玩入口。",
        output: "作者或玩家按 ver_v3 打开试玩",
        uiBadge: { target: "ui_editor", text: "已发布 ver_v3 · 茶几热区", tone: "success" },
      },
      {
        id: "ep-10",
        phaseIndex: 2,
        title: "玩家按版本 ID 初始化试玩",
        shortLabel: "打开新版试玩",
        nodeId: "api_sessions",
        secondaryNodes: ["db_versions"],
        activeEdges: ["e_player_sessions", "e_sessions_versions"],
        edgeLabel: "按 ver_v3 读快照",
        code: "POST /api/runtime/sessions → work_versions",
        input: "versionId: ver_v3",
        work: "读取 ver_v3 完整文档，调用 getInitialWorkState 计算初始状态（好感 35）。",
        output: "初始页面 page_dm、初始状态与开场消息",
      },
      {
        id: "ep-11",
        phaseIndex: 2,
        title: "写入独立会话并渲染试玩端",
        shortLabel: "创建会话并渲染",
        nodeId: "ui_player",
        secondaryNodes: ["db_sessions", "db_messages"],
        activeEdges: ["e_sessions_sessionsdb", "e_sessions_messagesdb", "e_sessions_player"],
        edgeLabel: "新会话就绪",
        tone: "success",
        code: "play_sessions · session_messages → MobileWorkPlayer",
        input: "新 sessionId、初始状态与开场消息",
        work: "写入 play_sessions 与 session_messages，试玩端按新版快照渲染私信开场。",
        output: "玩家进入 ver_v3 试玩，客厅已切换为茶几热区",
        uiBadge: { target: "ui_player", text: "ver_v3 试玩 · 好感 35", tone: "success" },
      },
    ],
  },
  {
    id: "failure-recovery",
    order: 2,
    title: "失败与恢复",
    summary: "热区引用不存在的动作时，校验节点返回 409 拦截写入，只更新提案记录，已发布旧版本仍可正常打开；重新绑定已有动作后复核发布。",
    triggerLabel: "尝试应用错误热区",
    triggerTarget: "ui_editor",
    phases: [
      { id: "block", label: "① 409 校验拦截", startStep: 0 },
      { id: "isolated", label: "② 旧版本不受影响", startStep: 5 },
      { id: "recover", label: "③ 重新绑定并发布", startStep: 6 },
    ],
    steps: [
      {
        id: "fr-0",
        phaseIndex: 0,
        title: "尝试应用引用缺失动作的热区提案",
        shortLabel: "提交错误提案",
        nodeId: "ui_editor",
        activeEdges: [],
        tone: "error",
        code: "EditorStudio · handleApplyProposal",
        input: "新热区指向不存在的 action_nonexistent_order_takeout",
        work: "发起应用提案请求，进入服务端写入前强制校验。",
        output: "POST /api/works/{workId}/agent/proposals/{proposalId}/apply",
        uiBadge: { target: "ui_editor", text: "待应用：引用未知动作", tone: "error" },
      },
      {
        id: "fr-1",
        phaseIndex: 0,
        title: "应用接口发起写入前复核",
        shortLabel: "读取提案与草稿",
        nodeId: "api_apply",
        activeEdges: ["e_editor_apply"],
        edgeLabel: "请求应用",
        tone: "error",
        code: "POST /api/works/{workId}/agent/proposals/{proposalId}/apply",
        input: "proposalId 与最新 work_drafts",
        work: "在事务内读取提案操作列表与当前草稿，交给补丁校验引擎。",
        output: "包含缺失动作引用的操作列表",
      },
      {
        id: "fr-2",
        phaseIndex: 0,
        title: "校验引擎拦截 MISSING_ACTION_REF",
        shortLabel: "校验拦截",
        nodeId: "svc_validate",
        protectedNodes: ["db_drafts", "db_versions"],
        activeEdges: ["e_apply_validate"],
        edgeLabel: "MISSING_ACTION_REF",
        tone: "error",
        code: "validateAndPreviewPatch",
        input: "actionId: action_nonexistent_order_takeout",
        work: "检查 work.actions 中不存在该动作，立即判定 valid: false 并阻断草稿/版本写入。",
        output: "错误码 MISSING_ACTION_REF 与修复建议",
      },
      {
        id: "fr-3",
        phaseIndex: 0,
        title: "仅更新提案记录，草稿与版本保持不变",
        shortLabel: "只写提案失败",
        nodeId: "db_proposals",
        protectedNodes: ["db_drafts", "db_versions"],
        activeEdges: ["e_validate_proposals"],
        edgeLabel: "仅写 failed",
        tone: "error",
        code: "agent_proposals (UPDATE status = 'failed')",
        input: "validation 报告与 errorMessage",
        work: "只把 agent_proposals 标为 failed；不写入 work_drafts，也不改动 work_versions。",
        output: "HTTP 409 冲突响应",
      },
      {
        id: "fr-4",
        phaseIndex: 0,
        title: "编辑器收到 409，显示原因与修复入口",
        shortLabel: "409 反馈界面",
        nodeId: "ui_editor",
        protectedNodes: ["db_drafts", "db_versions"],
        activeEdges: ["e_apply_editor"],
        edgeLabel: "HTTP 409",
        tone: "error",
        code: "EditorStudio (HTTP 409)",
        input: "409 错误说明与 MISSING_ACTION_REF 详情",
        work: "展示「引用的动作不存在，已阻断写入」提示，保留草稿与旧版不变。",
        output: "等待作者重新生成或绑定已有动作",
        uiBadge: { target: "ui_editor", text: "HTTP 409 · 已阻断写入", tone: "error" },
      },
      {
        id: "fr-5",
        phaseIndex: 1,
        title: "已发布的旧版本仍可按版本 ID 正常打开",
        shortLabel: "旧版照常试玩",
        nodeId: "ui_player",
        secondaryNodes: ["api_sessions", "db_versions"],
        protectedNodes: ["db_versions"],
        activeEdges: ["e_player_sessions", "e_sessions_versions", "e_sessions_player"],
        edgeLabel: "旧版快照未受影响",
        tone: "success",
        code: "POST /api/runtime/sessions → work_versions",
        input: "此前已发布的 versionId（ver_v2）",
        work: "因为失败只更新了 agent_proposals，work_versions 中的旧快照依然完整可读。",
        output: "旧版试玩链接照常启动，玩家体验零中断",
        uiBadge: { target: "ui_player", text: "旧版 ver_v2 仍可打开", tone: "success" },
      },
      {
        id: "fr-6",
        phaseIndex: 2,
        title: "按提示重新生成并绑定已有动作",
        shortLabel: "重新生成提案",
        nodeId: "svc_llm_propose",
        secondaryNodes: ["api_propose", "db_drafts"],
        activeEdges: ["e_editor_propose", "e_propose_drafts", "e_propose_llm"],
        edgeLabel: "绑定已有夜宵动作",
        code: "agent/propose → generateAgentProposal",
        input: "修复指令 + 最新草稿中的 actions 列表",
        work: "重新生成热区提案，将 actionId 绑定到已存在的 action_put_midnight_snack。",
        output: "修复后的结构化提案",
        uiBadge: { target: "ui_editor", text: "重新绑定已有动作" },
      },
      {
        id: "fr-7",
        phaseIndex: 2,
        title: "修复提案通过预校验并写入提案表",
        shortLabel: "预校验通过",
        nodeId: "svc_validate",
        secondaryNodes: ["db_proposals"],
        activeEdges: ["e_llm_validate", "e_validate_proposals", "e_propose_editor"],
        edgeLabel: "校验通过",
        tone: "success",
        code: "validateAndPreviewPatch → agent_proposals",
        input: "绑定 action_put_midnight_snack 的修复提案",
        work: "引用完整性校验通过，保存 pending 提案并返回编辑器审阅。",
        output: "可安全应用的修复提案",
      },
      {
        id: "fr-8",
        phaseIndex: 2,
        title: "复核通过，更新草稿并追加新版本",
        shortLabel: "复核并发布",
        nodeId: "db_versions",
        secondaryNodes: ["api_apply", "svc_validate", "db_drafts", "db_proposals"],
        activeEdges: [
          "e_editor_apply",
          "e_apply_validate",
          "e_validate_drafts",
          "e_validate_versions",
          "e_validate_proposals",
          "e_apply_editor",
        ],
        edgeLabel: "发布修复版",
        tone: "success",
        code: "apply → validateAndPreviewPatch → work_drafts · work_versions",
        input: "作者确认应用修复后的提案",
        work: "再次复核通过，事务更新草稿、追加新发布快照并标记提案 applied。",
        output: "新版本发布成功，旧版本历史仍完整保留",
        uiBadge: { target: "ui_editor", text: "修复已发布 · 新旧共存", tone: "success" },
      },
    ],
  },
  {
    id: "play-context",
    order: 3,
    title: "试玩与模型上下文",
    summary: "玩家在客厅点击茶几「放下夜宵」→ 规则引擎计算好感 35 → 43 并保存场景事件 → 回到私信对照「普通私信」与「满崽请客」两轮世界书注入差异。",
    triggerLabel: "点击「放下夜宵」",
    triggerTarget: "ui_player",
    phases: [
      { id: "snack", label: "① 点茶几「放下夜宵」", startStep: 0 },
      { id: "dm-normal", label: "② 回到私信 · 普通私信", startStep: 6 },
      { id: "dm-coupon", label: "③ 回到私信 · 满崽请客", startStep: 12 },
    ],
    steps: [
      {
        id: "pc-0",
        phaseIndex: 0,
        title: "玩家在客厅点击茶几热区「放下夜宵」",
        shortLabel: "点击放下夜宵",
        nodeId: "ui_player",
        activeEdges: [],
        code: "MobileWorkPlayer → PlayWorkspace · handleExecuteAction",
        input: "玩家点击茶几热区（绑定 action_put_midnight_snack）",
        work: "携带当前 sessionId 与 actionId 发起动作执行请求。",
        output: "POST /api/runtime/sessions/{sessionId}/actions",
        uiBadge: { target: "ui_player", text: "客厅 · 点击「放下夜宵」" },
        playerPreview: {
          screen: "scene",
          snackPlaced: false,
          affinity: 35,
          statusText: "空茶几 · 好感 35 · 准备发出动作请求",
        },
      },
      {
        id: "pc-1",
        phaseIndex: 0,
        title: "动作 API 读取版本快照与当前会话",
        shortLabel: "读版本与会话",
        nodeId: "api_actions",
        secondaryNodes: ["db_versions", "db_sessions"],
        activeEdges: ["e_player_actions", "e_actions_versions", "e_actions_sessionsdb"],
        edgeLabel: "读版本 + 会话",
        code: "POST /api/runtime/sessions/{sessionId}/actions",
        input: "sessionId 与 action_put_midnight_snack",
        work: "事务内读取 play_sessions 与对应 work_versions，校验该动作在 page_living_room 可用。",
        output: "动作定义、当前页与状态 { affinity: 35, snack_delivered: false }",
        playerPreview: {
          screen: "scene",
          snackPlaced: false,
          affinity: 35,
          statusText: "校验动作在当前页可用，读取会话状态",
        },
      },
      {
        id: "pc-2",
        phaseIndex: 0,
        title: "executeWorkAction 计算新状态与场景事件",
        shortLabel: "计算状态变化",
        nodeId: "svc_action",
        activeEdges: ["e_actions_exec"],
        edgeLabel: "好感 35 → 43",
        code: "executeWorkAction (src/lib/engine/runtime.ts)",
        input: "action_put_midnight_snack、当前页与 { affinity: 35 }",
        work: "按声明式 effects 计算：snack_delivered → true、affinity +8、生成放夜宵系统事件。",
        output: "nextState（好感 43）与 systemEvents（不调用模型）",
        playerPreview: {
          screen: "scene",
          snackPlaced: false,
          affinity: 35,
          statusText: "规则引擎算出：好感 35 → 43，snack_delivered = true",
        },
      },
      {
        id: "pc-3",
        phaseIndex: 0,
        title: "保存好感 43 到游玩会话表",
        shortLabel: "写入会话状态",
        nodeId: "db_sessions",
        activeEdges: ["e_exec_sessionsdb"],
        edgeLabel: "state_json 更新",
        code: "play_sessions (UPDATE state_json)",
        input: "{ snack_delivered: true, affinity: 43 }",
        work: "把最新状态写入当前会话的 play_sessions.state_json。",
        output: "会话状态持久化完成",
        playerPreview: {
          screen: "scene",
          snackPlaced: false,
          affinity: 43,
          statusText: "play_sessions 已保存：好感 43 · 夜宵已放好",
        },
      },
      {
        id: "pc-4",
        phaseIndex: 0,
        title: "保存「放夜宵」场景事件到消息表",
        shortLabel: "写入场景事件",
        nodeId: "db_messages",
        activeEdges: ["e_exec_messagesdb"],
        edgeLabel: "system 场景事件",
        code: "session_messages (INSERT sender = 'system')",
        input: "「你在客厅茶几上放好了小龙虾拌面」",
        work: "以 system 事件写入 session_messages，下一轮私信会自动读到它。",
        output: "含场景事件的最新消息列表",
        playerPreview: {
          screen: "scene",
          snackPlaced: true,
          affinity: 43,
          statusText: "session_messages 已记入放夜宵场景事件",
        },
      },
      {
        id: "pc-5",
        phaseIndex: 0,
        title: "返回结果，客厅画面更新显示夜宵",
        shortLabel: "界面更新",
        nodeId: "ui_player",
        activeEdges: ["e_actions_player"],
        edgeLabel: "返回新状态与事件",
        tone: "success",
        code: "PlayWorkspace → MobileWorkPlayer",
        input: "updated session（好感 43）与 messages",
        work: "客户端刷新 state：茶几叠出夜宵图层，状态栏好感变为 43。",
        output: "动作闭环完成；下一步回到私信发消息才会触发模型",
        uiBadge: { target: "ui_player", text: "茶几已放夜宵 · 好感 43", tone: "success" },
        playerPreview: {
          screen: "scene",
          snackPlaced: true,
          affinity: 43,
          statusText: "画面已更新：茶几出现夜宵，好感 43",
        },
      },
      // Phase 2: Normal DM (Lorebook Miss)
      {
        id: "pc-6",
        phaseIndex: 1,
        title: "回到私信，发送「普通私信」",
        shortLabel: "发普通私信",
        nodeId: "ui_player",
        activeEdges: [],
        code: "PlayWorkspace · handleSendMessage",
        input: "「你今天直播唱了什么歌呀，辛苦啦」（同一会话，已切回 page_dm）",
        work: "玩家回到私信页发消息，现在才进入对话 API 与模型链路。",
        output: "POST /api/runtime/sessions/{sessionId}/messages",
        uiBadge: { target: "ui_player", text: "普通私信 · 对照第 1 轮" },
        playerPreview: {
          screen: "dm",
          snackPlaced: true,
          affinity: 43,
          statusText: "回到私信发送普通消息（未提关键词）",
          playerMessage: "你今天直播唱了什么歌呀，辛苦啦",
          lorebookHit: "none",
        },
      },
      {
        id: "pc-7",
        phaseIndex: 1,
        title: "私信 API 读取会话状态与历史记忆",
        shortLabel: "读状态与记忆",
        nodeId: "api_messages",
        secondaryNodes: ["db_sessions", "db_versions"],
        activeEdges: ["e_player_messages"],
        edgeLabel: "POST /messages",
        code: "POST /api/runtime/sessions/{sessionId}/messages",
        input: "sessionId 与玩家私信文本",
        work: "校验当前在 dm_chat 页，读取好感 43、夜宵状态和版本里的世界书定义。",
        output: "版本设定、最新状态与本轮用户输入",
        playerPreview: {
          screen: "dm",
          snackPlaced: true,
          affinity: 43,
          statusText: "读取好感 43、夜宵状态与历史记录",
          playerMessage: "你今天直播唱了什么歌呀，辛苦啦",
          lorebookHit: "none",
        },
      },
      {
        id: "pc-8",
        phaseIndex: 1,
        title: "buildTurnContext 组装上下文（免单券未命中）",
        shortLabel: "组装上下文 · 未命中",
        nodeId: "svc_context",
        secondaryNodes: ["db_messages"],
        activeEdges: ["e_messages_context", "e_messagesdb_context"],
        edgeLabel: "读夜宵事件 · 未命中免单券",
        code: "loadConversationMemory · buildTurnContext",
        input: "放夜宵系统事件、好感 43、世界书与普通私信",
        work: "把好感 43 与放夜宵事件拼入 systemPrompt；评估关键词 → lore_secret_coupon 未命中。",
        output: "systemPrompt（含夜宵状态，未注入免单券）",
        playerPreview: {
          screen: "dm",
          snackPlaced: true,
          affinity: 43,
          statusText: "夜宵事件已入上下文 · 免单券世界书未命中",
          playerMessage: "你今天直播唱了什么歌呀，辛苦啦",
          lorebookHit: "miss",
        },
      },
      {
        id: "pc-9",
        phaseIndex: 1,
        title: "模型基于夜宵状态生成回复",
        shortLabel: "模型生成回复",
        nodeId: "svc_llm_chat",
        activeEdges: ["e_context_llmchat"],
        edgeLabel: "调用对话模型",
        code: "generateText",
        input: "含夜宵状态与好感 43 的 systemPrompt + messages",
        work: "模型结合刚才放好的小龙虾拌面生成自然回复（不涉及未注入的免单券）。",
        output: "「一想到可以吃到你准备的小龙虾拌面，瞬间又有动力了！」",
        playerPreview: {
          screen: "dm",
          snackPlaced: true,
          affinity: 43,
          statusText: "模型结合夜宵事件生成回复",
          playerMessage: "你今天直播唱了什么歌呀，辛苦啦",
          replyText: "一想到可以吃到你准备的小龙虾拌面，瞬间又有动力了！",
          lorebookHit: "miss",
        },
      },
      {
        id: "pc-10",
        phaseIndex: 1,
        title: "保存本轮消息与追踪快照",
        shortLabel: "写入消息与追踪",
        nodeId: "db_traces",
        secondaryNodes: ["db_messages"],
        activeEdges: ["e_llmchat_messagesdb", "e_llmchat_tracesdb"],
        edgeLabel: "injected: []",
        code: "session_messages · session_turn_traces",
        input: "双条消息、systemPrompt 与 injectedLorebookIds: []",
        work: "事务写入对话记录与本轮追踪，明确记录免单券未注入。",
        output: "traceId（lore_secret_coupon: 未命中）",
        playerPreview: {
          screen: "dm",
          snackPlaced: true,
          affinity: 43,
          statusText: "已保存追踪：injectedLorebookIds = []",
          playerMessage: "你今天直播唱了什么歌呀，辛苦啦",
          replyText: "一想到可以吃到你准备的小龙虾拌面，瞬间又有动力了！",
          lorebookHit: "miss",
        },
      },
      {
        id: "pc-11",
        phaseIndex: 1,
        title: "私信界面展示回复（世界书未注入）",
        shortLabel: "展示普通回复",
        nodeId: "ui_player",
        activeEdges: ["e_messages_player"],
        edgeLabel: "返回回复与追踪",
        code: "PlayWorkspace → MobileWorkPlayer",
        input: "assistantMessage 与本轮 trace",
        work: "私信区显示林小满提到夜宵的回复，追踪确认免单券未进入上下文。",
        output: "对照下一轮：发送「满崽请客」看世界书命中",
        uiBadge: { target: "ui_player", text: "普通私信 · 免单券未注入" },
        playerPreview: {
          screen: "dm",
          snackPlaced: true,
          affinity: 43,
          statusText: "结果：夜宵已生效，免单券未注入",
          playerMessage: "你今天直播唱了什么歌呀，辛苦啦",
          replyText: "一想到可以吃到你准备的小龙虾拌面，瞬间又有动力了！",
          lorebookHit: "miss",
        },
      },
      // Phase 3: Keyword DM ("满崽请客" -> Lorebook Hit)
      {
        id: "pc-12",
        phaseIndex: 2,
        title: "同一会话发送「满崽请客」",
        shortLabel: "发「满崽请客」",
        nodeId: "ui_player",
        activeEdges: [],
        code: "PlayWorkspace · handleSendMessage",
        input: "「顺便问下，你十万粉写的免单券还算数吗？满崽请客！」",
        work: "在保留好感 43 与夜宵状态的同一会话中，发送含关键词的消息。",
        output: "POST /api/runtime/sessions/{sessionId}/messages",
        uiBadge: { target: "ui_player", text: "发送「满崽请客」" },
        playerPreview: {
          screen: "dm",
          snackPlaced: true,
          affinity: 43,
          statusText: "发送含关键词「满崽请客」的私信",
          playerMessage: "顺便问下，你十万粉写的免单券还算数吗？满崽请客！",
          lorebookHit: "none",
        },
      },
      {
        id: "pc-13",
        phaseIndex: 2,
        title: "私信 API 接收关键词消息",
        shortLabel: "进入私信接口",
        nodeId: "api_messages",
        activeEdges: ["e_player_messages"],
        edgeLabel: "含触发词",
        code: "POST /api/runtime/sessions/{sessionId}/messages",
        input: "sessionId 与包含「满崽请客」的文本",
        work: "读取会话状态、版本世界书与最新消息历史，交给上下文组装器。",
        output: "本轮待评估的世界书规则与历史对话",
        playerPreview: {
          screen: "dm",
          snackPlaced: true,
          affinity: 43,
          statusText: "读取版本世界书定义与最新会话历史",
          playerMessage: "顺便问下，你十万粉写的免单券还算数吗？满崽请客！",
          lorebookHit: "none",
        },
      },
      {
        id: "pc-14",
        phaseIndex: 2,
        title: "buildTurnContext 命中并注入「室友专属免单券」",
        shortLabel: "命中免单券世界书",
        nodeId: "svc_context",
        secondaryNodes: ["db_messages"],
        activeEdges: ["e_messages_context", "e_messagesdb_context"],
        edgeLabel: "命中 lore_secret_coupon",
        tone: "success",
        code: "buildTurnContext · evaluateLorebook",
        input: "玩家输入「满崽请客」+ 作品世界书",
        work: "keywords_any 命中「满崽请客」，将「室友专属免单券」条目注入 systemPrompt。",
        output: "injectedLorebookIds: [\"lore_secret_coupon\"]",
        playerPreview: {
          screen: "dm",
          snackPlaced: true,
          affinity: 43,
          statusText: "命中「满崽请客」→ 室友专属免单券已注入 systemPrompt",
          playerMessage: "顺便问下，你十万粉写的免单券还算数吗？满崽请客！",
          lorebookHit: "hit",
        },
      },
      {
        id: "pc-15",
        phaseIndex: 2,
        title: "模型读取免单券设定并生成回复",
        shortLabel: "模型按设定回复",
        nodeId: "svc_llm_chat",
        activeEdges: ["e_context_llmchat"],
        edgeLabel: "携带免单券设定",
        tone: "success",
        code: "generateText",
        input: "已注入「室友专属免单券」的 systemPrompt + 对话历史",
        work: "角色结合免单券设定与当前好感 43 生成回应。",
        output: "「当然算数呀，快说你想吃啥，我立马请客！」",
        playerPreview: {
          screen: "dm",
          snackPlaced: true,
          affinity: 43,
          statusText: "模型按注入的免单券设定生成回复",
          playerMessage: "顺便问下，你十万粉写的免单券还算数吗？满崽请客！",
          replyText: "当然算数呀，快说你想吃啥，我立马请客！",
          lorebookHit: "hit",
        },
      },
      {
        id: "pc-16",
        phaseIndex: 2,
        title: "写入命中追踪并更新私信界面",
        shortLabel: "落库并显示回复",
        nodeId: "ui_player",
        secondaryNodes: ["db_messages", "db_traces"],
        activeEdges: ["e_llmchat_messagesdb", "e_llmchat_tracesdb", "e_messages_player"],
        edgeLabel: "已注入免单券",
        tone: "success",
        code: "session_messages · session_turn_traces → MobileWorkPlayer",
        input: "回复文本与 injectedLorebookIds: [\"lore_secret_coupon\"]",
        work: "保存对话与命中追踪，界面渲染回复并标明「室友专属免单券」已进入本轮上下文。",
        output: "完成两轮对照：状态全程共享，世界书按需命中注入",
        uiBadge: { target: "ui_player", text: "已注入 lore_secret_coupon", tone: "success" },
        playerPreview: {
          screen: "dm",
          snackPlaced: true,
          affinity: 43,
          statusText: "结果：lore_secret_coupon 已注入当轮上下文",
          playerMessage: "顺便问下，你十万粉写的免单券还算数吗？满崽请客！",
          replyText: "当然算数呀，快说你想吃啥，我立马请客！",
          lorebookHit: "hit",
        },
      },
    ],
  },
];

export const DEFAULT_SCENARIO_ID: ScenarioId = "play-context";
