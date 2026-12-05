import styles from "./mechanisms.module.css";

type DiagramNode = {
  x: number;
  y: number;
  width: number;
  height?: number;
  title: string;
  detail?: string;
  highlight?: boolean;
};

function Node({ x, y, width, height = 44, title, detail, highlight }: DiagramNode) {
  return (
    <g className={highlight ? styles.diagramHighlight : styles.diagramNode}>
      <rect x={x} y={y} width={width} height={height} rx="8" />
      <text x={x + width / 2} y={y + height / 2 + (detail ? -3 : 5)} textAnchor="middle">{title}</text>
      {detail && (
        <text x={x + width / 2} y={y + height / 2 + 17} textAnchor="middle" className={styles.diagramDetail}>{detail}</text>
      )}
    </g>
  );
}

const actionSteps = [
  "玩家场景交互",
  "UI Element（按钮 / 热区）",
  "Action（按 actionId 查找）",
  "Effect（执行效果）",
  "更新 Gameplay State",
  "数据库持久化",
];

export function PlayerDialogueDiagram() {
  return (
    <figure className={styles.figure}>
      <div className={styles.diagramScroll} role="region" aria-label="玩家流程图，可横向滚动" tabIndex={0}>
        <svg viewBox="0 0 680 575" role="img" aria-labelledby="player-flow-title player-flow-desc">
          <title id="player-flow-title">玩家场景交互与 AI 对话流程图</title>
          <desc id="player-flow-desc">左侧场景交互经页面元素、动作和效果更新状态并写入数据库。右侧发送消息时，服务端读取作品定义、历史、摘要和更新后的状态，匹配世界书。两路信息在组装 Prompt 时汇合，调用模型，保存并展示回复。</desc>
          <defs>
            <marker id="player-flow-arrow" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="5" markerHeight="5" orient="auto">
              <path d="M0 0 8 4 0 8Z" className={styles.diagramArrow} />
            </marker>
          </defs>
          <g className={styles.diagramLine} markerEnd="url(#player-flow-arrow)">
            {actionSteps.slice(1).map((step, i) => (
              <path key={step} d={`M172 ${64 + i * 57} v13`} />
            ))}
            <path d="M508 64v13" />
            <path d="M508 121v127" />
            <path d="M172 349v18h168v15" />
            <path d="M508 349v18H340v15" />
            <path d="M340 426v13" />
            <path d="M340 483v13" />
          </g>
          {actionSteps.map((title, i) => (
            <Node key={title} x={20} y={20 + i * 57} width={304} title={title}
              detail={i === 5 ? "play_sessions / session_messages" : undefined} highlight={i === 5} />
          ))}
          <Node x={356} y={20} width={304} title="玩家发送消息" />
          <Node x={356} y={77} width={304} title="本轮 User Input" />
          <Node x={356} y={248} width={304} height={101} title="读取作品、历史、滚动摘要和实时状态" detail="按本轮输入和当前状态匹配世界书" />
          <Node x={132} y={382} width={416} title="组装 System Prompt 与 Messages" highlight />
          <Node x={132} y={439} width={416} title="调用 LLM 生成角色回复" />
          <Node x={132} y={496} width={416} height={56} title="保存问答与当轮追踪，返回前端" detail="session_messages / session_turn_traces" />
        </svg>
      </div>
      <figcaption>左侧在场景操作时写入状态。右侧在玩家发私信时读取状态并组装上下文。</figcaption>
    </figure>
  );
}

const workTables = [
  { title: "work_owners", detail: "所有权" },
  { title: "work_drafts", detail: "草稿" },
  { title: "agent_proposals", detail: "AI 提案" },
  { title: "work_versions", detail: "发布版本", highlight: true },
];

const sessionTables = [
  { title: "session_messages", detail: "消息与场景事件", highlight: true },
  { title: "session_memories", detail: "历史摘要", highlight: true },
  { title: "session_turn_traces", detail: "模型上下文追踪" },
];

export function DatabaseDiagram() {
  return (
    <figure className={styles.figure}>
      <div className={styles.diagramScroll} role="region" aria-label="数据库关系图，可横向滚动" tabIndex={0}>
        <svg viewBox="0 0 680 442" role="img" aria-labelledby="table-flow-title table-flow-desc">
          <title id="table-flow-title">九张数据库表的关系图</title>
          <desc id="table-flow-desc">作品通过 work_id 关联所有权、草稿、AI 提案和发布版本。试玩会话通过 version_id 绑定一个发布版本，通过 session_id 关联消息、摘要和上下文追踪。绿色高亮表示玩家 Prompt 的四张数据来源表。</desc>
          <g className={styles.diagramGroup}>
            <rect x="12" y="12" width="656" height="188" rx="10" />
            <rect x="12" y="242" width="656" height="186" rx="10" />
            <text x="28" y="38">作品定义与创作数据</text>
            <text x="28" y="268">玩家运行时数据</text>
          </g>
          <g className={styles.diagramLine}>
            <path d="M340 112v20M101 132h480M101 132v14m160-14v14m160-14v14m160-14v14" />
            <path d="M581 190v35H340v54" />
            <path d="M340 333v21M128 354h424M128 354v15m212-15v15m212-15v15" />
          </g>
          <g className={styles.diagramKey}>
            <text x="353" y="125">work_id</text>
            <text x="451" y="219">version_id</text>
            <text x="355" y="348">session_id</text>
          </g>
          <Node x={251} y={58} width={178} height={54} title="works" detail="作品" />
          {workTables.map((table, i) => <Node key={table.title} {...table} x={26 + i * 160} y={146} width={150} height={44} />)}
          <Node x={226} y={279} width={228} height={54} title="play_sessions" detail="会话与游玩状态" highlight />
          {sessionTables.map((table, i) => <Node key={table.title} {...table} x={27 + i * 212} y={369} width={202} height={43} />)}
        </svg>
      </div>
      <figcaption>高亮的四张表直接参与玩家 Prompt 组装。连线表示应用通过 ID 建立的关联。</figcaption>
    </figure>
  );
}
