"use client";

import { useState } from "react";
import { ArrowLeft, ArrowRight, Check, ChevronDown, MoonStar, RotateCcw } from "lucide-react";
import { executeWorkAction, getInitialWorkState } from "@/lib/engine/runtime";
import { balconyExample } from "./balcony-example";
import styles from "./submission.module.css";

const impacts = [
  {
    label: "复用场景布局",
    summary: "新增阳台只需补充作品配置和素材。沿用现有 API、数据表结构和渲染器。",
    rows: [
      {
        title: "数据库里的作品配置",
        detail: "新增阳台页面、往返入口、看夜景动作和状态。发布时新增一条版本记录。",
        location: "work_drafts.document_json → work_versions.document_json",
        note: "pages、actions、stateSchema 是这份作品 JSON 内的字段。",
      },
      {
        title: "后端接口",
        detail: "玩家点击热区时，向现有会话动作接口提交 actionId。",
        location: "POST /api/runtime/sessions/{sessionId}/actions",
      },
      {
        title: "后端执行",
        detail: "现有执行器更新「已看夜景」状态并记录场景事件。回到私信发消息时，服务端读取这些变化来组装上下文。",
        location: "executeWorkAction → play_sessions.state_json、session_messages",
      },
      {
        title: "前端界面",
        detail: "按阳台配置画出背景、热区和返回按钮，复用客厅的渲染方式。",
        location: "MobileWorkPlayer.tsx · interactive_scene",
      },
    ],
  },
  {
    label: "新增布局类型",
    summary: "如果新增直播弹幕页，需要扩展页面结构、校验、编辑器和试玩渲染。提案、发布和试玩沿用现有路由。",
    rows: [
      {
        title: "数据库里的作品配置",
        detail: "给 pages 中的页面定义增加直播布局及视频、弹幕字段。继续使用作品 JSON 保存。",
        location: "PageDefinitionSchema → work_drafts.document_json",
      },
      {
        title: "后端接口",
        detail: "沿用现有提案、发布和试玩接口。提案的页面数据可以包含新增的布局类型。",
        location: "POST /api/works/{workId}/agent/propose",
      },
      {
        title: "后端校验",
        detail: "扩展页面结构校验和动作引用检查，让新布局能通过提案审核和发布校验。",
        location: "upsert_page · validateWorkDocument",
      },
      {
        title: "前端界面",
        detail: "编辑器增加视频与弹幕配置，试玩端增加对应的布局渲染。",
        location: "PageEditorFields.tsx · MobileWorkPlayer.tsx",
      },
    ],
  },
] as const;

const hotspotSample = `// pages[].elements 中的热区配置节选
{
  kind: "hotspot",
  label: "看夜景",
  actionId: "watch_night_view",
}

// actions.watch_night_view.effects 中的效果节选
{
  type: "set_state",
  key: "watched_night_view",
  value: true,
}`;

const actionSample = `case "set_state": {
  const before = nextState[effect.key];
  nextState[effect.key] = effect.value;
  stateChanges.push({ key: effect.key, before, after: effect.value });
  break;
}`;

function initialExample() {
  return { page: balconyExample.opening.initialPageId, state: getInitialWorkState(balconyExample), event: "" };
}

export function ExtensionExample() {
  const [mode, setMode] = useState(0);
  const [example, setExample] = useState(initialExample);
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
      </div>

      <div id="extension-impact" aria-live="polite">
        <p className={styles.extensionSummary}>{current.summary}</p>
        <table className={styles.impactTable} aria-label={`${current.label}的改动范围`}>
          <thead>
            <tr>
              <th scope="col">层级</th>
              <th scope="col">具体变化</th>
            </tr>
          </thead>
          <tbody>
            {current.rows.map((row) => (
              <tr key={row.title}>
                <th scope="row">{row.title}</th>
                <td>
                  <p>{row.detail}</p>
                  <code>{row.location}</code>
                  {"note" in row && <p className={styles.impactNote}>{row.note}</p>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {mode === 0 && (
        <div className={styles.extensionGrid}>
          <div>
            <details className={styles.extensionCode}>
              <summary>
                <span>查看代码 · 点一次「看夜景」发生了什么</span>
                <ChevronDown aria-hidden="true" size={16} />
              </summary>
              <div className={styles.extensionCodeBody}>
                <h4>1. 热区绑定动作</h4>
                <p>热区和动作共用同一个 ID。点热区后，试玩端把这个 ID 发给动作接口。</p>
                <pre><code>{hotspotSample}</code></pre>
                <h4>2. 执行器更新状态</h4>
                <p>执行器找到动作后按效果类型运行。正式试玩的动作接口把新状态写入 <code>play_sessions.state_json</code>，场景事件写入 <code>session_messages</code>。</p>
                <pre><code>{actionSample}</code></pre>
              </div>
            </details>
            <p className={styles.exampleNote}>交付页示例在浏览器内运行，正式试玩由服务端执行并保存进度。</p>
          </div>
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
            <div className={styles.sandboxState}>
              <code>watched_night_view</code>
              <strong aria-live="polite">{String(watched)}</strong>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
