"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Activity,
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  Code2,
  Cpu,
  Layers,
  RefreshCw,
  XCircle,
} from "lucide-react";
import { MobileWorkPlayer } from "@/components/mobile/MobileWorkPlayer";
import {
  LlmSettingsButton,
  loadClientLlmOverride,
} from "@/components/shared/LlmSettingsBar";
import { type LorebookEvalResult } from "@/lib/engine/lorebook";
import { type SessionMessageRecord } from "@/lib/engine/runtime";
import { type StateValue, type WorkDocument } from "@/lib/schema/work";
import { cn } from "@/lib/utils";

type TurnTrace = {
  id: string;
  userMessageId: string;
  assistantMessageId: string;
  modelUsed: string;
  providerMode: string;
  systemPrompt: string;
  messages: Array<{ role: string; content: string }>;
  stateSnapshot: Record<string, StateValue>;
  lorebookEvaluations: LorebookEvalResult[];
  injectedLorebookIds: string[];
  latencyMs: number;
  createdAt: string;
};

type VersionMeta = {
  id: string;
  versionNumber: number;
  label: string;
  changeSummary: string;
};

export function PlayWorkspace({
  initialVersionId,
  workId,
  versions,
  serverLlmConfigured,
  serverLlmModel,
}: {
  initialVersionId: string;
  workId: string;
  versions: VersionMeta[];
  serverLlmConfigured: boolean;
  serverLlmModel: string;
}) {
  const [selectedVersionId, setSelectedVersionId] = useState(initialVersionId);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [workDoc, setWorkDoc] = useState<WorkDocument | null>(null);
  const [versionLabel, setVersionLabel] = useState("");
  const [currentPageId, setCurrentPageId] = useState("");
  const [gameplayState, setGameplayState] = useState<Record<string, StateValue>>({});
  const [messages, setMessages] = useState<SessionMessageRecord[]>([]);
  const [turnTraces, setTurnTraces] = useState<TurnTrace[]>([]);
  const [selectedTraceIdx, setSelectedTraceIdx] = useState<number>(-1);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [actionBusy, setActionBusy] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [showRawPrompt, setShowRawPrompt] = useState(false);
  const [mobileDrawer, setMobileDrawer] = useState<"none" | "versions" | "inspector">("none");

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2600);
  };

  const startSession = useCallback(async (verId: string) => {
    setLoading(true);
    try {
      const res = await fetch("/api/runtime/sessions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ versionId: verId }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || "启动会话失败");
        return;
      }
      setSessionId(data.session.id);
      setWorkDoc(data.workVersion.document);
      setVersionLabel(data.workVersion.label);
      setCurrentPageId(data.session.currentPageId);
      setGameplayState(data.session.state);
      setMessages(data.messages);
      setTurnTraces([]);
      setSelectedTraceIdx(-1);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    startSession(selectedVersionId);
  }, [selectedVersionId, startSession]);

  const handleExecuteAction = async (actionId: string) => {
    if (!sessionId || actionBusy) return;
    setActionBusy(true);
    try {
      const res = await fetch(`/api/runtime/sessions/${sessionId}/actions`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ actionId }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || "执行动作失败");
        return;
      }
      setCurrentPageId(data.session.currentPageId);
      setGameplayState(data.session.state);
      setMessages(data.messages);
      if (data.outcome?.toasts?.length > 0) {
        showToast(data.outcome.toasts[0]);
      }
    } finally {
      setActionBusy(false);
    }
  };

  const handleSendMessage = async (content: string) => {
    if (!sessionId || sending) return;
    setSending(true);
    try {
      const llmOverride = loadClientLlmOverride();
      const res = await fetch(`/api/runtime/sessions/${sessionId}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content, llmOverride }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || "发送消息失败");
        return;
      }
      setMessages((prev) => [...prev, data.playerMessage, data.assistantMessage]);
      setTurnTraces((prev) => {
        const next = [...prev, data.trace];
        setSelectedTraceIdx(next.length - 1);
        return next;
      });
    } finally {
      setSending(false);
    }
  };

  const activeTrace =
    selectedTraceIdx >= 0 && selectedTraceIdx < turnTraces.length
      ? turnTraces[selectedTraceIdx]
      : turnTraces[turnTraces.length - 1] ?? null;

  return (
    <div className="flex min-h-screen flex-col bg-[#0a0b10]">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 flex h-[52px] items-center justify-between border-b border-zinc-800/80 bg-zinc-950/90 px-3 backdrop-blur lg:h-auto lg:px-5 lg:py-3">
        <div className="flex min-w-0 items-center gap-2 lg:gap-3">
          <Link
            href="/"
            className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-zinc-800 px-2 py-1.5 text-xs text-zinc-300 hover:bg-zinc-900 lg:px-2.5"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">首页</span>
          </Link>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <h1 className="truncate text-xs font-semibold text-zinc-100 lg:text-sm">
                {workDoc?.meta.title || "加载中..."}
              </h1>
              <span className="hidden rounded-full bg-violet-500/15 px-2 py-0.5 text-[11px] font-medium text-violet-300 sm:inline">
                {versionLabel}
              </span>
            </div>
            <p className="hidden text-[11px] text-zinc-400 lg:block">
              不可变版本快照驱动 · 状态流转与世界书上下文实时可观测
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1.5 lg:gap-2.5">
          {/* Mobile Drawer Triggers (< lg) */}
          <button
            type="button"
            onClick={() => setMobileDrawer(mobileDrawer === "versions" ? "none" : "versions")}
            className="inline-flex items-center gap-1 rounded-lg border border-zinc-800 bg-zinc-900 px-2 py-1.5 text-[11px] text-zinc-200 lg:hidden"
          >
            <Layers className="h-3.5 w-3.5 text-violet-400" />
            <span>版本</span>
          </button>
          <button
            type="button"
            onClick={() => setMobileDrawer(mobileDrawer === "inspector" ? "none" : "inspector")}
            className="inline-flex items-center gap-1 rounded-lg border border-zinc-800 bg-zinc-900 px-2 py-1.5 text-[11px] text-zinc-200 lg:hidden"
          >
            <BookOpen className="h-3.5 w-3.5 text-amber-400" />
            <span>上下文</span>
          </button>

          <div className="hidden sm:block">
            <LlmSettingsButton
              serverConfigured={serverLlmConfigured}
              serverModel={serverLlmModel}
            />
          </div>
          <button
            type="button"
            onClick={() => startSession(selectedVersionId)}
            title="重置会话"
            className="inline-flex items-center gap-1 rounded-lg border border-zinc-800 bg-zinc-900 px-2 py-1.5 text-xs text-zinc-200 hover:bg-zinc-800 lg:px-2.5"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span className="hidden lg:inline">重置会话</span>
          </button>
          <Link
            href={`/editor/${workId}`}
            className="hidden items-center gap-1.5 rounded-lg bg-violet-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-violet-500 lg:inline-flex"
          >
            <Layers className="h-3.5 w-3.5" />
            <span>打开编辑器</span>
          </Link>
        </div>
      </header>

      {/* Main 3-column Layout on desktop, Full-bleed Mobile Player on < lg */}
      <main className="mx-auto grid w-full max-w-[1440px] flex-1 grid-cols-1 gap-0 p-0 lg:grid-cols-[270px_400px_1fr] lg:gap-6 lg:p-6">
        {/* Left: Version Switcher & Quick Test Prompts */}
        <aside
          className={cn(
            "space-y-4",
            mobileDrawer === "versions"
              ? "fixed inset-x-0 bottom-0 top-[52px] z-40 overflow-y-auto bg-[#0a0b10]/95 p-4 backdrop-blur lg:static lg:bg-transparent lg:p-0"
              : "hidden lg:block"
          )}
        >
          <section className="rounded-2xl border border-zinc-800/80 bg-zinc-950 p-4">
            <h2 className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-zinc-400">
              <Layers className="h-3.5 w-3.5 text-violet-400" />
              <span>切换试玩版本（不可变快照）</span>
            </h2>
            <div className="space-y-2">
              {versions.map((v) => (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => {
                    setSelectedVersionId(v.id);
                    setMobileDrawer("none");
                  }}
                  className={cn(
                    "w-full rounded-xl border p-2.5 text-left transition",
                    selectedVersionId === v.id
                      ? "border-violet-500/60 bg-violet-500/10 text-zinc-100"
                      : "border-zinc-800/80 bg-zinc-900/40 text-zinc-400 hover:border-zinc-700 hover:text-zinc-200"
                  )}
                >
                  <div className="text-xs font-semibold">{v.label}</div>
                  {v.changeSummary && (
                    <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-zinc-400">
                      {v.changeSummary}
                    </p>
                  )}
                </button>
              ))}
            </div>
          </section>

          <section className="rounded-2xl border border-zinc-800/80 bg-zinc-950 p-4">
            <h2 className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-zinc-400">
              快捷测试输入（验证世界书）
            </h2>
            <p className="mb-3 text-[11px] leading-relaxed text-zinc-500">
              分别点击「未命中」与「命中」输入，观察右侧世界书评估状态和 Prompt 注入变化：
            </p>
            <div className="space-y-2">
              <button
                type="button"
                disabled={sending || loading || currentPageId !== "page_dm"}
                onClick={() => handleSendMessage("我刚把夜宵放到客厅茶几上了，你出来吃吧！")}
                className="w-full rounded-lg border border-zinc-800 bg-zinc-900/70 px-3 py-2 text-left text-xs text-zinc-200 hover:border-violet-500/40 disabled:opacity-40"
              >
                <span className="mb-0.5 block text-[10px] font-semibold text-sky-400">
                  场景状态联测
                </span>
                「我刚把夜宵放到客厅茶几上了，你出来吃吧！」
              </button>
              <button
                type="button"
                disabled={sending || loading || currentPageId !== "page_dm"}
                onClick={() => handleSendMessage("你今天直播唱了什么歌呀，辛苦啦")}
                className="w-full rounded-lg border border-zinc-800 bg-zinc-900/70 px-3 py-2 text-left text-xs text-zinc-200 hover:border-zinc-700 disabled:opacity-40"
              >
                <span className="mb-0.5 block text-[10px] font-semibold text-zinc-400">
                  世界书【未命中】测试
                </span>
                「你今天直播唱了什么歌呀，辛苦啦」
              </button>
              <button
                type="button"
                disabled={sending || loading || currentPageId !== "page_dm"}
                onClick={() => handleSendMessage("顺便问下，你十万粉写的免单券还算数吗？满崽请客！")}
                className="w-full rounded-lg border border-emerald-500/30 bg-emerald-500/5 px-3 py-2 text-left text-xs text-zinc-200 hover:border-emerald-500/60 disabled:opacity-40"
              >
                <span className="mb-0.5 block text-[10px] font-semibold text-emerald-400">
                  世界书【命中】测试
                </span>
                「你十万粉写的免单券还算数吗？满崽请客！」
              </button>
            </div>
          </section>
        </aside>

        {/* Center: Mobile Runtime Frame */}
        <section className="flex flex-col items-center">
          {loading || !workDoc ? (
            <div className="flex h-[calc(100dvh-52px)] w-full items-center justify-center bg-zinc-950 text-xs text-zinc-400 lg:h-[740px] lg:w-[375px] lg:rounded-[34px] lg:border-[6px] lg:border-zinc-800">
              正在初始化游玩会话...
            </div>
          ) : (
            <MobileWorkPlayer
              work={workDoc}
              currentPageId={currentPageId}
              gameplayState={gameplayState}
              messages={messages}
              onExecuteAction={handleExecuteAction}
              onSendMessage={handleSendMessage}
              sending={sending}
              actionBusy={actionBusy}
              toastMessage={toast}
              fullScreenOnMobile
            />
          )}
        </section>

        {/* Right: Runtime State & Context Inspector */}
        <section
          className={cn(
            "space-y-4",
            mobileDrawer === "inspector"
              ? "fixed inset-x-0 bottom-0 top-[52px] z-40 overflow-y-auto bg-[#0a0b10]/95 p-4 backdrop-blur lg:static lg:bg-transparent lg:p-0"
              : "hidden lg:block"
          )}
        >
          {/* Live Gameplay State */}
          <div className="rounded-2xl border border-zinc-800/80 bg-zinc-950 p-4">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-zinc-400">
                <Activity className="h-3.5 w-3.5 text-emerald-400" />
                <span>实时游玩状态（Gameplay State）</span>
              </h2>
              <span className="rounded bg-zinc-900 px-2 py-0.5 font-mono text-[10px] text-zinc-400">
                page: {currentPageId}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
              {Object.entries(gameplayState).map(([k, v]) => {
                const schemaDef = workDoc?.stateSchema.find((s) => s.key === k);
                return (
                  <div
                    key={k}
                    className="rounded-xl border border-zinc-800/80 bg-zinc-900/50 p-2.5"
                  >
                    <div className="text-[11px] text-zinc-400">
                      {schemaDef?.label || k}
                    </div>
                    <div className="mt-1 truncate font-mono text-xs font-semibold text-zinc-100">
                      {typeof v === "boolean" ? (
                        <span className={v ? "text-emerald-400" : "text-zinc-400"}>
                          {String(v)}
                        </span>
                      ) : (
                        String(v)
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Worldbook & Turn Context Inspector */}
          <div className="rounded-2xl border border-zinc-800/80 bg-zinc-950 p-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-zinc-400">
                <BookOpen className="h-3.5 w-3.5 text-amber-400" />
                <span>本轮上下文与世界书命中验证</span>
              </h2>
              {turnTraces.length > 0 && (
                <div className="flex items-center gap-1.5">
                  {turnTraces.map((t, idx) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setSelectedTraceIdx(idx)}
                      className={cn(
                        "rounded-md px-2 py-0.5 text-[11px] font-medium",
                        (selectedTraceIdx === -1
                          ? idx === turnTraces.length - 1
                          : selectedTraceIdx === idx)
                          ? "bg-violet-600 text-white"
                          : "bg-zinc-900 text-zinc-400 hover:text-zinc-200"
                      )}
                    >
                      第 {idx + 1} 轮
                    </button>
                  ))}
                </div>
              )}
            </div>

            {!activeTrace ? (
              <div className="rounded-xl border border-dashed border-zinc-800 p-6 text-center text-xs text-zinc-500">
                在左侧手机私信中发送一条消息后，此处将实时展示该轮实际送入模型的{" "}
                <span className="text-zinc-300">System Prompt</span>、
                <span className="text-zinc-300">游玩状态快照</span> 与每条{" "}
                <span className="text-zinc-300">世界书的命中/未命中评估结果</span>。
              </div>
            ) : (
              <div className="space-y-4">
                {/* Model & Execution Meta */}
                <div className="flex flex-wrap items-center gap-2 text-[11px]">
                  <span className="inline-flex items-center gap-1 rounded-full border border-zinc-800 bg-zinc-900 px-2.5 py-1 text-zinc-200">
                    <Cpu className="h-3 w-3 text-violet-400" />
                    {activeTrace.modelUsed}
                  </span>
                  <span
                    className={cn(
                      "rounded-full px-2.5 py-1 font-medium",
                      activeTrace.providerMode === "live_llm"
                        ? "bg-emerald-500/15 text-emerald-300"
                        : "bg-amber-500/15 text-amber-300"
                    )}
                  >
                    {activeTrace.providerMode === "live_llm"
                      ? "真实模型响应"
                      : "本地回退模式（上下文按真实结构组装）"}
                  </span>
                  <span className="text-zinc-500">{activeTrace.latencyMs} ms</span>
                </div>

                {/* Lorebook Evaluation Table */}
                <div className="space-y-2">
                  <div className="text-[11px] font-medium text-zinc-400">
                    世界书条目评估（已注入 {activeTrace.injectedLorebookIds.length} /{" "}
                    {activeTrace.lorebookEvaluations.length} 条）
                  </div>
                  {activeTrace.lorebookEvaluations.map((ev) => (
                    <div
                      key={ev.entryId}
                      className={cn(
                        "rounded-xl border p-3 text-xs",
                        ev.matched
                          ? "border-emerald-500/40 bg-emerald-500/10"
                          : "border-zinc-800/80 bg-zinc-900/40"
                      )}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 font-semibold text-zinc-100">
                          {ev.matched ? (
                            <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                          ) : (
                            <XCircle className="h-4 w-4 text-zinc-500" />
                          )}
                          <span>{ev.title}</span>
                        </div>
                        <span
                          className={cn(
                            "rounded-full px-2 py-0.5 text-[10px] font-semibold",
                            ev.matched
                              ? "bg-emerald-500/20 text-emerald-200"
                              : "bg-zinc-800 text-zinc-400"
                          )}
                        >
                          {ev.matched ? "已进入当轮上下文" : "未命中"}
                        </span>
                      </div>
                      <p className="mt-1 text-[11px] text-zinc-300">{ev.reason}</p>
                      <div className="mt-1.5 font-mono text-[10px] text-zinc-500">
                        id: {ev.entryId} · mode: {ev.triggerMode} · priority: {ev.priority}
                      </div>
                    </div>
                  ))}
                </div>

                {/* Exact Assembled System Prompt & Messages */}
                <div>
                  <button
                    type="button"
                    onClick={() => setShowRawPrompt((v) => !v)}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-violet-300 hover:text-violet-200"
                  >
                    <Code2 className="h-3.5 w-3.5" />
                    <span>
                      {showRawPrompt
                        ? "收起当轮完整上下文 Prompt"
                        : "展开查看当轮实际送入模型的完整 System Prompt & Messages"}
                    </span>
                  </button>

                  {showRawPrompt && (
                    <div className="mt-2.5 space-y-2.5">
                      <div>
                        <div className="mb-1 text-[10px] font-semibold uppercase text-zinc-400">
                          System Prompt
                        </div>
                        <pre className="max-h-64 overflow-auto whitespace-pre-wrap rounded-xl border border-zinc-800 bg-black/70 p-3 font-mono text-[11px] leading-relaxed text-zinc-300">
                          {activeTrace.systemPrompt}
                        </pre>
                      </div>
                      <div>
                        <div className="mb-1 text-[10px] font-semibold uppercase text-zinc-400">
                          Conversation Messages ({activeTrace.messages.length} 条)
                        </div>
                        <pre className="max-h-56 overflow-auto whitespace-pre-wrap rounded-xl border border-zinc-800 bg-black/70 p-3 font-mono text-[11px] leading-relaxed text-zinc-300">
                          {JSON.stringify(activeTrace.messages, null, 2)}
                        </pre>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </section>
      </main>
    </div>
  );
}
