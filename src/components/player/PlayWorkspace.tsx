"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { DEFAULT_WORK_ID } from "@/db/seed-data";
import { ArrowLeft, Eye, Pencil, RefreshCw } from "lucide-react";
import * as m from "motion/react-m";
import { PressButton, useEnterMotion } from "@/components/InteractionMotion";
import { MobileWorkPlayer } from "@/components/mobile/MobileWorkPlayer";
import { type LorebookEvalResult } from "@/lib/engine/lorebook";
import { type SessionMessageRecord } from "@/lib/engine/runtime";
import { type StateValue, type WorkDocument } from "@/lib/schema/work";
import { cn, displayVersionLabel } from "@/lib/utils";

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
  reviewMode,
  versions,
}: {
  initialVersionId: string;
  workId: string;
  reviewMode: boolean;
  versions: VersionMeta[];
}) {
  const [selectedVersionId, setSelectedVersionId] = useState(initialVersionId);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [workDoc, setWorkDoc] = useState<WorkDocument | null>(null);
  const [versionLabel, setVersionLabel] = useState("");
  const [currentPageId, setCurrentPageId] = useState("");
  const [gameplayState, setGameplayState] = useState<Record<string, StateValue>>({});
  const [messages, setMessages] = useState<SessionMessageRecord[]>([]);
  const [turnTraces, setTurnTraces] = useState<TurnTrace[]>([]);
  const [selectedTraceId, setSelectedTraceId] = useState("");
  const [desktopTraceOpen, setDesktopTraceOpen] = useState(reviewMode);
  const [traceLoading, setTraceLoading] = useState(false);
  const [traceError, setTraceError] = useState(false);
  const [traceRetry, setTraceRetry] = useState(0);
  const [loading, setLoading] = useState(true);
  const [sessionError, setSessionError] = useState<string | null>(null);
  const [latestReplyId, setLatestReplyId] = useState<string>();
  const [pendingMessage, setPendingMessage] = useState<SessionMessageRecord | null>(null);
  const sending = pendingMessage !== null;
  const sendInFlight = useRef(false);
  const [actionBusy, setActionBusy] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [showRawPrompt, setShowRawPrompt] = useState(false);
  const [mobileDrawer, setMobileDrawer] = useState<"none" | "versions" | "inspector">("none");
  const mobileTraceOpen = mobileDrawer === "inspector";
  const traceOpen = desktopTraceOpen || mobileTraceOpen;

  const versionDrawerMotion = useEnterMotion(mobileDrawer === "versions");
  const inspectorMotion = useEnterMotion(mobileTraceOpen);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2600);
  };

  const startSession = useCallback(async (verId: string, signal?: AbortSignal, restart = false) => {
    setLoading(true);
    setSessionError(null);
    setSessionId(null);
    setWorkDoc(null);
    setVersionLabel("");
    setCurrentPageId("");
    setGameplayState({});
    setMessages([]);
    setLatestReplyId(undefined);
    setTurnTraces([]);
    setSelectedTraceId("");
    setTraceLoading(false);
    setTraceError(false);
    setShowRawPrompt(false);
    try {
      const storageKey = `scenedraft:session:${verId}`;
      let savedId: string | null = null;
      try {
        if (!restart) savedId = sessionStorage.getItem(storageKey);
      } catch {}
      let data;
      if (savedId) {
        const saved = await fetch(`/api/runtime/sessions/${encodeURIComponent(savedId)}?includeTraces=0`, { signal });
        if (!saved.ok && saved.status !== 404) throw new Error("无法恢复试玩进度，请重试。");
        if (saved.ok) {
          const previous = await saved.json();
          if (previous.session.versionId === verId && previous.workVersion) data = previous;
        }
      }
      if (signal?.aborted) return;
      if (!data) {
        const res = await fetch("/api/runtime/sessions", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ versionId: verId }),
          signal,
        });
        data = await res.json();
        if (!res.ok) throw new Error(data.error || "故事加载失败");
      }
      if (signal?.aborted) return;
      try { sessionStorage.setItem(storageKey, data.session.id); } catch {}
      setSessionId(data.session.id);
      setWorkDoc(data.workVersion.document);
      setVersionLabel(displayVersionLabel(data.workVersion.label));
      setCurrentPageId(data.session.currentPageId);
      setGameplayState(data.session.state);
      setMessages(data.messages);
    } catch (error) {
      if (!signal?.aborted) {
        setSessionError(error instanceof Error ? error.message : "故事加载失败");
      }
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void startSession(selectedVersionId, controller.signal);
    return () => controller.abort();
  }, [selectedVersionId, startSession]);

  useEffect(() => {
    if (!traceOpen || !sessionId) return;
    const controller = new AbortController();
    const { signal } = controller;
    const url = `/api/runtime/sessions/${encodeURIComponent(sessionId)}`;

    async function loadTraces() {
      setTraceLoading(true);
      setTraceError(false);
      try {
        const response = await fetch(url, { signal });
        if (!response.ok) throw new Error("无法加载上下文追踪");
        const { turnTraces: savedTraces }: { turnTraces: TurnTrace[] } = await response.json();
        if (signal.aborted) return;
        setTurnTraces((current) => Array.from(
          new Map([...savedTraces, ...current].map((trace) => [trace.id, trace])).values()
        ));
      } catch {
        if (!signal.aborted) setTraceError(true);
      } finally {
        if (!signal.aborted) setTraceLoading(false);
      }
    }

    void loadTraces();
    return () => controller.abort();
  }, [sessionId, traceOpen, traceRetry]);

  const busy = loading || sending || actionBusy;
  const canSendMessage = !busy && workDoc?.pages.some(
    (page) => page.id === currentPageId && page.layout === "dm_chat"
  );

  const handleExecuteAction = async (actionId: string) => {
    if (!sessionId || busy) return;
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
    } catch {
      showToast("执行动作失败，请重试。");
    } finally {
      setActionBusy(false);
    }
  };

  const handleSendMessage = async (content: string) => {
    if (!sessionId || !canSendMessage || sendInFlight.current) return false;
    sendInFlight.current = true;
    const now = new Date();
    setPendingMessage({
      id: "pending-player-message",
      sender: "player",
      content,
      pageId: currentPageId,
      timestampLabel: "",
      createdAt: now.toISOString(),
    });
    setMobileDrawer("none");
    try {
      const res = await fetch(`/api/runtime/sessions/${sessionId}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || "发送消息失败");
        return false;
      }
      setLatestReplyId(data.assistantMessage.id);
      setMessages((prev) => [...prev, data.playerMessage, data.assistantMessage]);
      const trace: TurnTrace | undefined = data.trace;
      if (trace) {
        setTurnTraces((prev) => prev.some((item) => item.id === trace.id) ? prev : [...prev, trace]);
      }
      return true;
    } catch {
      showToast("发送消息失败，请重试。");
      return false;
    } finally {
      sendInFlight.current = false;
      setPendingMessage(null);
    }
  };

  const activeTrace = turnTraces.find((trace) => trace.id === selectedTraceId) ?? turnTraces.at(-1);
  const traceIsLive = activeTrace?.providerMode === "live_llm";

  return (
    <div className="flex min-h-screen flex-col bg-[#f9f8f5] text-[#171614]">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 flex h-[52px] items-center justify-between border-b border-[#e5e2da] bg-white px-3 lg:h-14 lg:px-5">
        <div className="flex min-w-0 items-center gap-3">
          <Link
            href="/"
            aria-label="返回工作台"
            className="inline-flex shrink-0 items-center gap-1.5 rounded-md border border-[#e5e2da] bg-white px-2.5 py-1.5 text-xs font-medium text-[#5c5952] transition-colors duration-150 hover:bg-[#f2f0eb] hover:text-[#171614]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">工作台</span>
          </Link>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="truncate text-xs font-semibold text-[#171614] lg:text-sm">
                {workDoc?.meta.title || "加载中..."}
              </h1>
              <span className="hidden font-mono text-[11px] text-[#8c887e] sm:inline">
                {versionLabel}
              </span>
            </div>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {(reviewMode || versions.length > 1) && (
            <PressButton
              type="button"
              aria-expanded={mobileDrawer === "versions"}
              onClick={() => setMobileDrawer(mobileDrawer === "versions" ? "none" : "versions")}
              className={cn(
                "rounded-md border px-2.5 py-1.5 text-[11px] font-medium transition-colors duration-150",
                reviewMode && "lg:hidden",
                mobileDrawer === "versions"
                  ? "border-[#171614] bg-[#171614] text-white"
                  : "border-[#e5e2da] bg-white text-[#171614]"
              )}
            >
              版本
            </PressButton>
          )}
          {([
            { open: mobileTraceOpen, toggle: () => setMobileDrawer(mobileTraceOpen ? "none" : "inspector"), visibility: "lg:hidden" },
            { open: desktopTraceOpen, toggle: () => setDesktopTraceOpen(!desktopTraceOpen), visibility: "hidden lg:inline-flex" },
          ]).map(({ open, toggle, visibility }) => (
            <button
              key={visibility}
              type="button"
              aria-label={open ? "关闭上下文追踪" : "查看上下文追踪"}
              aria-expanded={open}
              aria-controls="play-context-inspector"
              onClick={toggle}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors duration-150",
                visibility,
                open
                  ? "border-[#c2410c] bg-[#fff7ed] text-[#9a3412] hover:bg-[#ffedd5]"
                  : "border-[#e5e2da] bg-white text-[#5c5952] hover:bg-[#f2f0eb] hover:text-[#171614]"
              )}
            >
              <Eye aria-hidden="true" className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">上下文追踪</span>
            </button>
          ))}
          <button
            type="button"
            onClick={() => {
              setMobileDrawer("none");
              void startSession(selectedVersionId, undefined, true);
            }}
            disabled={busy}
            title="重新开始"
            aria-label="重新开始"
            className="inline-flex items-center gap-1.5 rounded-md border border-[#e5e2da] bg-white px-2.5 py-1.5 text-xs font-medium text-[#5c5952] transition-colors duration-150 hover:bg-[#f2f0eb] hover:text-[#171614]"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span className="hidden lg:inline">重新开始</span>
          </button>
          <Link
            href={`/editor/${workId}?fromVersion=${encodeURIComponent(selectedVersionId)}${reviewMode ? "&review=1" : ""}`}
            aria-label="打开编辑器"
            className="inline-flex items-center gap-1.5 rounded-md border border-[#e5e2da] bg-white px-2.5 py-1.5 text-xs font-medium text-[#171614] transition-colors duration-150 hover:bg-[#f2f0eb]"
          >
            <Pencil aria-hidden="true" className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">打开编辑器</span>
          </Link>
        </div>
      </header>

      {/* Main Layout: Full-bleed Mobile Player (< lg), 3-Column Hairline Studio (>= lg) */}
      <main className={cn(
        "grid flex-1 grid-cols-1",
        reviewMode && !desktopTraceOpen && "lg:grid-cols-[260px_minmax(0,1fr)]",
        desktopTraceOpen && (reviewMode
          ? "lg:grid-cols-[260px_420px_minmax(0,1fr)]"
          : "lg:grid-cols-[420px_minmax(0,1fr)]")
      )}>
        {/* Left Pane: Versions & Test Inputs */}
        {(reviewMode || mobileDrawer === "versions") && (
          <m.aside
            key={mobileDrawer === "versions" ? "open" : "docked"}
            {...versionDrawerMotion}
            aria-label="发布版本"
            className={cn(
              "border-r border-[#e5e2da] bg-white",
              mobileDrawer === "versions"
                ? "fixed inset-x-0 bottom-0 top-[52px] z-20 overflow-y-auto"
                : "hidden lg:block",
              reviewMode
                ? "lg:static"
                : "lg:inset-x-auto lg:bottom-auto lg:right-5 lg:top-16 lg:max-h-[75vh] lg:w-80 lg:rounded-lg lg:border lg:shadow-lg"
            )}
          >
            <div className="border-b border-[#e5e2da] p-4">
              <h2 className="mb-3 text-[11px] font-semibold uppercase tracking-wider text-[#8c887e]">
                发布版本
              </h2>
              <div className="space-y-1">
                {versions.map((v) => {
                  const active = selectedVersionId === v.id;
                  return (
                    <button
                      key={v.id}
                      type="button"
                      aria-pressed={active}
                      disabled={busy}
                      onClick={() => {
                        window.history.replaceState(null, "", `/play/${v.id}${reviewMode ? "?review=1" : ""}`);
                        setSelectedVersionId(v.id);
                        setMobileDrawer("none");
                      }}
                      className={cn(
                        "w-full rounded-md px-2.5 py-2 text-left transition-colors duration-150",
                        active
                          ? "bg-[#fff3ed] text-[#171614]"
                          : "text-[#5c5952] hover:bg-[#f2f0eb] hover:text-[#171614]"
                      )}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-medium">{displayVersionLabel(v.label)}</span>
                        {active && (
                          <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#c2410c]" />
                        )}
                      </div>
                      {reviewMode && v.changeSummary && (
                        <p className="mt-0.5 line-clamp-2 text-[11px] leading-relaxed text-[#8c887e]">
                          {v.changeSummary}
                        </p>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {reviewMode && workId === DEFAULT_WORK_ID && (
              <div className="p-4">
                <h2 className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-[#8c887e]">
                  快捷验证输入
                </h2>
                <div className="divide-y divide-[#e5e2da] rounded-md border border-[#e5e2da]">
                  <button
                    type="button"
                    disabled={!canSendMessage}
                    onClick={() => handleSendMessage("我刚把夜宵放到客厅茶几上了，你出来吃吧！")}
                    className="w-full px-3 py-2.5 text-left transition-colors duration-150 hover:bg-[#f9f8f5] disabled:opacity-40"
                  >
                    <span className="block text-[11px] font-medium text-[#5c5952]">
                      场景状态联测
                    </span>
                    <span className="mt-0.5 block text-xs text-[#171614]">
                      「我刚把夜宵放到客厅茶几上了，你出来吃吧！」
                    </span>
                  </button>
                  <button
                    type="button"
                    disabled={!canSendMessage}
                    onClick={() => handleSendMessage("你今天直播唱了什么歌呀，辛苦啦")}
                    className="w-full px-3 py-2.5 text-left transition-colors duration-150 hover:bg-[#f9f8f5] disabled:opacity-40"
                  >
                    <span className="block text-[11px] font-medium text-[#8c887e]">
                      世界书 · 未命中
                    </span>
                    <span className="mt-0.5 block text-xs text-[#171614]">
                      「你今天直播唱了什么歌呀，辛苦啦」
                    </span>
                  </button>
                  <button
                    type="button"
                    disabled={!canSendMessage}
                    onClick={() => handleSendMessage("顺便问下，你十万粉写的免单券还算数吗？满崽请客！")}
                    className="w-full px-3 py-2.5 text-left transition-colors duration-150 hover:bg-[#f9f8f5] disabled:opacity-40"
                  >
                    <span className="block text-[11px] font-medium text-[#15803d]">
                      世界书 · 命中
                    </span>
                    <span className="mt-0.5 block text-xs text-[#171614]">
                      「你十万粉写的免单券还算数吗？满崽请客！」
                    </span>
                  </button>
                </div>
              </div>
            )}
          </m.aside>
        )}

        {/* Center Stage: Mobile Device Viewport */}
        <section className={cn("flex flex-col items-center justify-start bg-[#f9f8f5] lg:py-6", desktopTraceOpen && "lg:border-r lg:border-[#e5e2da]")}>
          {loading || !workDoc ? (
            <div className="flex h-[calc(100dvh-52px)] w-full items-center justify-center bg-[#121316] text-xs text-[#8c8a84] lg:h-[720px] lg:w-[375px] lg:rounded-[28px]">
              {sessionError ? (
                <div className="space-y-3 text-center">
                  <p role="alert">{sessionError}</p>
                  <button className="underline" type="button" onClick={() => void startSession(selectedVersionId)}>重试</button>
                </div>
              ) : "正在加载故事..."}
            </div>
          ) : (
            <MobileWorkPlayer
              key={sessionId}
              work={workDoc}
              currentPageId={currentPageId}
              gameplayState={gameplayState}
              messages={pendingMessage ? [...messages, pendingMessage] : messages}
              animatedMessageId={pendingMessage?.id ?? latestReplyId}
              onExecuteAction={handleExecuteAction}
              onSendMessage={handleSendMessage}
              sending={sending}
              actionBusy={sending || actionBusy}
              toastMessage={toast}
              fullScreenOnMobile
            />
          )}
        </section>

        {/* Right Pane: Live State & Context Inspector */}
        {traceOpen && (
          <m.section
            id="play-context-inspector"
            {...inspectorMotion}
            aria-label="上下文追踪"
            className={cn(
              "min-w-0 bg-white",
              mobileTraceOpen
                ? "fixed inset-x-0 bottom-0 top-[52px] z-20 overflow-y-auto lg:static"
                : "hidden",
              desktopTraceOpen ? "lg:block" : "lg:hidden"
            )}
          >
            {/* Live Gameplay State */}
            <div className="border-b border-[#e5e2da] p-5">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-[11px] font-semibold uppercase tracking-wider text-[#8c887e]">
                  当前状态
                </h2>
                <span className="text-xs text-[#8c887e]">
                  {workDoc?.pages.find((p) => p.id === currentPageId)?.title || currentPageId}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-3">
                {Object.entries(gameplayState).map(([k, v]) => {
                  const schemaDef = workDoc?.stateSchema.find((s) => s.key === k);
                  return (
                    <div key={k} className="border-l-2 border-[#e5e2da] pl-3">
                      <div className="text-[11px] text-[#8c887e]">
                        {schemaDef?.label || k}
                      </div>
                      <div className="mt-0.5 truncate font-mono text-xs font-medium text-[#171614]">
                        {typeof v === "boolean" ? (
                          <span className={v ? "text-[#15803d]" : "text-[#8c887e]"}>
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
            <div className="p-5">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-[11px] font-semibold uppercase tracking-wider text-[#8c887e]">
                  本轮上下文与世界书追踪
                </h2>
                {turnTraces.length > 0 && (
                  <select
                    aria-label="选择对话轮次"
                    value={selectedTraceId}
                    onChange={(event) => setSelectedTraceId(event.target.value)}
                    className="max-w-full rounded-md border border-[#e5e2da] bg-white px-2 py-1 text-xs"
                  >
                    <option value="">跟随最新轮次</option>
                    {turnTraces.map((trace, index) => (
                      <option key={trace.id} value={trace.id}>第 {index + 1} 轮</option>
                    ))}
                  </select>
                )}
              </div>

              {traceError && (
                <div className="mb-3 flex items-center gap-2 text-xs text-[#9a3412]" role="alert">
                  <span>无法加载历史追踪。</span>
                  <button type="button" className="underline" onClick={() => setTraceRetry((count) => count + 1)}>重试加载追踪</button>
                </div>
              )}
              {traceLoading && <p role="status" className="mb-3 text-xs text-[#5c5952]">正在加载历史追踪…</p>}
              {!activeTrace ? (
                !traceLoading && !traceError && (
                  <p className="rounded-md bg-[#f9f8f5] p-4 text-xs leading-relaxed text-[#5c5952]">
                    在私信中发送一条消息后，这里将展示该轮的系统提示词、游玩状态快照与世界书命中情况。
                  </p>
                )
              ) : (
                <div className="space-y-5">
                  {/* Execution Meta Strip */}
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-b border-[#e5e2da] pb-3 text-[11px] text-[#5c5952]">
                    <span className="font-mono">{activeTrace.modelUsed}</span>
                    <span
                      className={
                        activeTrace.providerMode === "live_llm"
                          ? "text-[#15803d]"
                          : "text-[#a16207]"
                      }
                    >
                      {activeTrace.providerMode === "live_llm"
                        ? "● 在线模型"
                        : "● 本地模拟"}
                    </span>
                    <span className="font-mono text-[#8c887e]">{activeTrace.latencyMs}ms</span>
                  </div>

                  {/* Lorebook Evaluations */}
                  <div>
                    <div className="mb-2 text-xs font-medium text-[#171614]">
                      世界书触发状态（已注入 {activeTrace.injectedLorebookIds.length} /{" "}
                      {activeTrace.lorebookEvaluations.length}）
                    </div>
                    <div className="divide-y divide-[#e5e2da] rounded-md border border-[#e5e2da]">
                      {activeTrace.lorebookEvaluations.map((ev) => {
                        const injected = activeTrace.injectedLorebookIds.includes(ev.entryId);
                        return (
                          <div
                            key={ev.entryId}
                            className={cn(
                              "p-3 text-xs",
                              injected ? "bg-[#f0fdf4]/60" : "bg-white"
                            )}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-medium text-[#171614]">
                                {ev.title}
                              </span>
                              <span
                                className={cn(
                                  "text-[11px] font-medium",
                                  injected ? "text-[#15803d]" : "text-[#8c887e]"
                                )}
                              >
                                {injected ? "已注入上下文" : ev.matched ? "命中，超出预算" : "未命中"}
                              </span>
                            </div>
                            <p className="mt-1 text-[11px] leading-relaxed text-[#5c5952]">
                              {ev.reason}
                            </p>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {Object.keys(activeTrace.stateSnapshot).length > 0 && (
                    <div>
                      <h3 className="mb-2 text-xs font-medium text-[#171614]">当轮状态快照</h3>
                      <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-xs">
                        {Object.entries(activeTrace.stateSnapshot).map(([key, value]) => (
                          <div key={key} className="min-w-0">
                            <dt className="break-all text-[#5c5952]">{workDoc?.stateSchema.find((item) => item.key === key)?.label ?? key}</dt>
                            <dd className="break-words font-mono">{String(value)}</dd>
                          </div>
                        ))}
                      </dl>
                    </div>
                  )}

                  {/* Exact Assembled Prompt */}
                  <div>
                    <button
                      type="button"
                      aria-expanded={showRawPrompt}
                      aria-controls="turn-context-details"
                      onClick={() => setShowRawPrompt((v) => !v)}
                      className="text-xs font-medium text-[#c2410c] transition-colors duration-150 hover:text-[#9a3412]"
                    >
                      {showRawPrompt
                        ? "收起当轮完整上下文"
                        : "查看本轮完整上下文"}
                    </button>

                    {showRawPrompt && (
                      <div id="turn-context-details" className="mt-3 space-y-3">
                        {!traceIsLive && (
                          <p className="text-xs text-[#5c5952]">本轮使用模拟回复，以下是为模型准备的内容。</p>
                        )}
                        <div>
                          <h3 className="mb-1 text-xs font-medium text-[#5c5952]">系统提示词</h3>
                          <p className="max-h-64 overflow-auto whitespace-pre-wrap break-words rounded-md border border-[#e5e2da] bg-[#f9f8f5] p-3 text-xs leading-relaxed text-[#171614]">
                            {activeTrace.systemPrompt}
                          </p>
                        </div>
                        <div>
                          <h3 className="mb-1 text-xs font-medium text-[#5c5952]">对话与事件（{activeTrace.messages.length}）</h3>
                          <ol className="max-h-64 divide-y divide-[#e5e2da] overflow-auto rounded-md border border-[#e5e2da] bg-[#f9f8f5]">
                            {activeTrace.messages.map((message, index) => {
                              const event = message.content.startsWith("[场景事件通知]");
                              const speaker = event ? "场景事件" : message.role === "assistant" ? workDoc?.character.name || "角色" : "玩家";
                              return (
                                <li key={index} className="space-y-0.5 p-3 text-xs">
                                  <p className="font-medium text-[#5c5952]">{speaker}</p>
                                  <p className="whitespace-pre-wrap break-words leading-relaxed text-[#171614]">{message.content}</p>
                                </li>
                              );
                            })}
                          </ol>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          </m.section>
        )}
      </main>
    </div>
  );
}
