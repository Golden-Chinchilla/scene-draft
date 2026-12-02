"use client";

import { useState } from "react";
import { ArrowLeft, ArrowRight, Check, Code2, Database, MoonStar, RotateCcw, Workflow } from "lucide-react";
import { useReducedMotion } from "motion/react";
import { executeWorkAction, getInitialWorkState } from "@/lib/engine/runtime";
import { balconyExample } from "./balcony-example";
import styles from "./submission.module.css";

type LayerStatus = "change" | "reuse";

type ImpactMode = {
  label: string;
  summary: string;
  layers: readonly {
    id: string;
    title: string;
    subtitle: string;
    status: LayerStatus;
    badge: string;
  }[];
  items: readonly {
    icon: typeof Database;
    title: string;
    detail: string;
    marker: string;
  }[];
};

const impacts: readonly ImpactMode[] = [
  {
    label: "复用场景布局",
    summary: "新增「深夜阳台」这类互动场景时，只需补充作品数据，接口、执行器与渲染器全部零改动复用。",
    layers: [
      { id: "data", title: "作品数据", subtitle: "pages · actions · stateSchema", status: "change", badge: "新增数据" },
      { id: "api", title: "API 路由", subtitle: "propose · apply · actions", status: "reuse", badge: "直接复用" },
      { id: "engine", title: "校验与执行", subtitle: "validate · executeWorkAction", status: "reuse", badge: "直接复用" },
      { id: "ui", title: "前端渲染", subtitle: "interactive_scene", status: "reuse", badge: "直接复用" },
    ],
    items: [
      { icon: Database, title: "数据", detail: "新建阳台页面、私信入口和往返动作。看夜景热区绑定一个动作，写入状态并追加场景事件。", marker: "pages · actions · stateSchema" },
      { icon: Workflow, title: "接口", detail: "沿用现有提案、应用与发布接口。试玩继续通过会话动作接口执行，发送私信时读取更新后的状态。", marker: "POST /api/runtime/sessions/[sessionId]/actions" },
      { icon: Code2, title: "代码", detail: "新场景复用互动场景渲染器和现有动作执行器，只需提供背景素材与作品数据。", marker: "interactive_scene" },
    ],
  },
  {
    label: "新增布局类型",
    summary: "如果要扩展全新的页面形态（如直播弹幕页 live_stream），则按边界依次扩展 Schema、校验与渲染分支，路由层仍保持复用。",
    layers: [
      { id: "data", title: "作品数据", subtitle: "PageDefinitionSchema", status: "change", badge: "扩展字段" },
      { id: "api", title: "API 路由", subtitle: "propose · apply · sessions", status: "reuse", badge: "直接复用" },
      { id: "engine", title: "校验与执行", subtitle: "upsert_page · 发布校验", status: "change", badge: "扩展校验" },
      { id: "ui", title: "前端渲染", subtitle: "MobileWorkPlayer · Editor", status: "change", badge: "新增分支" },
    ],
    items: [
      { icon: Database, title: "数据", detail: "例如做成直播弹幕页，给页面增加 live_stream 布局，以及所需的视频或弹幕字段。", marker: "PageDefinitionSchema" },
      { icon: Workflow, title: "接口", detail: "现有路由继续负责提案、发布和会话。扩展提案支持的页面结构与引用校验，发布时覆盖新布局。", marker: "upsert_page · 发布校验" },
      { icon: Code2, title: "代码", detail: "给试玩端增加直播页渲染分支，并让编辑器能配置新字段。已有状态和跳转动作仍可复用。", marker: "MobileWorkPlayer · PageEditorFields" },
    ],
  },
];

function initialExample() {
  return { page: balconyExample.opening.initialPageId, state: getInitialWorkState(balconyExample), event: "" };
}

