"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, RefreshCw } from "lucide-react";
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
  const [sessionError, setSessionError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [actionBusy, setActionBusy] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [showRawPrompt, setShowRawPrompt] = useState(false);
  const [mobileDrawer, setMobileDrawer] = useState<"none" | "versions" | "inspector">("none");

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2600);
  };

  const startSession = useCallback(async (verId: string, signal?: AbortSignal) => {
    setLoading(true);
    setSessionError(null);
    setSessionId(null);
    setWorkDoc(null);
    setVersionLabel("");
    setCurrentPageId("");
    setGameplayState({});
    setMessages([]);
    setTurnTraces([]);
    setSelectedTraceIdx(-1);
    setShowRawPrompt(false);
    try {
      const res = await fetch("/api/runtime/sessions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ versionId: verId }),
        signal,
      });
      const data = await res.json();
      if (signal?.aborted) return;
      if (!res.ok) throw new Error(data.error || "启动会话失败");
      setSessionId(data.session.id);
      setWorkDoc(data.workVersion.document);
      setVersionLabel(data.workVersion.label);
      setCurrentPageId(data.session.currentPageId);
      setGameplayState(data.session.state);
      setMessages(data.messages);
    } catch (error) {
      if (!signal?.aborted) {
        setSessionError(error instanceof Error ? error.message : "启动会话失败");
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
    if (!sessionId || !canSendMessage) return false;
    setSending(true);
    setMobileDrawer("none");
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
        return false;
      }
      setMessages((prev) => [...prev, data.playerMessage, data.assistantMessage]);
      setTurnTraces((prev) => [...prev, data.trace]);
      setSelectedTraceIdx(-1);
      return true;
    } catch {
      showToast("发送消息失败，请重试。");
      return false;
    } finally {
      setSending(false);
    }
  };

  const activeTrace =
    selectedTraceIdx >= 0 && selectedTraceIdx < turnTraces.length
      ? turnTraces[selectedTraceIdx]
      : turnTraces[turnTraces.length - 1] ?? null;

  return (
    <div className="flex min-h-screen flex-col bg-[#f9f8f5] text-[#171614]">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 flex h-[52px] items-center justify-between border-b border-[#e5e2da] bg-white px-3 lg:h-14 lg:px-5">
        <div className="flex min-w-0 items-center gap-3">
          <Link
            href="/"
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
          {/* Mobile Drawer Triggers (< lg) */}
          <button
            type="button"
            onClick={() => setMobileDrawer(mobileDrawer === "versions" ? "none" : "versions")}
            className={cn(
              "rounded-md border px-2.5 py-1.5 text-[11px] font-medium transition-colors duration-150 lg:hidden",
              mobileDrawer === "versions"
                ? "border-[#171614] bg-[#171614] text-white"
                : "border-[#e5e2da] bg-white text-[#171614]"
            )}
          >
            版本
          </button>
          <button
            type="button"
            onClick={() => setMobileDrawer(mobileDrawer === "inspector" ? "none" : "inspector")}
            className={cn(
              "rounded-md border px-2.5 py-1.5 text-[11px] font-medium transition-colors duration-150 lg:hidden",
              mobileDrawer === "inspector"
                ? "border-[#171614] bg-[#171614] text-white"
                : "border-[#e5e2da] bg-white text-[#171614]"
            )}
          >
            上下文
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
            disabled={busy}
            title="重置会话"
            className="inline-flex items-center gap-1.5 rounded-md border border-[#e5e2da] bg-white px-2.5 py-1.5 text-xs font-medium text-[#5c5952] transition-colors duration-150 hover:bg-[#f2f0eb] hover:text-[#171614]"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span className="hidden lg:inline">重置会话</span>
          </button>
          <Link
            href={`/editor/${workId}`}
            className="hidden items-center rounded-md border border-[#e5e2da] bg-white px-3 py-1.5 text-xs font-medium text-[#171614] transition-colors duration-150 hover:bg-[#f2f0eb] lg:inline-flex"
          >
            打开编辑器
          </Link>
        </div>
      </header>

      {/* Main Layout: Full-bleed Mobile Player (< lg), 3-Column Hairline Studio (>= lg) */}
      <main className="grid flex-1 grid-cols-1 lg:grid-cols-[260px_420px_1fr]">
        {/* Left Pane: Versions & Test Inputs */}
        <aside
          className={cn(
            "border-r border-[#e5e2da] bg-white",
            mobileDrawer === "versions"
              ? "fixed inset-x-0 bottom-0 top-[52px] z-40 overflow-y-auto lg:static"
              : "hidden lg:block"
          )}
        >
          <div className="border-b border-[#e5e2da] p-4">
            <h2 className="mb-3 text-[11px] font-semibold uppercase tracking-wider text-[#8c887e]">
              版本快照
            </h2>
            <div className="space-y-1">
              {versions.map((v) => {
                const active = selectedVersionId === v.id;
                return (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => {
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
                      <span className="text-xs font-medium">{v.label}</span>
                      {active && (
                        <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#c2410c]" />
                      )}
                    </div>
                    {v.changeSummary && (
                      <p className="mt-0.5 line-clamp-2 text-[11px] leading-relaxed text-[#8c887e]">
                        {v.changeSummary}
                      </p>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="p-4">
            <h2 className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-[#8c887e]">
              快捷验证输入
            </h2>
            <p className="mb-3 text-[11px] leading-relaxed text-[#8c887e]">
              在私信页点击以下输入，对照右侧验证游玩状态与世界书命中：
            </p>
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
        </aside>

        {/* Center Stage: Mobile Device Viewport */}
        <section className="flex flex-col items-center justify-start border-r border-[#e5e2da] bg-[#f9f8f5] p-0 lg:py-6">
          {loading || !workDoc ? (
            <div className="flex h-[calc(100dvh-52px)] w-full items-center justify-center bg-[#121316] text-xs text-[#8c8a84] lg:h-[720px] lg:w-[375px] lg:rounded-[28px]">
              {sessionError ? <p role="alert">{sessionError}</p> : "正在初始化游玩会话..."}
            </div>
          ) : (
            <MobileWorkPlayer
              key={sessionId}
              work={workDoc}
              currentPageId={currentPageId}
              gameplayState={gameplayState}
              messages={messages}
              onExecuteAction={handleExecuteAction}
              onSendMessage={handleSendMessage}
              sending={sending || actionBusy}
              actionBusy={sending || actionBusy}
              toastMessage={toast}
              fullScreenOnMobile
            />
          )}
        </section>

        {/* Right Pane: Live State & Context Inspector */}
        <section
          className={cn(
            "bg-white",
            mobileDrawer === "inspector"
              ? "fixed inset-x-0 bottom-0 top-[52px] z-40 overflow-y-auto lg:static"
              : "hidden lg:block"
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
                <div className="flex items-center gap-1">
                  {turnTraces.map((t, idx) => {
                    const isSelected =
                      selectedTraceIdx === -1
                        ? idx === turnTraces.length - 1
                        : selectedTraceIdx === idx;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setSelectedTraceIdx(idx)}
                        className={cn(
                          "rounded-md px-2 py-1 font-mono text-[11px] font-medium transition-colors duration-150",
                          isSelected
                            ? "bg-[#171614] text-white"
                            : "bg-[#f2f0eb] text-[#5c5952] hover:text-[#171614]"
                        )}
                      >
                        Turn {idx + 1}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {!activeTrace ? (
              <p className="rounded-md bg-[#f9f8f5] p-4 text-xs leading-relaxed text-[#5c5952]">
                在私信中发送一条消息后，这里将展示该轮实际送入模型的 System Prompt、游玩状态快照与每条世界书的命中评估。
              </p>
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
                    {activeTrace.lorebookEvaluations.map((ev) => (
                      <div
                        key={ev.entryId}
                        className={cn(
                          "p-3 text-xs",
                          ev.matched ? "bg-[#f0fdf4]/60" : "bg-white"
                        )}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-medium text-[#171614]">
                            {ev.title}
                          </span>
                          <span
                            className={cn(
                              "text-[11px] font-medium",
                              ev.matched ? "text-[#15803d]" : "text-[#8c887e]"
                            )}
                          >
                            {ev.matched ? "已注入上下文" : "未命中"}
                          </span>
                        </div>
                        <p className="mt-1 text-[11px] leading-relaxed text-[#5c5952]">
                          {ev.reason}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Exact Assembled Prompt */}
                <div>
                  <button
                    type="button"
                    onClick={() => setShowRawPrompt((v) => !v)}
                    className="text-xs font-medium text-[#c2410c] transition-colors duration-150 hover:text-[#9a3412]"
                  >
                    {showRawPrompt
                      ? "收起当轮完整上下文"
                      : "查看当轮实际送入模型的 System Prompt 与 Messages"}
                  </button>

                  {showRawPrompt && (
                    <div className="mt-3 space-y-3">
                      <div>
                        <div className="mb-1 font-mono text-[11px] text-[#8c887e]">
                          System Prompt
                        </div>
                        <pre className="max-h-64 overflow-auto whitespace-pre-wrap rounded-md border border-[#e5e2da] bg-[#f9f8f5] p-3 font-mono text-[11px] leading-relaxed text-[#171614]">
                          {activeTrace.systemPrompt}
                        </pre>
                      </div>
                      <div>
                        <div className="mb-1 font-mono text-[11px] text-[#8c887e]">
                          Messages ({activeTrace.messages.length})
                        </div>
                        <pre className="max-h-56 overflow-auto whitespace-pre-wrap rounded-md border border-[#e5e2da] bg-[#f9f8f5] p-3 font-mono text-[11px] leading-relaxed text-[#171614]">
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
