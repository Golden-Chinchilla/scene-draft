"use client";

import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  Check,
  Loader2,
  MessageCircle,
  Send,
  Sofa,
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

function renderActionIcon(name?: string, className = "h-3.5 w-3.5") {
  switch (name) {
    case "sofa":
      return <Sofa className={className} />;
    case "utensils":
      return <Utensils className={className} />;
    case "message-circle":
      return <MessageCircle className={className} />;
    default:
      return null;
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
  onSendMessage?: (content: string) => Promise<boolean>;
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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || sending || !onSendMessage) return;
    if (await onSendMessage(input.trim())) setInput("");
  };

  return (
    <div
      className={cn(
        "relative mx-auto flex flex-col overflow-hidden bg-[#121316] text-[#f3f2ee]",
        fullScreenOnMobile
          ? "h-[calc(100dvh-52px)] w-full rounded-none border-0 lg:h-[720px] lg:w-[375px] lg:rounded-[28px] lg:border lg:border-[#26282e] lg:shadow-md"
          : "h-[680px] w-full max-w-[375px] rounded-[28px] border border-[#26282e] shadow-md"
      )}
    >
      {/* Subtle Desktop Device Status Bar */}
      <div
        className={cn(
          "z-20 h-7 shrink-0 items-center justify-between bg-[#121316] px-5 font-mono text-[11px] text-[#8c8a84]",
          fullScreenOnMobile ? "hidden lg:flex" : "flex"
        )}
      >
        <span>23:44</span>
        <span className="text-[10px]">5G · 94%</span>
      </div>

      {/* Toast Notification */}
      {toastMessage && (
        <div className="pointer-events-none absolute inset-x-4 top-10 z-40 flex justify-center">
          <div className="rounded-md border border-[#3a3d45] bg-[#1b1d22]/95 px-3 py-1.5 text-xs font-medium text-[#f3f2ee] shadow-sm">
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
    <div className="flex min-h-0 flex-1 flex-col bg-[#121316]">
      {/* IM Header */}
      <div className="flex shrink-0 items-center justify-between border-b border-[#24262c] bg-[#16181c] px-4 py-3">
        <div className="flex items-center gap-2.5">
          <div className="relative">
            <img
              src={work.character.avatar}
              alt={work.character.name}
              className="h-9 w-9 rounded-full border border-[#2d3038] object-cover"
            />
            <span className="absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full border-2 border-[#16181c] bg-[#22c55e]" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-[13px] font-semibold text-[#f3f2ee]">
                {work.character.name}
              </span>
              <span className="text-[11px] text-[#8c8a84]">
                {work.character.statusBadge}
              </span>
            </div>
            <p className="text-[11px] text-[#7a7872]">{page.headerSubtitle}</p>
          </div>
        </div>

        {typeof affection === "number" && (
          <div className="font-mono text-[11px] text-[#b4b0a8]">
            好感 <span className="font-semibold text-[#f3f2ee]">{affection}</span>
          </div>
        )}
      </div>

      {/* Quick Action Bar */}
      {visibleQuickActions.length > 0 && (
        <div className="flex shrink-0 flex-wrap items-center gap-2 border-b border-[#24262c] bg-[#14161a] px-4 py-2">
          {visibleQuickActions.map((qa) => (
            <button
              key={qa.id}
              type="button"
              disabled={actionBusy}
              onClick={() => onExecuteAction(qa.actionId)}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#32353e] bg-[#1e2026] px-2.5 py-1.5 text-xs font-medium text-[#f3f2ee] transition-colors duration-150 hover:border-[#4b4f5c] hover:bg-[#262932] disabled:opacity-50"
            >
              {renderActionIcon(qa.icon, "h-3.5 w-3.5 text-[#b4b0a8]")}
              <span>{qa.label}</span>
            </button>
          ))}
        </div>
      )}

      {/* Messages */}
      <div
        ref={scrollRef}
        className="flex-1 space-y-3.5 overflow-y-auto px-4 py-4"
      >
        {messages.map((msg) => {
          if (msg.sender === "system") {
            return (
              <div key={msg.id} className="flex justify-center">
                <div className="max-w-[92%] rounded-md border border-[#353128] bg-[#1c1b18] px-3 py-1.5 text-center text-[11px] leading-relaxed text-[#d6c7a9]">
                  {msg.content}
                </div>
              </div>
            );
          }

          if (msg.sender === "character") {
            return (
              <div key={msg.id} className="flex items-start gap-2.5">
                <img
                  src={work.character.avatar}
                  alt={work.character.name}
                  className="mt-0.5 h-7 w-7 shrink-0 rounded-full object-cover"
                />
                <div className="max-w-[78%]">
                  <div className="rounded-xl rounded-tl-sm border border-[#2a2d34] bg-[#1e2025] px-3.5 py-2.5 text-[13px] leading-relaxed text-[#f3f2ee]">
                    {msg.content}
                  </div>
                  <div className="mt-1 pl-1 font-mono text-[10px] text-[#7a7872]">
                    {msg.timestampLabel}
                  </div>
                </div>
              </div>
            );
          }

          return (
            <div key={msg.id} className="flex flex-col items-end">
              <div className="max-w-[78%] rounded-xl rounded-tr-sm bg-[#c2410c] px-3.5 py-2.5 text-[13px] leading-relaxed text-white">
                {msg.content}
              </div>
              <div className="mt-1 pr-1 font-mono text-[10px] text-[#7a7872]">
                {msg.timestampLabel}
              </div>
            </div>
          );
        })}

        {sending && (
          <div className="flex items-center gap-2.5 text-xs text-[#8c8a84]">
            <img
              src={work.character.avatar}
              alt={work.character.name}
              className="h-7 w-7 rounded-full object-cover"
            />
            <div className="flex items-center gap-1.5 rounded-xl border border-[#2a2d34] bg-[#1e2025] px-3 py-2">
              <Loader2 className="h-3.5 w-3.5 animate-spin text-[#b4b0a8]" />
              <span>正在输入...</span>
            </div>
          </div>
        )}
      </div>

      {/* Input Bar */}
      <form
        onSubmit={handleSubmit}
        className="flex shrink-0 items-center gap-2 border-t border-[#24262c] bg-[#16181c] px-3 py-2.5"
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          disabled={previewOnly || sending}
          placeholder={
            previewOnly ? "预览模式（点右上角「试玩」发消息）" : "发送私信..."
          }
          className="flex-1 rounded-md border border-[#2a2d34] bg-[#121316] px-3 py-2 text-xs text-[#f3f2ee] placeholder:text-[#7a7872] outline-none transition-colors duration-150 focus:border-[#525663] disabled:opacity-60"
        />
        <button
          type="submit"
          disabled={previewOnly || sending || !input.trim()}
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-[#c2410c] text-white transition-colors duration-150 hover:bg-[#9a3412] disabled:opacity-40"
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
    <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden bg-[#121316]">
      {/* 2D Scene Background */}
      <img
        src={page.backgroundImage}
        alt={page.title}
        className="absolute inset-0 h-full w-full object-cover"
      />
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/55 via-transparent to-black/75" />

      {/* Top Overlay Header + Status Badges */}
      <div className="relative z-10 flex items-start justify-between px-4 pt-3">
        <div>
          <span className="font-mono text-[11px] text-white/80">
            {page.ambientTag}
          </span>
          <h3 className="mt-0.5 text-sm font-semibold text-white">
            {page.title}
          </h3>
        </div>

        <div className="flex flex-col items-end gap-1.5">
          {badges.map((b) => {
            const isTrue = Boolean(gameplayState[b.stateKey]);
            return (
              <div
                key={b.id}
                className="inline-flex items-center gap-1.5 rounded-md border border-white/15 bg-black/60 px-2.5 py-1 text-[11px] font-medium text-white backdrop-blur-sm"
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    isTrue ? "bg-[#22c55e]" : "bg-white/45"
                  }`}
                />
                <span>
                  {b.label} · {isTrue ? b.trueText : b.falseText}
                </span>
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
                "pointer-events-auto absolute flex flex-col items-center justify-center rounded-lg border transition-colors duration-150",
                isCompleted
                  ? "border-[#22c55e]/70 bg-black/45 text-white"
                  : "border-white/75 bg-black/35 text-white hover:bg-black/50",
                isHighlighted && "ring-2 ring-[#c2410c]"
              )}
            >
              <span className="inline-flex items-center gap-1.5 rounded-md bg-black/80 px-2.5 py-1 text-xs font-medium text-white">
                {isCompleted ? (
                  <Check className="h-3.5 w-3.5 text-[#22c55e]" />
                ) : (
                  <Utensils className="h-3.5 w-3.5 text-white/90" />
                )}
                <span>{isCompleted ? `${hs.label}（已放置）` : hs.label}</span>
              </span>
              {hs.hint && !isCompleted && (
                <span className="mt-1 rounded bg-black/65 px-1.5 py-0.5 text-[10px] text-white/85">
                  {hs.hint}
                </span>
              )}
            </button>
          );
        })}
      </div>

      <div className="flex-1" />

      {/* Bottom Caption + Action Bar */}
      <div className="relative z-20 space-y-2 px-4 pb-4">
        {page.subtitle && (
          <p className="rounded-md border border-white/10 bg-black/60 px-3 py-2 text-xs leading-relaxed text-white/90 backdrop-blur-sm">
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
                  "flex w-full items-center justify-between rounded-md px-3.5 py-2.5 text-left text-xs font-medium transition-colors duration-150 disabled:opacity-50",
                  btn.style === "primary"
                    ? isCompleted
                      ? "border border-[#22c55e]/50 bg-[#15803d] text-white"
                      : "bg-[#c2410c] text-white hover:bg-[#9a3412]"
                    : "border border-white/15 bg-black/75 text-white backdrop-blur-sm hover:bg-black/90",
                  isHighlighted && "ring-2 ring-[#c2410c]"
                )}
              >
                <div className="flex items-center gap-2">
                  {btn.icon === "message-circle" ? (
                    <ArrowLeft className="h-3.5 w-3.5" />
                  ) : (
                    renderActionIcon(btn.icon)
                  )}
                  <div>
                    <div>{isCompleted ? `${btn.label}（已完成）` : btn.label}</div>
                    {btn.description && (
                      <div className="text-[11px] font-normal text-white/70">
                        {btn.description}
                      </div>
                    )}
                  </div>
                </div>
                {isCompleted && <Check className="h-4 w-4 text-white" />}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
