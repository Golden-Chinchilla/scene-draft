"use client";

import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  Check,
  Heart,
  Loader2,
  MessageCircle,
  Send,
  Sofa,
  Sparkles,
  Utensils,
} from "lucide-react";
import { evaluateStateCondition } from "@/lib/engine/lorebook";
import { type SessionMessageRecord } from "@/lib/engine/runtime";
import {
  type DmChatPage,
  type InteractiveScenePage,
  type StateValue,
  type WorkDocument,
} from "@/lib/schema/work";
import { cn } from "@/lib/utils";

function renderIcon(name?: string, className = "h-3.5 w-3.5") {
  switch (name) {
    case "sofa":
      return <Sofa className={className} />;
    case "utensils":
      return <Utensils className={className} />;
    case "message-circle":
      return <MessageCircle className={className} />;
    default:
      return <Sparkles className={className} />;
  }
}

export function MobileWorkPlayer({
  work,
  currentPageId,
  gameplayState,
  messages,
  onExecuteAction,
  onSendMessage,
  sending = false,
  actionBusy = false,
  toastMessage,
  previewOnly = false,
  highlightElementId,
  fullScreenOnMobile = false,
}: {
  work: WorkDocument;
  currentPageId: string;
  gameplayState: Record<string, StateValue>;
  messages: SessionMessageRecord[];
  onExecuteAction: (actionId: string) => void;
  onSendMessage?: (content: string) => void;
  sending?: boolean;
  actionBusy?: boolean;
  toastMessage?: string | null;
  previewOnly?: boolean;
  highlightElementId?: string | null;
  fullScreenOnMobile?: boolean;
}) {
  const [input, setInput] = useState("");
  const scrollRef = useRef<HTMLDivElement>(null);

  const page =
    work.pages.find((p) => p.id === currentPageId) ?? work.pages[0];

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages.length, currentPageId]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || sending || !onSendMessage) return;
    onSendMessage(input.trim());
    setInput("");
  };

  return (
    <div
      className={cn(
        "relative mx-auto flex flex-col overflow-hidden bg-zinc-950",
        fullScreenOnMobile
          ? "h-[calc(100dvh-52px)] w-full rounded-none border-0 lg:h-[740px] lg:w-[375px] lg:rounded-[34px] lg:border-[6px] lg:border-zinc-800 lg:shadow-[0_24px_80px_rgba(0,0,0,0.65)]"
          : "h-[700px] w-full max-w-[375px] rounded-[34px] border-[6px] border-zinc-800 shadow-[0_24px_80px_rgba(0,0,0,0.65)]"
      )}
    >
      {/* Mobile Status Bar (desktop frame only when fullScreenOnMobile) */}
      <div
        className={cn(
          "z-20 h-8 shrink-0 items-center justify-between bg-zinc-950/90 px-6 text-[11px] font-medium text-zinc-400 backdrop-blur",
          fullScreenOnMobile ? "hidden lg:flex" : "flex"
        )}
      >
        <span>23:44</span>
        <div className="h-3.5 w-20 rounded-full bg-zinc-900" />
        <div className="flex items-center gap-1.5 text-[10px]">
          <span>5G</span>
          <span className="rounded bg-emerald-500/20 px-1 text-emerald-300">94%</span>
        </div>
      </div>

      {/* Toast Notification */}
      {toastMessage && (
        <div className="pointer-events-none absolute inset-x-4 top-11 z-40 flex justify-center">
          <div className="rounded-full border border-violet-400/40 bg-zinc-900/95 px-3.5 py-1.5 text-xs font-medium text-violet-100 shadow-lg backdrop-blur">
            {toastMessage}
          </div>
        </div>
      )}

      {page.layout === "dm_chat" ? (
        <DmChatRenderer
          work={work}
          page={page}
          gameplayState={gameplayState}
          messages={messages}
          scrollRef={scrollRef}
          input={input}
          setInput={setInput}
          handleSubmit={handleSubmit}
          sending={sending}
          actionBusy={actionBusy}
          onExecuteAction={onExecuteAction}
          previewOnly={previewOnly}
        />
      ) : (
        <InteractiveSceneRenderer
          work={work}
          page={page}
          gameplayState={gameplayState}
          actionBusy={actionBusy}
          onExecuteAction={onExecuteAction}
          highlightElementId={highlightElementId}
        />
      )}
    </div>
  );
}

