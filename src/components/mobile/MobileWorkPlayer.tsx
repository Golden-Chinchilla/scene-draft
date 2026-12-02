"use client";

import Image from "next/image";
import { EnterMotion, PressButton } from "@/components/InteractionMotion";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  Check,
  Info,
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
  animatedMessageId,
  onExecuteAction,
  onSendMessage,
  sending = false,
  actionBusy = false,
  toastMessage,
  previewOnly = false,
  previewPlayHref,
  highlightElementId,
  fullScreenOnMobile = false,
}: {
  work: WorkDocument;
  currentPageId: string;
  gameplayState: Record<string, StateValue>;
  messages: SessionMessageRecord[];
  animatedMessageId?: string;
  onExecuteAction: (actionId: string) => void;
  onSendMessage?: (content: string) => Promise<boolean>;
  sending?: boolean;
  actionBusy?: boolean;
  toastMessage?: string | null;
  previewOnly?: boolean;
  previewPlayHref?: string;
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
  }, [messages.length, currentPageId, sending]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || sending || actionBusy || !onSendMessage) return;
    const content = input.trim();
    setInput("");
    if (!(await onSendMessage(content))) setInput((current) => current || content);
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
          key={page.id}
          work={work}
          page={page}
          gameplayState={gameplayState}
          messages={messages}
          animatedMessageId={animatedMessageId}
          scrollRef={scrollRef}
          input={input}
          setInput={setInput}
          handleSubmit={handleSubmit}
          sending={sending}
          actionBusy={actionBusy}
          onExecuteAction={onExecuteAction}
          previewOnly={previewOnly}
          previewPlayHref={previewPlayHref}
        />
      ) : (
        <InteractiveSceneRenderer
          key={page.id}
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

function CharacterAvatar({ avatar, name, className }: { avatar: string; name: string; className: string }) {
  return avatar ? (
    <img src={avatar} alt={name} className={cn("rounded-full object-cover", className)} />
  ) : (
    <span aria-hidden="true" className={cn("grid place-items-center rounded-full bg-[#323039] text-xs font-medium text-[#f3f2ee]", className)}>
      {Array.from(name)[0]}
    </span>
  );
}

function DmChatRenderer({
  work,
  page,
  gameplayState,
  messages,
  animatedMessageId,
  scrollRef,
  input,
  setInput,
  handleSubmit,
  sending,
  actionBusy,
  onExecuteAction,
  previewOnly,
  previewPlayHref,
}: {
  work: WorkDocument;
  page: DmChatPage;
  gameplayState: Record<string, StateValue>;
  messages: SessionMessageRecord[];
  animatedMessageId?: string;
  scrollRef: React.RefObject<HTMLDivElement | null>;
  input: string;
  setInput: (v: string) => void;
  handleSubmit: (e: React.FormEvent) => void;
  sending: boolean;
  actionBusy: boolean;
  onExecuteAction: (actionId: string) => void;
  previewOnly: boolean;
  previewPlayHref?: string;
}) {
  const affection = gameplayState.affection;
  const visibleQuickActions = page.quickActions.filter((qa) =>
    evaluateStateCondition(qa.visibleWhen, gameplayState)
  );

  return (
    <EnterMotion distance={3} className="flex min-h-0 flex-1 flex-col bg-[#121316]">
      {/* IM Header */}
      <div className="flex shrink-0 items-center justify-between border-b border-[#24262c] bg-[#16181c] px-4 py-3">
        <div className="flex items-center gap-2.5">
          <div className="relative">
            <CharacterAvatar avatar={work.character.avatar} name={work.character.name} className="h-9 w-9 border border-[#2d3038]" />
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
              <EnterMotion key={msg.id} animateOnMount={msg.id === animatedMessageId} className="flex items-start gap-2.5">
                <CharacterAvatar avatar={work.character.avatar} name={work.character.name} className="mt-0.5 h-7 w-7 shrink-0" />
                <div className="max-w-[78%]">
                  <div className="rounded-xl rounded-tl-sm border border-[#2a2d34] bg-[#1e2025] px-3.5 py-2.5 text-[13px] leading-relaxed text-[#f3f2ee]">
                    {msg.content}
                  </div>
                  {msg.timestampLabel && (
                    <div className="mt-1 pl-1 font-mono text-[10px] text-[#7a7872]">{msg.timestampLabel}</div>
                  )}
                </div>
              </EnterMotion>
            );
          }

          return (
            <EnterMotion key={msg.id} animateOnMount={msg.id === animatedMessageId} className="flex flex-col items-end">
              <div className="max-w-[78%] rounded-xl rounded-tr-sm bg-[#c2410c] px-3.5 py-2.5 text-[13px] leading-relaxed text-white">
                {msg.content}
              </div>
              <div className="mt-1 pr-1 font-mono text-[10px] text-[#7a7872]">
                {msg.timestampLabel}
              </div>
            </EnterMotion>
          );
        })}

        {sending && (
          <div className="flex items-center gap-2.5 text-xs text-[#8c8a84]">
            <CharacterAvatar avatar={work.character.avatar} name={work.character.name} className="h-7 w-7" />
            <div role="status" className="flex items-center gap-2 rounded-xl border border-[#2a2d34] bg-[#1e2025] px-3 py-2">
              <span>正在输入</span>
              <span aria-hidden="true" className="flex gap-1">
                {[0, 1, 2].map((dot) => (
                  <span key={dot} className="h-1 w-1 rounded-full bg-[#b4b0a8] motion-safe:animate-bounce" style={{ animationDelay: `${dot * 125}ms` }} />
                ))}
              </span>
            </div>
          </div>
        )}
      </div>

      {previewOnly ? (
        <div className="flex shrink-0 items-center justify-between gap-2 border-t border-[#24262c] bg-[#16181c] px-3 py-3">
          <p className="text-xs leading-relaxed text-[#b4b0a8]">
            {previewPlayHref ? "试玩已发布版本即可发消息" : "发布版本后即可试玩和发消息"}
          </p>
          {previewPlayHref && (
            <Link
              href={previewPlayHref}
              className="inline-flex min-h-9 shrink-0 items-center rounded-md bg-[#c2410c] px-3 text-xs font-medium text-white transition-colors hover:bg-[#9a3412] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
              去试玩
            </Link>
          )}
        </div>
      ) : (
        <form
          onSubmit={handleSubmit}
          className="flex shrink-0 items-center gap-2 border-t border-[#24262c] bg-[#16181c] px-3 py-2.5"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            disabled={sending}
            aria-label="私信内容"
            placeholder="发送私信..."
            className="min-w-0 flex-1 rounded-md border border-[#2a2d34] bg-[#121316] px-3 py-2 text-xs text-[#f3f2ee] placeholder:text-[#7a7872] outline-none transition-colors duration-150 focus:border-[#525663] disabled:opacity-60"
          />
          <PressButton
            type="submit"
            disabled={sending || actionBusy || !input.trim()}
            aria-label="发送私信"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-[#c2410c] text-white transition-colors duration-150 hover:bg-[#9a3412] disabled:opacity-40"
          >
            <Send className="h-3.5 w-3.5" />
          </PressButton>
        </form>
      )}
    </EnterMotion>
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
  const hasSnackArtwork = page.backgroundImage === "/assets/scene-living-room.jpg";
  const showMidnightSnack = hasSnackArtwork && gameplayState.snack_delivered === true;

  return (
    <EnterMotion distance={3} className="relative flex min-h-0 flex-1 flex-col overflow-hidden bg-[#121316]">
      {/* 2D Scene Background */}
      <img
        src={page.backgroundImage}
        alt={page.title}
        className="absolute inset-0 h-full w-full object-cover"
      />
      {hasSnackArtwork && (
        <div aria-hidden={!showMidnightSnack} className="pointer-events-none absolute inset-0 [container-type:size]">
          {/* Match the living room artwork's 768 × 1376 crop. */}
          <div className="absolute left-1/2 top-1/2 aspect-[24/43] w-[max(100cqw,calc(100cqh*24/43))] -translate-x-1/2 -translate-y-1/2">
            <Image
              src="/assets/scene-midnight-snack.webp"
              alt="茶几上的小龙虾拌面和冰可乐"
              width={512}
              height={297}
              loading="eager"
              className={cn(
                "absolute bottom-[20%] left-[54%] h-auto w-[37%] origin-bottom -translate-x-1/2 motion-safe:transition-[opacity,translate,scale] motion-safe:duration-350 motion-safe:ease-out",
                showMidnightSnack
                  ? "opacity-100"
                  : "opacity-0 motion-safe:-translate-y-1.5 motion-safe:scale-[.97]"
              )}
            />
          </div>
        </div>
      )}
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/55 via-transparent to-black/75" />

      {/* Top Overlay Header + Status Badges */}
      <div className="pointer-events-none relative z-30 flex items-start justify-between gap-2 px-4 pt-3">
        <div className="min-w-0">
          <span className="font-mono text-[11px] text-white/80">
            {page.ambientTag}
          </span>
          <div className="mt-0.5 flex items-center gap-1.5">
            <h3 className="text-sm font-semibold text-white">{page.title}</h3>
            {page.subtitle && (
              <details key={page.id} className="pointer-events-auto shrink-0">
                <summary
                  aria-label="场景描述"
                  title="场景描述"
                  className="flex h-7 w-7 cursor-pointer list-none items-center justify-center rounded-full text-white/80 hover:bg-white/15 hover:text-white focus-visible:outline-2 focus-visible:outline-white [&::-webkit-details-marker]:hidden"
                >
                  <Info aria-hidden="true" className="h-4 w-4" />
                </summary>
                <p className="absolute inset-x-4 top-full mt-2 max-h-32 overflow-auto rounded-md border border-white/15 bg-black/85 px-3 py-2.5 text-xs leading-relaxed text-white/95">
                  {page.subtitle}
                </p>
              </details>
            )}
          </div>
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
          const hasPlacedArtwork = showMidnightSnack && hs.actionId === "action_put_midnight_snack";
          const isHighlighted = highlightElementId === hs.id;

          return (
            <button
              key={hs.id}
              type="button"
              disabled={actionBusy}
              aria-label={hasPlacedArtwork ? `${hs.label}（已放置）` : undefined}
              onClick={() => onExecuteAction(hs.actionId)}
              style={{
                left: `${hs.rect.x}%`,
                top: `${hs.rect.y}%`,
                width: `${hs.rect.width}%`,
                height: `${hs.rect.height}%`,
              }}
              className={cn(
                "pointer-events-auto absolute flex flex-col items-center justify-center rounded-lg border transition-colors duration-150",
                hasPlacedArtwork
                  ? "border-transparent bg-transparent focus-visible:outline-2 focus-visible:outline-white"
                  : isCompleted
                    ? "border-[#22c55e]/70 bg-black/45 text-white"
                    : "border-white/75 bg-black/35 text-white hover:bg-black/50",
                isHighlighted && "ring-2 ring-[#c2410c]"
              )}
            >
              {!hasPlacedArtwork && (
                <span className="inline-flex items-center gap-1.5 rounded-md bg-black/80 px-2.5 py-1 text-xs font-medium text-white">
                  {isCompleted ? (
                    <Check className="h-3.5 w-3.5 text-[#22c55e]" />
                  ) : (
                    <Utensils className="h-3.5 w-3.5 text-white/90" />
                  )}
                  <span>{isCompleted ? `${hs.label}（已放置）` : hs.label}</span>
                </span>
              )}
              {hs.hint && !isCompleted && !hasPlacedArtwork && (
                <span className="mt-1 rounded bg-black/65 px-1.5 py-0.5 text-[10px] text-white/85">
                  {hs.hint}
                </span>
              )}
            </button>
          );
        })}
      </div>

      <div className="flex-1" />

      {/* Bottom Action Bar */}
      <div className="pointer-events-none relative z-20 px-4 pb-4">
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
                  "pointer-events-auto flex w-full items-center justify-between rounded-md px-3.5 py-2.5 text-left text-xs font-medium transition-colors duration-150 disabled:opacity-50",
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
    </EnterMotion>
  );
}
