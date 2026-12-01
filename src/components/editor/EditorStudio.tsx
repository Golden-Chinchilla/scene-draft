"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  BookOpen,
  Bot,
  CheckCircle2,
  Code2,
  Eye,
  GitBranch,
  History,
  Layers,
  Loader2,
  Play,
  RefreshCw,
  RotateCcw,
  Save,
  ShieldAlert,
  Smartphone,
  Sparkles,
  User,
  Wand2,
  XCircle,
  Zap,
} from "lucide-react";
import { MobileWorkPlayer } from "@/components/mobile/MobileWorkPlayer";
import {
  LlmSettingsButton,
  loadClientLlmOverride,
} from "@/components/shared/LlmSettingsBar";
import { executeWorkAction, type SessionMessageRecord } from "@/lib/engine/runtime";
import {
  type AgentProposalPayload,
  type ValidationResult,
} from "@/lib/schema/patch";
import { type StateValue, type WorkDocument } from "@/lib/schema/work";
import { cn } from "@/lib/utils";

type VersionItem = {
  id: string;
  versionNumber: number;
  label: string;
  changeSummary: string;
  document: WorkDocument;
  createdAt: string;
};

type ProposalItem = {
  id: string;
  workId: string;
  instruction: string;
  baseDraftRevision: number;
  status: "pending" | "applied" | "rejected" | "failed";
  payload: AgentProposalPayload;
  validation: ValidationResult;
  errorMessage?: string | null;
  mode?: string;
  modelUsed?: string;
  createdAt: string;
  appliedAt?: string | null;
};

type SelectedTarget =
  | { kind: "character" }
  | { kind: "page"; id: string }
  | { kind: "action"; id: string }
  | { kind: "lorebook"; id: string };