function DmChatRenderer({
  work,
  page,
  gameplayState,
  messages,
  scrollRef,
  input,
  setInput,
  handleSubmit,
  sending,
  actionBusy,
  onExecuteAction,
  previewOnly,
}: {
  work: WorkDocument;
  page: DmChatPage;
  gameplayState: Record<string, StateValue>;
  messages: SessionMessageRecord[];
  scrollRef: React.RefObject<HTMLDivElement | null>;
  input: string;
  setInput: (v: string) => void;
  handleSubmit: (e: React.FormEvent) => void;
  sending: boolean;
  actionBusy: boolean;
  onExecuteAction: (actionId: string) => void;
  previewOnly: boolean;
}) {
  const affection = gameplayState.affection;
  const visibleQuickActions = page.quickActions.filter((qa) =>
    evaluateStateCondition(qa.visibleWhen, gameplayState)
  );

  return (
    <div className="flex min-h-0 flex-1 flex-col bg-[#0e1017]">
      {/* IM Header */}
      <div className="flex shrink-0 items-center justify-between border-b border-zinc-800/80 bg-zinc-950/90 px-4 py-3 backdrop-blur">
        <div className="flex items-center gap-2.5">
          <div className="relative">
            <img
              src={work.character.avatar}
              alt={work.character.name}
              className="h-10 w-10 rounded-full border border-violet-500/40 object-cover"
            />
            <span className="absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-zinc-950 bg-emerald-400" />
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <span className="text-sm font-semibold text-zinc-100">
                {work.character.name}
              </span>
              <span className="rounded-full bg-violet-500/15 px-1.5 py-0.5 text-[10px] text-violet-300">
                {work.character.statusBadge}
              </span>
            </div>
            <p className="text-[11px] text-zinc-400">{page.headerSubtitle}</p>
          </div>
        </div>

        {typeof affection === "number" && (
          <div className="flex items-center gap-1 rounded-full border border-pink-500/25 bg-pink-500/10 px-2.5 py-1 text-[11px] font-medium text-pink-300">
            <Heart className="h-3 w-3 fill-pink-400 text-pink-400" />
            <span>{affection}</span>
          </div>
        )}
      </div>

      {/* Quick Action Bar (e.g., 进入客厅) */}
      {visibleQuickActions.length > 0 && (
        <div className="flex shrink-0 flex-wrap items-center gap-2 border-b border-zinc-800/60 bg-zinc-900/50 px-3.5 py-2">
          {visibleQuickActions.map((qa) => (
            <button
              key={qa.id}
              type="button"
              disabled={actionBusy}
              onClick={() => onExecuteAction(qa.actionId)}
              className="inline-flex items-center gap-1.5 rounded-full border border-violet-500/40 bg-violet-500/15 px-3 py-1.5 text-xs font-medium text-violet-100 transition hover:bg-violet-500/25 active:scale-95 disabled:opacity-50"
            >
              {renderIcon(qa.icon, "h-3.5 w-3.5 text-violet-300")}
              <span>{qa.label}</span>
            </button>
          ))}
        </div>
      )}

      {/* Messages */}
      <div
        ref={scrollRef}
        className="flex-1 space-y-3 overflow-y-auto px-3.5 py-4"
      >
        {messages.map((msg) => {
          if (msg.sender === "system") {
            return (
              <div key={msg.id} className="flex justify-center">
                <div className="max-w-[90%] rounded-xl border border-amber-500/20 bg-amber-500/10 px-3 py-1.5 text-center text-[11px] leading-relaxed text-amber-200/90">
                  {msg.content}
                </div>
              </div>
            );
          }

          if (msg.sender === "character") {
            return (
              <div key={msg.id} className="flex items-start gap-2">
                <img
                  src={work.character.avatar}
                  alt={work.character.name}
                  className="mt-0.5 h-7 w-7 shrink-0 rounded-full object-cover"
                />
                <div className="max-w-[78%]">
                  <div className="rounded-2xl rounded-tl-sm border border-zinc-800 bg-zinc-900 px-3.5 py-2.5 text-[13px] leading-relaxed text-zinc-100 shadow-sm">
                    {msg.content}
                  </div>
                  <div className="mt-1 pl-1 text-[10px] text-zinc-500">
                    {msg.timestampLabel}
                  </div>
                </div>
              </div>
            );
          }

          return (
            <div key={msg.id} className="flex flex-col items-end">
              <div className="max-w-[78%] rounded-2xl rounded-tr-sm bg-violet-600 px-3.5 py-2.5 text-[13px] leading-relaxed text-white shadow-sm">
                {msg.content}
              </div>
              <div className="mt-1 pr-1 text-[10px] text-zinc-500">
                {msg.timestampLabel}
              </div>
            </div>
          );
        })}

        {sending && (
          <div className="flex items-center gap-2 text-xs text-zinc-400">
            <img
              src={work.character.avatar}
              alt={work.character.name}
              className="h-7 w-7 rounded-full object-cover"
            />
            <div className="flex items-center gap-1.5 rounded-2xl border border-zinc-800 bg-zinc-900 px-3 py-2">
              <Loader2 className="h-3.5 w-3.5 animate-spin text-violet-400" />
              <span>对方正在输入...</span>
            </div>
          </div>
        )}
      </div>

      {/* Input Bar */}
      <form
        onSubmit={handleSubmit}
        className="flex shrink-0 items-center gap-2 border-t border-zinc-800/80 bg-zinc-950 px-3 py-2.5"
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          disabled={previewOnly || sending}
          placeholder={
            previewOnly ? "预览模式（点击右上角「去试玩」真实对话）" : "给林小满发私信..."
          }
          className="flex-1 rounded-full border border-zinc-800 bg-zinc-900 px-3.5 py-2 text-xs text-zinc-100 placeholder:text-zinc-500 outline-none focus:border-violet-500 disabled:opacity-60"
        />
        <button
          type="submit"
          disabled={previewOnly || sending || !input.trim()}
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-violet-600 text-white transition hover:bg-violet-500 disabled:opacity-40"
        >
          <Send className="h-3.5 w-3.5" />
        </button>
      </form>
    </div>
  );
}

