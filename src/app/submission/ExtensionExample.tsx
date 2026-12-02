"use client";

import { useState } from "react";
import { ArrowLeft, ArrowRight, Check, Code2, Database, MoonStar, RotateCcw, Workflow } from "lucide-react";
import { executeWorkAction, getInitialWorkState } from "@/lib/engine/runtime";
import { balconyExample } from "./balcony-example";
import styles from "./submission.module.css";

const impacts = [
  {
    label: "复用场景布局",
    items: [
      { icon: Database, title: "数据", detail: "新建阳台页面、私信入口和往返动作。看夜景热区绑定一个动作，写入状态并追加场景事件。", marker: "pages · actions · stateSchema" },
      { icon: Workflow, title: "接口", detail: "沿用现有提案、应用与发布接口。试玩继续通过会话动作接口执行，发送私信时读取更新后的状态。", marker: "POST /api/runtime/sessions/[sessionId]/actions" },
      { icon: Code2, title: "代码", detail: "新场景复用互动场景渲染器和现有动作执行器，只需提供背景素材与作品数据。", marker: "interactive_scene" },
    ],
  },
  {
    label: "新增布局类型",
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
  const onBalcony = example.page === "page_balcony";
  const watched = example.state.watched_night_view === true;

  function run(actionId: string) {
    setExample((current) => {
      const result = executeWorkAction({
        work: balconyExample,
        actionId,
        currentPageId: current.page,
        currentState: current.state,
      });
      if (!result.ok) return current;
      return {
        page: result.nextPageId,
        state: result.nextState,
        event: result.systemEvents.at(-1) ?? current.event,
      };
    });
  }

  return (
    <div className={styles.extension}>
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
      <div className={styles.extensionGrid}>
        <dl className={styles.impactList} id="extension-impact" aria-live="polite">
          {impacts[mode].items.map(({ icon: Icon, title, detail, marker }) => (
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