export function EditorStudio({
  workId,
  serverLlmConfigured,
  serverLlmModel,
}: {
  workId: string;
  serverLlmConfigured: boolean;
  serverLlmModel: string;
}) {
  const [loading, setLoading] = useState(true);
  const [workTitle, setWorkTitle] = useState("");
  const [latestVersionId, setLatestVersionId] = useState<string | null>(null);
  const [revision, setRevision] = useState(1);
  const [doc, setDoc] = useState<WorkDocument | null>(null);
  const [versions, setVersions] = useState<VersionItem[]>([]);
  const [proposals, setProposals] = useState<ProposalItem[]>([]);

  const [selectedTarget, setSelectedTarget] = useState<SelectedTarget>({
    kind: "page",
    id: "page_dm",
  });
  const [centerMode, setCenterMode] = useState<"preview" | "inspector">("preview");
  const [mobileTab, setMobileTab] = useState<"structure" | "canvas" | "agent">("canvas");

  // Preview runtime local state
  const [previewPageId, setPreviewPageId] = useState("page_dm");
  const [previewState, setPreviewState] = useState<Record<string, StateValue>>({});
  const [previewMessages, setPreviewMessages] = useState<SessionMessageRecord[]>([]);
  const [previewToast, setPreviewToast] = useState<string | null>(null);

  // Direct JSON / form inspector buffer
  const [jsonBuffer, setJsonBuffer] = useState("");
  const [jsonError, setJsonError] = useState<string | null>(null);
  const [savingDraft, setSavingDraft] = useState(false);

  // Agent state
  const [instruction, setInstruction] = useState("");
  const [proposing, setProposing] = useState(false);
  const [applyingId, setApplyingId] = useState<string | null>(null);
  const [activeProposalId, setActiveProposalId] = useState<string | null>(null);
  const [banner, setBanner] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const notify = (type: "ok" | "err", text: string) => {
    setBanner({ type, text });
    setTimeout(() => setBanner(null), 4500);
  };

  const resetPreviewFromDoc = useCallback((d: WorkDocument) => {
    setPreviewPageId(d.opening.initialPageId);
    setPreviewState({ ...d.opening.initialState });
    setPreviewMessages(
      d.opening.messages.map((m) => ({
        id: m.id,
        sender: m.sender,
        content: m.content,
        pageId: d.opening.initialPageId,
        timestampLabel: m.timestampLabel,
        createdAt: new Date().toISOString(),
      }))
    );
  }, []);

  const fetchWork = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/works/${workId}`);
      const data = await res.json();
      if (!res.ok) {
        notify("err", data.error || "加载作品失败");
        return;
      }
      setWorkTitle(data.work.title);
      setLatestVersionId(data.work.latestVersionId);
      setRevision(data.draft.revision);
      setDoc(data.draft.document);
      setVersions(data.versions);
      setProposals(data.proposals);
      resetPreviewFromDoc(data.draft.document);
      if (data.proposals.length > 0 && !activeProposalId) {
        setActiveProposalId(data.proposals[0].id);
      }
    } finally {
      setLoading(false);
    }
  }, [workId, resetPreviewFromDoc, activeProposalId]);

  useEffect(() => {
    fetchWork();
  }, [fetchWork]);

  // Sync JSON buffer whenever selectedTarget or doc changes
  const selectedObject = useMemo(() => {
    if (!doc) return null;
    switch (selectedTarget.kind) {
      case "character":
        return doc.character;
      case "page":
        return doc.pages.find((p) => p.id === selectedTarget.id) ?? doc.pages[0];
      case "action":
        return doc.actions[selectedTarget.id] ?? null;
      case "lorebook":
        return doc.lorebook.find((e) => e.id === selectedTarget.id) ?? null;
    }
  }, [doc, selectedTarget]);

  useEffect(() => {
    if (selectedObject) {
      setJsonBuffer(JSON.stringify(selectedObject, null, 2));
      setJsonError(null);
    }
  }, [selectedObject]);

  const handleSelectPage = (pageId: string) => {
    setSelectedTarget({ kind: "page", id: pageId });
    setPreviewPageId(pageId);
  };

  const handlePreviewAction = (actionId: string) => {
    if (!doc) return;
    const outcome = executeWorkAction({
      work: doc,
      actionId,
      currentPageId: previewPageId,
      currentState: previewState,
    });
    if (!outcome.ok) {
      setPreviewToast(outcome.error || "动作执行失败");
      setTimeout(() => setPreviewToast(null), 2200);
      return;
    }
    setPreviewPageId(outcome.nextPageId);
    setPreviewState(outcome.nextState);
    if (outcome.systemEvents.length > 0) {
      setPreviewMessages((prev) => [
        ...prev,
        ...outcome.systemEvents.map((text, idx) => ({
          id: `prev_evt_${Date.now()}_${idx}`,
          sender: "system" as const,
          content: text,
          pageId: previewPageId,
          timestampLabel: "23:45",
          createdAt: new Date().toISOString(),
        })),
      ]);
    }
    if (outcome.toasts.length > 0) {
      setPreviewToast(outcome.toasts[0]);
      setTimeout(() => setPreviewToast(null), 2400);
    }
  };

  const handleSaveSelectedJson = async () => {
    if (!doc) return;
    setJsonError(null);
    let parsedObj: unknown;
    try {
      parsedObj = JSON.parse(jsonBuffer);
    } catch (e) {
      setJsonError(`JSON 格式错误: ${(e as Error).message}`);
      return;
    }

    const nextDoc = JSON.parse(JSON.stringify(doc)) as WorkDocument;
    if (selectedTarget.kind === "character") {
      nextDoc.character = parsedObj as WorkDocument["character"];
    } else if (selectedTarget.kind === "page") {
      const idx = nextDoc.pages.findIndex((p) => p.id === selectedTarget.id);
      if (idx >= 0) nextDoc.pages[idx] = parsedObj as WorkDocument["pages"][number];
    } else if (selectedTarget.kind === "action") {
      nextDoc.actions[selectedTarget.id] = parsedObj as WorkDocument["actions"][string];
    } else if (selectedTarget.kind === "lorebook") {
      const idx = nextDoc.lorebook.findIndex((l) => l.id === selectedTarget.id);
      if (idx >= 0) nextDoc.lorebook[idx] = parsedObj as WorkDocument["lorebook"][number];
    }

    setSavingDraft(true);
    try {
      const res = await fetch(`/api/works/${workId}/draft`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ document: nextDoc }),
      });
      const data = await res.json();
      if (!res.ok) {
        setJsonError(data.error || "保存草稿失败");
        return;
      }
      setDoc(data.draft.document);
      setRevision(data.draft.revision);
      resetPreviewFromDoc(data.draft.document);
      notify("ok", `已手动保存草稿，当前 revision #${data.draft.revision}`);
    } finally {
      setSavingDraft(false);
    }
  };

  const handleLoadVersionIntoDraft = async (versionId: string, label: string) => {
    setSavingDraft(true);
    try {
      const res = await fetch(`/api/works/${workId}/draft`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ loadVersionId: versionId }),
      });
      const data = await res.json();
      if (!res.ok) {
        notify("err", data.error || "加载版本失败");
        return;
      }
      setDoc(data.draft.document);
      setRevision(data.draft.revision);
      resetPreviewFromDoc(data.draft.document);
      setSelectedTarget({ kind: "page", id: data.draft.document.opening.initialPageId });
      notify("ok", `已将「${label}」载入草稿（revision #${data.draft.revision}），历史版本未受影响`);
    } finally {
      setSavingDraft(false);
    }
  };

  const handlePublishSnapshot = async () => {
    const res = await fetch(`/api/works/${workId}/versions`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        changeSummary: `从草稿 revision #${revision} 手动发布快照`,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      notify("err", data.error || "发布版本失败");
      return;
    }
    setVersions((prev) => [...prev, data.version]);
    setLatestVersionId(data.version.id);
    notify("ok", `已发布不可变可玩版本：${data.version.label}`);
  };

  const handlePropose = async (
    customInstruction?: string,
    simulateFailure: "none" | "missing_action" | "stale_draft" = "none"
  ) => {
    const promptText = (customInstruction ?? instruction).trim();
    if (!promptText && simulateFailure === "none") return;

    setProposing(true);
    try {
      const llmOverride = loadClientLlmOverride();
      const res = await fetch(`/api/works/${workId}/agent/propose`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          instruction: promptText,
          simulateFailure,
          llmOverride,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        notify("err", data.error || "生成修改提案失败");
        return;
      }
      setProposals((prev) => [data.proposal, ...prev]);
      setActiveProposalId(data.proposal.id);
      if (!customInstruction) setInstruction("");
      if (!data.proposal.validation.valid) {
        notify("err", "提案已生成但预校验未通过，可点击「尝试应用」观察系统拦截与恢复流程");
      } else {
        notify("ok", "AI 助手已生成结构化修改提案，请审阅 Diff 后决定是否应用");
      }
    } finally {
      setProposing(false);
    }
  };

  const handleApplyProposal = async (proposal: ProposalItem, publishVersion: boolean) => {
    setApplyingId(proposal.id);
    try {
      const res = await fetch(
        `/api/works/${workId}/agent/proposals/${proposal.id}/apply`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ publishVersion }),
        }
      );
      const data = await res.json();
      if (!res.ok) {
        // Update proposal status & validation in UI
        setProposals((prev) =>
          prev.map((p) =>
            p.id === proposal.id
              ? {
                  ...p,
                  status: "failed",
                  validation: data.validation ?? p.validation,
                  errorMessage: data.error,
                }
              : p
          )
        );
        notify("err", data.error || "应用提案失败（已拦截保护草稿与历史版本）");
        return;
      }

      setDoc(data.draft.document);
      setRevision(data.draft.revision);
      resetPreviewFromDoc(data.draft.document);
      if (data.publishedVersion) {
        setVersions((prev) => [...prev, data.publishedVersion]);
        setLatestVersionId(data.publishedVersion.id);
      }
      setProposals((prev) =>
        prev.map((p) =>
          p.id === proposal.id
            ? { ...p, status: "applied", appliedAt: new Date().toISOString() }
            : p
        )
      );
      notify(
        "ok",
        data.publishedVersion
          ? `已应用修改并发布可玩版本「${data.publishedVersion.label}」`
          : `已应用修改到草稿 revision #${data.draft.revision}`
      );
    } finally {
      setApplyingId(null);
    }
  };

  const handleRejectProposal = async (proposalId: string) => {
    await fetch(`/api/works/${workId}/agent/proposals/${proposalId}/reject`, {
      method: "POST",
    });
    setProposals((prev) =>
      prev.map((p) => (p.id === proposalId ? { ...p, status: "rejected" } : p))
    );
    notify("ok", "已拒绝该修改提案");
  };

  const activeProposal =
    proposals.find((p) => p.id === activeProposalId) ?? proposals[0] ?? null;

  if (loading || !doc) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#0a0b10] text-sm text-zinc-400">
        <Loader2 className="mr-2 h-4 w-4 animate-spin text-violet-400" />
        正在加载 Agentic 作品编辑器...
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-[#0a0b10]">
      {/* Studio Top Bar */}
      <header className="sticky top-0 z-30 flex flex-wrap items-center justify-between gap-3 border-b border-zinc-800/80 bg-zinc-950/90 px-4 py-2.5 backdrop-blur">
        <div className="flex items-center gap-3">
          <Link
            href="/"
            className="inline-flex items-center gap-1 rounded-lg border border-zinc-800 px-2.5 py-1.5 text-xs text-zinc-300 hover:bg-zinc-900"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>首页</span>
          </Link>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-sm font-semibold text-zinc-100">{workTitle}</h1>
              <span className="rounded-md border border-zinc-700 bg-zinc-900 px-2 py-0.5 font-mono text-[11px] text-zinc-300">
                Draft rev #{revision}
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <LlmSettingsButton
            serverConfigured={serverLlmConfigured}
            serverModel={serverLlmModel}
          />
          <button
            type="button"
            onClick={handlePublishSnapshot}
            className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-1.5 text-xs font-medium text-zinc-200 hover:bg-zinc-800"
          >
            <GitBranch className="h-3.5 w-3.5 text-emerald-400" />
            <span>发布快照</span>
          </button>
          {latestVersionId && (
            <Link
              href={`/play/${latestVersionId}`}
              className="inline-flex items-center gap-1.5 rounded-lg bg-violet-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-violet-500"
            >
              <Play className="h-3.5 w-3.5" />
              <span>去试玩最新版</span>
            </Link>
          )}
        </div>
      </header>

      {/* Feedback Banner */}
      {banner && (
        <div
          className={cn(
            "flex items-center justify-between border-b px-5 py-2 text-xs font-medium",
            banner.type === "ok"
              ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-200"
              : "border-rose-500/30 bg-rose-500/10 text-rose-200"
          )}
        >
          <span>{banner.text}</span>
          <button
            type="button"
            onClick={() => setBanner(null)}
            className="text-current opacity-70 hover:opacity-100"
          >
            关闭
          </button>
        </div>
      )}

      {/* Mobile Tab Switcher (< lg) */}
      <div className="flex border-b border-zinc-800/80 bg-zinc-950 px-3 py-1.5 lg:hidden">
        {(
          [
            ["structure", "作品结构"],
            ["canvas", "预览 / 编辑"],
            ["agent", "AI 助手"],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setMobileTab(key)}
            className={cn(
              "flex-1 rounded-lg py-1.5 text-xs font-medium transition",
              mobileTab === key
                ? "bg-violet-600 text-white"
                : "text-zinc-400 hover:text-zinc-200"
            )}
          >
            {label}
          </button>
        ))}
      </div>

      {/* 3-Pane Studio Workspace */}
      <div className="grid flex-1 grid-cols-1 lg:grid-cols-[260px_1fr_430px]">
        {/* LEFT PANE: Work Structure & Version Snapshots */}
        <aside
          className={cn(
            "flex-col gap-4 border-r border-zinc-800/80 bg-zinc-950/60 p-3.5",
            mobileTab === "structure" ? "flex" : "hidden lg:flex"
          )}
        >
          {/* Pages */}
          <div>
            <div className="mb-1.5 flex items-center justify-between px-1 text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
              <span className="flex items-center gap-1.5">
                <Layers className="h-3.5 w-3.5 text-violet-400" />
                页面 ({doc.pages.length})
              </span>
            </div>
            <div className="space-y-1">
              {doc.pages.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => handleSelectPage(p.id)}
                  className={cn(
                    "flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs transition",
                    selectedTarget.kind === "page" && selectedTarget.id === p.id
                      ? "bg-violet-600/20 text-violet-100 ring-1 ring-violet-500/40"
                      : "text-zinc-300 hover:bg-zinc-900"
                  )}
                >
                  <span className="truncate font-medium">{p.title}</span>
                  <span className="rounded bg-zinc-900 px-1.5 py-0.5 font-mono text-[10px] text-zinc-400">
                    {p.layout === "dm_chat" ? "DM" : "Scene"}
                  </span>
                </button>
              ))}
            </div>
          </div>

          {/* Actions */}
          <div>
            <div className="mb-1.5 flex items-center gap-1.5 px-1 text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
              <Zap className="h-3.5 w-3.5 text-amber-400" />
              <span>动作表 ({Object.keys(doc.actions).length})</span>
            </div>
            <div className="space-y-1">
              {Object.values(doc.actions).length === 0 ? (
                <p className="px-2 py-1 text-[11px] text-zinc-500">暂无动作定义</p>
              ) : (
                Object.values(doc.actions).map((a) => (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => {
                      setSelectedTarget({ kind: "action", id: a.id });
                      setCenterMode("inspector");
                    }}
                    className={cn(
                      "flex w-full flex-col rounded-lg px-2.5 py-1.5 text-left text-xs transition",
                      selectedTarget.kind === "action" && selectedTarget.id === a.id
                        ? "bg-amber-500/15 text-amber-100 ring-1 ring-amber-500/40"
                        : "text-zinc-300 hover:bg-zinc-900"
                    )}
                  >
                    <span className="font-medium">{a.name}</span>
                    <span className="truncate font-mono text-[10px] text-zinc-500">
                      {a.id}
                    </span>
                  </button>
                ))
              )}
            </div>
          </div>

          {/* Lorebook */}
          <div>
            <div className="mb-1.5 flex items-center gap-1.5 px-1 text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
              <BookOpen className="h-3.5 w-3.5 text-emerald-400" />
              <span>世界书 ({doc.lorebook.length})</span>
            </div>
            <div className="space-y-1">
              {doc.lorebook.map((entry) => (
                <button
                  key={entry.id}
                  type="button"
                  onClick={() => {
                    setSelectedTarget({ kind: "lorebook", id: entry.id });
                    setCenterMode("inspector");
                  }}
                  className={cn(
                    "flex w-full flex-col rounded-lg px-2.5 py-1.5 text-left text-xs transition",
                    selectedTarget.kind === "lorebook" && selectedTarget.id === entry.id
                      ? "bg-emerald-500/15 text-emerald-100 ring-1 ring-emerald-500/40"
                      : "text-zinc-300 hover:bg-zinc-900"
                  )}
                >
                  <span className="truncate font-medium">{entry.title}</span>
                  <span className="truncate font-mono text-[10px] text-zinc-500">
                    {entry.trigger.mode} · {entry.trigger.keywords.slice(0, 2).join("/")}
                  </span>
                </button>
              ))}
            </div>
          </div>

          {/* Character */}
          <div>
            <button
              type="button"
              onClick={() => {
                setSelectedTarget({ kind: "character" });
                setCenterMode("inspector");
              }}
              className={cn(
                "flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs transition",
                selectedTarget.kind === "character"
                  ? "bg-violet-600/20 text-violet-100 ring-1 ring-violet-500/40"
                  : "text-zinc-300 hover:bg-zinc-900"
              )}
            >
              <User className="h-3.5 w-3.5 text-pink-400" />
              <span>角色人设 · {doc.character.name}</span>
            </button>
          </div>

          {/* Immutable Versions */}
          <div className="mt-auto border-t border-zinc-800/80 pt-3">
            <div className="mb-2 flex items-center gap-1.5 px-1 text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
              <History className="h-3.5 w-3.5 text-sky-400" />
              <span>不可变可玩版本 ({versions.length})</span>
            </div>
            <div className="max-h-56 space-y-1.5 overflow-y-auto pr-1">
              {versions.map((v) => (
                <div
                  key={v.id}
                  className="rounded-lg border border-zinc-800/80 bg-zinc-900/50 p-2 text-xs"
                >
                  <div className="font-medium text-zinc-200">{v.label}</div>
                  <div className="mt-1.5 flex items-center gap-1.5">
                    <Link
                      href={`/play/${v.id}`}
                      className="inline-flex items-center gap-1 rounded bg-violet-600/20 px-2 py-0.5 text-[10px] font-medium text-violet-200 hover:bg-violet-600/35"
                    >
                      <Play className="h-2.5 w-2.5" />
                      试玩
                    </Link>
                    <button
                      type="button"
                      disabled={savingDraft}
                      onClick={() => handleLoadVersionIntoDraft(v.id, v.label)}
                      className="inline-flex items-center gap-1 rounded bg-zinc-800 px-2 py-0.5 text-[10px] text-zinc-300 hover:bg-zinc-700"
                    >
                      <RotateCcw className="h-2.5 w-2.5" />
                      载入草稿
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </aside>

        {/* CENTER PANE: Mobile Preview + Direct Object Inspector */}
        <section
          className={cn(
            "flex-col border-r border-zinc-800/80 bg-[#0c0d14]",
            mobileTab === "canvas" ? "flex" : "hidden lg:flex"
          )}
        >
          {/* Mode Tabs */}
          <div className="flex items-center justify-between border-b border-zinc-800/80 px-4 py-2.5">
            <div className="flex items-center gap-1 rounded-lg border border-zinc-800 bg-zinc-950 p-0.5">
              <button
                type="button"
                onClick={() => setCenterMode("preview")}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-md px-3 py-1 text-xs font-medium transition",
                  centerMode === "preview"
                    ? "bg-violet-600 text-white"
                    : "text-zinc-400 hover:text-zinc-200"
                )}
              >
                <Smartphone className="h-3.5 w-3.5" />
                <span>手机宽度实时预览 (375px)</span>
              </button>
              <button
                type="button"
                onClick={() => setCenterMode("inspector")}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-md px-3 py-1 text-xs font-medium transition",
                  centerMode === "inspector"
                    ? "bg-violet-600 text-white"
                    : "text-zinc-400 hover:text-zinc-200"
                )}
              >
                <Code2 className="h-3.5 w-3.5" />
                <span>定位对象编辑（JSON）</span>
              </button>
            </div>

            {centerMode === "preview" && (
              <div className="flex items-center gap-1.5">
                {doc.pages.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setPreviewPageId(p.id)}
                    className={cn(
                      "rounded-md px-2.5 py-1 text-[11px] font-medium transition",
                      previewPageId === p.id
                        ? "bg-zinc-800 text-zinc-100"
                        : "text-zinc-500 hover:text-zinc-300"
                    )}
                  >
                    {p.title}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => resetPreviewFromDoc(doc)}
                  title="重置预览状态"
                  className="rounded-md p-1 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-200"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
          </div>

          {/* Body */}
          <div className="flex-1 overflow-auto p-5">
            {centerMode === "preview" ? (
              <div className="flex flex-col items-center">
                <MobileWorkPlayer
                  work={doc}
                  currentPageId={previewPageId}
                  gameplayState={previewState}
                  messages={previewMessages}
                  onExecuteAction={handlePreviewAction}
                  toastMessage={previewToast}
                  previewOnly
                />
                <p className="mt-3 text-center text-[11px] text-zinc-500">
                  支持在预览中直接点击「去客厅看看」与客厅「放下夜宵」按钮/热区；完整真实模型对话请点击右上角「去试玩最新版」。
                </p>
              </div>
            ) : (
              <div className="mx-auto max-w-2xl space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-xs font-semibold text-zinc-100">
                      正在编辑：{selectedTarget.kind}
                      {"id" in selectedTarget ? ` · ${selectedTarget.id}` : ""}
                    </div>
                    <p className="text-[11px] text-zinc-500">
                      直接修改后点击「保存草稿」将递增 revision（也可用于制造真实的草稿并发冲突测试）。
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={savingDraft}
                    onClick={handleSaveSelectedJson}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-violet-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-violet-500 disabled:opacity-50"
                  >
                    <Save className="h-3.5 w-3.5" />
                    <span>{savingDraft ? "保存中..." : "保存草稿"}</span>
                  </button>
                </div>

                {jsonError && (
                  <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 p-2.5 text-xs text-rose-200">
                    {jsonError}
                  </div>
                )}

                <textarea
                  value={jsonBuffer}
                  onChange={(e) => setJsonBuffer(e.target.value)}
                  spellCheck={false}
                  className="h-[580px] w-full rounded-xl border border-zinc-800 bg-zinc-950 p-4 font-mono text-xs leading-relaxed text-zinc-200 outline-none focus:border-violet-500"
                />
              </div>
            )}
          </div>
        </section>

        {/* RIGHT PANE: Agentic AI Assistant & Proposal Review */}
        <aside
          className={cn(
            "flex-col bg-zinc-950",
            mobileTab === "agent" ? "flex" : "hidden lg:flex"
          )}
        >
          <div className="border-b border-zinc-800/80 p-4">
            <div className="mb-2 flex items-center justify-between">
              <h2 className="flex items-center gap-1.5 text-xs font-semibold text-zinc-100">
                <Bot className="h-4 w-4 text-violet-400" />
                <span>Agentic AI 修改助手</span>
              </h2>
              <span className="text-[10px] text-zinc-500">
                定位 → 提案 → 校验 → 确认应用
              </span>
            </div>

            {/* Quick Workflow Presets */}
            <div className="mb-2.5 space-y-1.5">
              <div className="text-[10px] font-medium text-zinc-500">
                作业标准流程快捷指令（可先在左侧载入 v1 初始版重跑）：
              </div>
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  disabled={proposing}
                  onClick={() =>
                    handlePropose(
                      "增加一个可交互的深夜客厅场景，以及从私信进入客厅的入口，并在客厅放一个「放下夜宵」按钮和「回到私信」按钮。"
                    )
                  }
                  className="rounded-md border border-zinc-800 bg-zinc-900 px-2 py-1 text-[11px] text-zinc-300 hover:border-violet-500/50 hover:text-zinc-100"
                >
                  1. 新增客厅界面
                </button>
                <button
                  type="button"
                  disabled={proposing}
                  onClick={() =>
                    handlePropose(
                      "局部调整客厅界面：把「放下夜宵」从底部按钮移到茶几桌面热区，并复用已有动作 action_put_midnight_snack。"
                    )
                  }
                  className="rounded-md border border-zinc-800 bg-zinc-900 px-2 py-1 text-[11px] text-zinc-300 hover:border-violet-500/50 hover:text-zinc-100"
                >
                  2. 局部改为桌面热区
                </button>
                <button
                  type="button"
                  disabled={proposing}
                  onClick={() =>
                    handlePropose(
                      "新增一条独立世界书条目「直播间隐藏福利：室友专属免单券」，当玩家输入包含免单券或满崽请客时注入模型上下文。"
                    )
                  }
                  className="rounded-md border border-zinc-800 bg-zinc-900 px-2 py-1 text-[11px] text-zinc-300 hover:border-violet-500/50 hover:text-zinc-100"
                >
                  3. 新增条件世界书
                </button>
              </div>
            </div>

            {/* Failure Simulation Triggers */}
            <div className="mb-3 flex flex-wrap gap-1.5">
              <button
                type="button"
                disabled={proposing}
                onClick={() => handlePropose("", "missing_action")}
                className="inline-flex items-center gap-1 rounded-md border border-rose-500/30 bg-rose-500/10 px-2 py-1 text-[10px] font-medium text-rose-200 hover:bg-rose-500/20"
              >
                <ShieldAlert className="h-3 w-3" />
                模拟失败：引用不存在动作
              </button>
              <button
                type="button"
                disabled={proposing}
                onClick={() => handlePropose("", "stale_draft")}
                className="inline-flex items-center gap-1 rounded-md border border-amber-500/30 bg-amber-500/10 px-2 py-1 text-[10px] font-medium text-amber-200 hover:bg-amber-500/20"
              >
                <AlertTriangle className="h-3 w-3" />
                模拟失败：草稿版本冲突
              </button>
            </div>

            {/* Instruction Input */}
            <div className="flex gap-2">
              <textarea
                rows={2}
                value={instruction}
                onChange={(e) => setInstruction(e.target.value)}
                placeholder="输入给 AI 助手的修改指令，例如：把「放下夜宵」移到茶几热区..."
                className="flex-1 resize-none rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs text-zinc-100 placeholder:text-zinc-500 outline-none focus:border-violet-500"
              />
              <button
                type="button"
                disabled={proposing || !instruction.trim()}
                onClick={() => handlePropose()}
                className="flex shrink-0 flex-col items-center justify-center rounded-xl bg-violet-600 px-3.5 text-xs font-medium text-white hover:bg-violet-500 disabled:opacity-40"
              >
                {proposing ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Wand2 className="h-4 w-4" />
                )}
                <span className="mt-1 text-[10px]">生成提案</span>
              </button>
            </div>
          </div>

          {/* Proposal Review Area */}
          <div className="flex-1 overflow-y-auto p-4">
            {proposals.length === 0 ? (
              <div className="rounded-xl border border-dashed border-zinc-800 p-6 text-center text-xs text-zinc-500">
                点击上方快捷指令或输入自定义修改需求，AI 助手将输出结构化 Diff 与校验结果供您审核。
              </div>
            ) : (
              <div className="space-y-4">
                {/* Proposal History Tabs */}
                {proposals.length > 1 && (
                  <div className="flex gap-1.5 overflow-x-auto pb-1">
                    {proposals.slice(0, 6).map((p, i) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => setActiveProposalId(p.id)}
                        className={cn(
                          "shrink-0 rounded-md border px-2 py-1 text-[10px] font-medium",
                          activeProposal?.id === p.id
                            ? "border-violet-500/60 bg-violet-500/15 text-violet-100"
                            : "border-zinc-800 bg-zinc-900 text-zinc-400"
                        )}
                      >
                        #{proposals.length - i} · {p.status}
                      </button>
                    ))}
                  </div>
                )}

                {activeProposal && (
                  <div className="space-y-3 rounded-2xl border border-zinc-800 bg-zinc-900/40 p-3.5">
                    {/* Header */}
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-xs font-semibold text-zinc-100">
                          {activeProposal.payload.summary}
                        </div>
                        <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[10px] text-zinc-400">
                          <span className="rounded bg-zinc-800 px-1.5 py-0.5 font-mono">
                            base rev #{activeProposal.baseDraftRevision}
                          </span>
                          {activeProposal.modelUsed && (
                            <span className="rounded bg-zinc-800 px-1.5 py-0.5">
                              {activeProposal.modelUsed}
                            </span>
                          )}
                        </div>
                      </div>
                      <span
                        className={cn(
                          "shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold",
                          activeProposal.status === "applied"
                            ? "bg-emerald-500/20 text-emerald-300"
                            : activeProposal.status === "failed"
                              ? "bg-rose-500/20 text-rose-300"
                              : activeProposal.status === "rejected"
                                ? "bg-zinc-800 text-zinc-400"
                                : "bg-amber-500/20 text-amber-300"
                        )}
                      >
                        {activeProposal.status}
                      </span>
                    </div>

                    {/* Reasoning & Scope */}
                    <p className="text-[11px] leading-relaxed text-zinc-300">
                      {activeProposal.payload.reasoning}
                    </p>

                    {/* Reused Actions Badge */}
                    {(activeProposal.validation.reusedActions.length > 0 ||
                      activeProposal.payload.reusedActions.length > 0) && (
                      <div className="flex flex-wrap items-center gap-1.5 rounded-lg border border-sky-500/30 bg-sky-500/10 px-2.5 py-1.5 text-[11px] text-sky-200">
                        <Sparkles className="h-3.5 w-3.5 shrink-0 text-sky-400" />
                        <span>复用已有动作：</span>
                        {Array.from(
                          new Set([
                            ...activeProposal.validation.reusedActions,
                            ...activeProposal.payload.reusedActions,
                          ])
                        ).map((id) => (
                          <code
                            key={id}
                            className="rounded bg-black/40 px-1.5 py-0.5 font-mono text-[10px]"
                          >
                            {id}
                          </code>
                        ))}
                      </div>
                    )}

                    {/* Validation Result */}
                    {activeProposal.validation.valid ? (
                      <div className="flex items-center gap-1.5 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1.5 text-[11px] text-emerald-200">
                        <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                        <span>Schema、引用完整性与乐观锁校验全部通过</span>
                      </div>
                    ) : (
                      <div className="space-y-2 rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-xs">
                        <div className="flex items-center gap-1.5 font-semibold text-rose-200">
                          <XCircle className="h-4 w-4 shrink-0 text-rose-400" />
                          <span>校验未通过（共 {activeProposal.validation.issues.length} 项问题）</span>
                        </div>
                        {activeProposal.validation.issues.map((issue, idx) => (
                          <div
                            key={idx}
                            className="rounded-lg bg-black/40 p-2 text-[11px] leading-relaxed"
                          >
                            <div className="font-mono text-[10px] font-semibold text-rose-300">
                              [{issue.code}] {issue.path}
                            </div>
                            <div className="mt-0.5 text-zinc-200">{issue.message}</div>
                            <div className="mt-1 text-amber-300">
                              恢复建议：{issue.recoveryHint}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Diffs */}
                    <div className="space-y-1.5">
                      <div className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                        <Eye className="h-3 w-3" />
                        <span>变更清单（{activeProposal.validation.diffs.length} 项操作）</span>
                      </div>
                      {activeProposal.validation.diffs.map((d, idx) => (
                        <div
                          key={idx}
                          className="rounded-lg border border-zinc-800 bg-zinc-950/80 p-2 text-[11px]"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono text-[10px] text-violet-300">
                              {d.op}
                            </span>
                            <span className="truncate font-mono text-[10px] text-zinc-500">
                              {d.target}
                            </span>
                          </div>
                          <div className="mt-1 text-zinc-200">{d.description}</div>
                        </div>
                      ))}
                    </div>

                    {/* Action Buttons */}
                    {activeProposal.status !== "applied" &&
                      activeProposal.status !== "rejected" && (
                        <div className="flex flex-wrap items-center gap-2 pt-1">
                          <button
                            type="button"
                            disabled={applyingId === activeProposal.id}
                            onClick={() => handleApplyProposal(activeProposal, true)}
                            className="flex-1 rounded-lg bg-violet-600 px-3 py-2 text-xs font-medium text-white hover:bg-violet-500 disabled:opacity-50"
                          >
                            {applyingId === activeProposal.id
                              ? "校验并应用中..."
                              : activeProposal.validation.valid
                                ? "应用并发布新版本"
                                : "尝试应用（演示拦截）"}
                          </button>

                          {!activeProposal.validation.valid && (
                            <button
                              type="button"
                              disabled={proposing}
                              onClick={() =>
                                handlePropose(
                                  `${activeProposal.instruction}（请基于最新草稿修复校验问题，并确保所有动作引用合法）`,
                                  "none"
                                )
                              }
                              className="rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-3 py-2 text-xs font-medium text-emerald-200 hover:bg-emerald-500/25"
                            >
                              一键恢复重生成
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => handleRejectProposal(activeProposal.id)}
                            className="rounded-lg border border-zinc-800 px-2.5 py-2 text-xs text-zinc-400 hover:bg-zinc-800 hover:text-zinc-200"
                          >
                            拒绝
                          </button>
                        </div>
                      )}
                  </div>
                )}
              </div>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