function InteractiveSceneRenderer({
  work,
  page,
  gameplayState,
  actionBusy,
  onExecuteAction,
  highlightElementId,
}: {
  work: WorkDocument;
  page: InteractiveScenePage;
  gameplayState: Record<string, StateValue>;
  actionBusy: boolean;
  onExecuteAction: (actionId: string) => void;
  highlightElementId?: string | null;
}) {
  const hotspots = page.elements.filter(
    (el): el is Extract<(typeof page.elements)[number], { kind: "hotspot" }> =>
      el.kind === "hotspot" && evaluateStateCondition(el.visibleWhen, gameplayState)
  );
  const buttons = page.elements.filter(
    (el): el is Extract<(typeof page.elements)[number], { kind: "button" }> =>
      el.kind === "button" && evaluateStateCondition(el.visibleWhen, gameplayState)
  );
  const badges = page.elements.filter(
    (el): el is Extract<(typeof page.elements)[number], { kind: "status_badge" }> =>
      el.kind === "status_badge"
  );

  return (
    <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden bg-zinc-950">
      {/* Full-bleed 2D Scene Background */}
      <img
        src={page.backgroundImage}
        alt={page.title}
        className="absolute inset-0 h-full w-full object-cover"
      />
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/65 via-transparent to-black/85" />

      {/* Top Overlay Header + Status Badges */}
      <div className="relative z-10 flex items-start justify-between px-4 pt-3">
        <div>
          <span className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-black/50 px-2.5 py-0.5 text-[10px] font-medium text-amber-200 backdrop-blur">
            {page.ambientTag}
          </span>
          <h3 className="mt-1 text-base font-bold text-white drop-shadow">
            {page.title}
          </h3>
        </div>

        <div className="flex flex-col items-end gap-1.5">
          {badges.map((b) => {
            const val = gameplayState[b.stateKey];
            const isTrue = Boolean(val);
            return (
              <div
                key={b.id}
                className={cn(
                  "rounded-full border px-2.5 py-1 text-[11px] font-medium backdrop-blur",
                  isTrue
                    ? "border-emerald-400/40 bg-emerald-500/25 text-emerald-100"
                    : "border-white/15 bg-black/50 text-zinc-200"
                )}
              >
                {b.label}: {isTrue ? b.trueText : b.falseText}
              </div>
            );
          })}
        </div>
      </div>

      {/* Spatial Interactive Hotspots Layer (1:1 image coordinate space) */}
      <div className="pointer-events-none absolute inset-0 z-10">
        {hotspots.map((hs) => {
          const action = work.actions[hs.actionId];
          const isCompleted = Boolean(
            action?.onceStateKey && gameplayState[action.onceStateKey] === true
          );
          const isHighlighted = highlightElementId === hs.id;

          return (
            <button
              key={hs.id}
              type="button"
              disabled={actionBusy}
              onClick={() => onExecuteAction(hs.actionId)}
              style={{
                left: `${hs.rect.x}%`,
                top: `${hs.rect.y}%`,
                width: `${hs.rect.width}%`,
                height: `${hs.rect.height}%`,
              }}
              className={cn(
                "pointer-events-auto group absolute flex flex-col items-center justify-center rounded-2xl border-2 transition-all active:scale-95",
                isCompleted
                  ? "border-emerald-400/70 bg-emerald-500/20 text-emerald-50 backdrop-blur-[2px]"
                  : "border-amber-300/80 bg-amber-400/20 text-amber-50 hover:bg-amber-400/30 backdrop-blur-[2px]",
                isHighlighted && "ring-4 ring-violet-400"
              )}
            >
              {!isCompleted && hs.pulse && (
                <span className="pointer-events-none absolute -inset-1 animate-pulse rounded-2xl border border-amber-300/50" />
              )}
              <span className="inline-flex items-center gap-1 rounded-full bg-black/75 px-2.5 py-1 text-xs font-semibold shadow-lg">
                {isCompleted ? (
                  <Check className="h-3.5 w-3.5 text-emerald-400" />
                ) : (
                  <Utensils className="h-3.5 w-3.5 text-amber-300" />
                )}
                <span>{isCompleted ? `${hs.label}（已放置）` : hs.label}</span>
              </span>
              {hs.hint && !isCompleted && (
                <span className="mt-1 rounded bg-black/60 px-1.5 py-0.5 text-[10px] text-amber-100/90">
                  {hs.hint}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Spacer between top overlay and bottom caption */}
      <div className="flex-1" />

      {/* Bottom Caption + Action Bar */}
      <div className="relative z-20 space-y-2.5 px-4 pb-4">
        {page.subtitle && (
          <p className="rounded-xl border border-white/10 bg-black/55 px-3 py-2 text-xs leading-relaxed text-zinc-200 backdrop-blur">
            {page.subtitle}
          </p>
        )}

        <div className="flex flex-col gap-2">
          {buttons.map((btn) => {
            const action = work.actions[btn.actionId];
            const isCompleted = Boolean(
              action?.onceStateKey && gameplayState[action.onceStateKey] === true
            );
            const isHighlighted = highlightElementId === btn.id;

            return (
              <button
                key={btn.id}
                type="button"
                disabled={actionBusy}
                onClick={() => onExecuteAction(btn.actionId)}
                className={cn(
                  "flex w-full items-center justify-between rounded-xl px-3.5 py-2.5 text-left text-xs font-medium transition active:scale-[0.98] disabled:opacity-50",
                  btn.style === "primary"
                    ? isCompleted
                      ? "border border-emerald-400/40 bg-emerald-600/80 text-white"
                      : "bg-violet-600 text-white shadow-lg hover:bg-violet-500"
                    : "border border-white/15 bg-zinc-900/85 text-zinc-100 backdrop-blur hover:bg-zinc-800/90",
                  isHighlighted && "ring-2 ring-violet-400"
                )}
              >
                <div className="flex items-center gap-2">
                  {btn.icon === "message-circle" ? (
                    <ArrowLeft className="h-3.5 w-3.5" />
                  ) : (
                    renderIcon(btn.icon)
                  )}
                  <div>
                    <div>{isCompleted ? `${btn.label}（已完成）` : btn.label}</div>
                    {btn.description && (
                      <div className="text-[10px] font-normal text-white/70">
                        {btn.description}
                      </div>
                    )}
                  </div>
                </div>
                {isCompleted && <Check className="h-4 w-4 text-emerald-200" />}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