export function ExtensionExample() {
  const [mode, setMode] = useState(0);
  const [example, setExample] = useState(initialExample);
  const reduceMotion = useReducedMotion();
  const current = impacts[mode];
  const onBalcony = example.page === "page_balcony";
  const watched = example.state.watched_night_view === true;

  function run(actionId: string) {
    setExample((prev) => {
      const result = executeWorkAction({
        work: balconyExample,
        actionId,
        currentPageId: prev.page,
        currentState: prev.state,
      });
      if (!result.ok) return prev;
      return {
        page: result.nextPageId,
        state: result.nextState,
        event: result.systemEvents.at(-1) ?? prev.event,
      };
    });
  }

  return (
    <div className={styles.extension}>
      <div className={styles.extensionHead}>
        <div className={styles.switcher} role="group" aria-label="选择场景扩展方式">
          {impacts.map(({ label }, index) => (
            <button
              type="button"
              key={label}
              aria-pressed={mode === index}
              aria-controls="extension-impact"
              onClick={() => setMode(index)}
            >
              {label}
            </button>
          ))}
        </div>
        <div className={styles.extensionLegend} aria-label="改动范围图例">
          <span><i className={styles.extLegendChange} />需新增/扩展</span>
          <span><i className={styles.extLegendReuse} />直接复用</span>
        </div>
      </div>

      {/* Visualized 4-Layer Extension Impact Flow */}
      <div className={styles.extDiagramWrap}>
        <p className={styles.extDiagramSummary}>{current.summary}</p>
        <svg
          className={styles.extDiagramSvg}
          viewBox="0 0 920 112"
          role="img"
          aria-label={`扩展方式「${current.label}」的四层改动范围对比图`}
        >
          <defs>
            <marker id="ext-arrow-change" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto">
              <path d="M 1 1.5 L 8.5 5 L 1 8.5 z" fill="#a23311" />
            </marker>
            <marker id="ext-arrow-reuse" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto">
              <path d="M 1 1.5 L 8.5 5 L 1 8.5 z" fill="#0f766e" />
            </marker>
          </defs>

          {current.layers.map((layer, idx) => {
            const x = 12 + idx * 234;
            const y = 14;
            const w = 192;
            const h = 84;
            const isChange = layer.status === "change";
            const stroke = isChange ? "#a23311" : "#0f766e";
            const fill = isChange ? "#fff5ee" : "#f0fdfa";
            const nextLayer = current.layers[idx + 1];
            const arrowPath = `M ${x + w} ${y + h / 2} L ${x + 234} ${y + h / 2}`;
            const nextIsChange = nextLayer?.status === "change";
            const arrowStroke = isChange || nextIsChange ? "#a23311" : "#0f766e";

            return (
              <g key={`${mode}-${layer.id}`}>
                {nextLayer && (
                  <g>
                    <path
                      d={arrowPath}
                      fill="none"
                      stroke={arrowStroke}
                      strokeWidth={2}
                      strokeDasharray={isChange || nextIsChange ? undefined : "4 3"}
                      markerEnd={isChange || nextIsChange ? "url(#ext-arrow-change)" : "url(#ext-arrow-reuse)"}
                    />
                    {!reduceMotion && (
                      <circle r={3.6} fill={arrowStroke} stroke="#fff" strokeWidth={1.2}>
                        <animateMotion
                          dur="2.1s"
                          begin={`${(idx * 0.45).toFixed(2)}s`}
                          repeatCount="indefinite"
                          path={arrowPath}
                        />
                      </circle>
                    )}
                  </g>
                )}

                <rect
                  x={x}
                  y={y}
                  width={w}
                  height={h}
                  rx={10}
                  fill={fill}
                  stroke={stroke}
                  strokeWidth={isChange ? 2 : 1.5}
                  strokeDasharray={isChange ? undefined : "5 3"}
                />
                <rect
                  x={x + w - 68}
                  y={y + 10}
                  width={58}
                  height={19}
                  rx={9.5}
                  fill={stroke}
                />
                <text
                  x={x + w - 39}
                  y={y + 23}
                  textAnchor="middle"
                  className={styles.nodeTagText}
                >
                  {layer.badge}
                </text>
                <text x={x + 14} y={y + 34} className={styles.nodeTitle}>
                  {layer.title}
                </text>
                <text x={x + 14} y={y + 58} className={styles.nodeSub}>
                  {layer.subtitle}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      <div className={styles.extensionGrid}>
        <dl className={styles.impactList} id="extension-impact" aria-live="polite">
          {current.items.map(({ icon: Icon, title, detail, marker }) => (
            <div key={title}>
              <Icon aria-hidden="true" size={18} />
              <div><dt>{title}</dt><dd>{detail}</dd><code>{marker}</code></div>
            </div>
          ))}
        </dl>
        <div className={styles.sandbox}>
          <div className={styles.sandboxHead}>
            <span><MoonStar aria-hidden="true" size={16} /> 深夜阳台 · 互动示例</span>
            <button type="button" onClick={() => setExample(initialExample())} aria-label="重置阳台示例">
              <RotateCcw aria-hidden="true" size={15} />
            </button>
          </div>
          <div className={styles.sandboxBody}>
            <h3 aria-live="polite">{onBalcony ? "深夜阳台" : "林小满 · 私信"}</h3>
            <p role="status">{example.event || (onBalcony ? "远处的楼还亮着几扇窗。" : "从私信进入阳台，试试场景动作。")}</p>
            <div className={styles.sandboxActions}>
              {onBalcony ? (
                <>
                  <button type="button" disabled={watched} onClick={() => run("watch_night_view")}>
                    {watched ? <><Check aria-hidden="true" size={14} /> 已看过夜景</> : "看夜景"}
                  </button>
                  <button type="button" onClick={() => run("return_to_dm")}><ArrowLeft aria-hidden="true" size={14} /> 回到私信</button>
                </>
              ) : (
                <button type="button" onClick={() => run("go_balcony")}>去深夜阳台 <ArrowRight aria-hidden="true" size={14} /></button>
              )}
            </div>
          </div>
          <div className={styles.sandboxState}><span>游玩状态</span><strong>{watched ? "已看过夜景" : "还没看夜景"}</strong></div>
        </div>
      </div>
    </div>
  );
}
