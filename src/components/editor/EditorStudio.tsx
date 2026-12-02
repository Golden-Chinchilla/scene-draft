"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { DEFAULT_WORK_ID } from "@/db/seed-data";
import { ArrowLeft, Loader2, RefreshCw } from "lucide-react";
import { MobileWorkPlayer } from "@/components/mobile/MobileWorkPlayer";
import { executeWorkAction, getInitialWorkState, type SessionMessageRecord } from "@/lib/engine/runtime";
import {
  type AgentProposalPayload,
  type DiffItem,
  type ValidationIssue,
  type ValidationResult,
} from "@/lib/schema/patch";
import { type StateValue, type WorkDocument } from "@/lib/schema/work";
import { cn, displayVersionLabel } from "@/lib/utils";
import { type EditableObject, lorebookModes, ObjectEditor } from "./ObjectEditor";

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

const proposalStatusLabels = {
  pending: "待确认",
  applied: "已应用",
  rejected: "已拒绝",
  failed: "应用失败",
} satisfies Record<ProposalItem["status"], string>;

const validationMessages = {
  STALE_DRAFT: "草稿有新的修改，请基于最新草稿重新生成提案。",
  SCHEMA_INVALID: "有些内容的设置不完整或无效，请检查相关内容。",
  MISSING_PAGE: "要修改的页面已不存在，请选择现有页面。",
  MISSING_ACTION_REF: "有一项互动缺少对应的动作，请选择已有动作或补充新动作。",
  INVALID_NAVIGATE_TARGET: "有一个跳转动作找不到目标页面，请选择现有页面。",
  INVALID_INITIAL_PAGE: "故事的开场页面已不存在，请设置新的开场页面。",
  INVALID_LOREBOOK_TRIGGER: "有一条世界书的触发条件不完整，请检查触发设置。",
  LAYOUT_MISMATCH: "这项修改和页面类型不匹配，请检查要修改的是私信页还是场景页。",
} satisfies Record<ValidationIssue["code"], string>;

const diffLabels = {
  upsert_state_var: ["游玩状态", "label"],
  upsert_action: ["互动动作", "name"],
  upsert_page: ["页面", "title"],
  upsert_dm_quick_action: ["快捷入口", "label"],
  remove_dm_quick_action: ["快捷入口", "label"],
  upsert_scene_element: ["场景互动", "label"],
  remove_scene_element: ["场景互动", "label"],
  upsert_lorebook_entry: ["世界书条目", "title"],
  remove_lorebook_entry: ["世界书条目", "title"],
  update_character: ["角色设定", "name"],
} satisfies Record<DiffItem["op"], [string, string]>;

function describeChange(diff: DiffItem) {
  const [label, nameField] = diffLabels[diff.op];
  const entry = diff.after ?? diff.before;
  const name = entry && typeof entry === "object" ? (entry as Record<string, unknown>)[nameField] : null;
  const verb = diff.op.startsWith("remove_") ? "移除" : diff.before || diff.op === "update_character" ? "修改" : "新增";
  return typeof name === "string" && name ? `${verb}${label}「${name}」` : `${verb}${label}`;
}

function isSimulation(proposal: ProposalItem) {
  return proposal.payload.summary.startsWith("【错误演示】") ||
    proposal.payload.summary.startsWith("【并发冲突演示】") ||
    proposal.instruction.startsWith("演示引用不存在动作的非法修改") ||
    proposal.instruction.startsWith("演示草稿版本冲突（stale draft）");
}

export function EditorStudio({
  workId,
  reviewMode,
}: {
  workId: string;
  reviewMode: boolean;
}) {
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [latestVersionId, setLatestVersionId] = useState<string | null>(null);
  const reviewSuffix = reviewMode ? "?review=1" : "";
  const latestPlayHref = latestVersionId ? `/play/${latestVersionId}${reviewSuffix}` : undefined;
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

  const [previewPageId, setPreviewPageId] = useState("page_dm");
  const [previewState, setPreviewState] = useState<Record<string, StateValue>>({});
  const [previewMessages, setPreviewMessages] = useState<SessionMessageRecord[]>([]);
  const [previewToast, setPreviewToast] = useState<string | null>(null);

  const [saveError, setSaveError] = useState<string | null>(null);
  const [savingDraft, setSavingDraft] = useState(false);
  const [publishing, setPublishing] = useState(false);

  const [instruction, setInstruction] = useState("");
  const [proposing, setProposing] = useState(false);
  const [applyingId, setApplyingId] = useState<string | null>(null);
  const [activeProposalId, setActiveProposalId] = useState<string | null>(null);
  const [banner, setBanner] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const draftBusy = savingDraft || publishing || applyingId !== null;

  const notify = useCallback((type: "ok" | "err", text: string) => {
    setBanner({ type, text });
    setTimeout(() => setBanner(null), 4500);
  }, []);

  const resetPreviewFromDoc = useCallback((d: WorkDocument) => {
    setPreviewPageId(d.opening.initialPageId);
    setPreviewState(getInitialWorkState(d));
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

  const fetchWork = useCallback(async (signal?: AbortSignal) => {
    setLoading(true);
    setLoadError(null);
    try {
      const res = await fetch(`/api/works/${workId}`, { signal });
      const data = await res.json();
      if (signal?.aborted) return;
      if (!res.ok) throw new Error(data.error || "加载作品失败");
      setLatestVersionId(data.work.latestVersionId);
      setRevision(data.draft.revision);
      setDoc(data.draft.document);
      setVersions(data.versions);
      setProposals(data.proposals);
      resetPreviewFromDoc(data.draft.document);
    } catch (error) {
      if (!signal?.aborted) {
        setLoadError(error instanceof Error ? error.message : "加载作品失败");
      }
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, [workId, resetPreviewFromDoc]);

  useEffect(() => {
    const controller = new AbortController();
    void fetchWork(controller.signal);
    return () => controller.abort();
  }, [fetchWork]);

  const selectedObject = useMemo<EditableObject | null>(() => {
    if (!doc) return null;
    switch (selectedTarget.kind) {
      case "character":
        return { kind: "character", value: doc.character };
      case "page": {
        const value = doc.pages.find((page) => page.id === selectedTarget.id) ?? doc.pages[0];
        return { kind: "page", value };
      }
      case "action": {
        const value = doc.actions[selectedTarget.id];
        return value ? { kind: "action", value } : null;
      }
      case "lorebook": {
        const value = doc.lorebook.find((entry) => entry.id === selectedTarget.id);
        return value ? { kind: "lorebook", value } : null;
      }
    }
  }, [doc, selectedTarget]);

  function selectObject(target: SelectedTarget) {
    setSelectedTarget((current) =>
      current.kind === target.kind && (!("id" in target) || ("id" in current && current.id === target.id))
        ? current : target
    );
    setSaveError(null);
    setCenterMode("inspector");
    setMobileTab("canvas");
  }

  function handleSelectPage(pageId: string) {
    selectObject({ kind: "page", id: pageId });
    setPreviewPageId(pageId);
  }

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

  const handleSaveObject = async (object: EditableObject) => {
    if (!doc || draftBusy) return;
    setSaveError(null);
    const nextDoc = { ...doc };
    switch (object.kind) {
      case "character":
        nextDoc.character = object.value;
        break;
      case "page":
        nextDoc.pages = doc.pages.map((page) => page.id === object.value.id ? object.value : page);
        break;
      case "action":
        nextDoc.actions = { ...doc.actions, [object.value.id]: object.value };
        break;
      case "lorebook":
        nextDoc.lorebook = doc.lorebook.map((entry) => entry.id === object.value.id ? object.value : entry);
        break;
    }

    setSavingDraft(true);
    try {
      const res = await fetch(`/api/works/${workId}/draft`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ document: nextDoc, revision }),
      });
      const data = await res.json();
      if (!res.ok) {
        setSaveError(data.issues?.map((issue: ValidationIssue) => reviewMode ? issue.message : validationMessages[issue.code]).filter(Boolean).join(" ") || data.error || "保存草稿失败");
        return;
      }
      setDoc(data.draft.document);
      setRevision(data.draft.revision);
      resetPreviewFromDoc(data.draft.document);
      if (object.kind === "page") setPreviewPageId(object.value.id);
      notify("ok", "已保存到草稿");
    } catch {
      setSaveError("保存草稿失败，请重试。");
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
        body: JSON.stringify({ loadVersionId: versionId, revision }),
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
      notify("ok", `已将「${label}」载入草稿`);
    } catch {
      notify("err", "加载版本失败，请重试。");
    } finally {
      setSavingDraft(false);
    }
  };

  const handlePublishSnapshot = async () => {
    setPublishing(true);
    try {
      const res = await fetch(`/api/works/${workId}/versions`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          revision,
          changeSummary: "发布当前草稿",
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        notify("err", data.error || "发布版本失败");
        return;
      }
      setVersions((prev) => [...prev, data.version]);
      setLatestVersionId(data.version.id);
      notify("ok", `已发布「${data.version.label}」`);
    } catch {
      notify("err", "发布版本失败，请重试。");
    } finally {
      setPublishing(false);
    }
  };

  const handlePropose = async (
    customInstruction?: string,
    simulateFailure: "none" | "missing_action" | "stale_draft" = "none"
  ) => {
    const promptText = (customInstruction ?? instruction).trim();
    if (!promptText && simulateFailure === "none") return;

    setProposing(true);
    try {
      const res = await fetch(`/api/works/${workId}/agent/propose`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          instruction: promptText,
          simulateFailure,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        notify("err", !reviewMode && res.status === 503 ? "AI 助手暂时不可用，请稍后再试。" : data.error || "生成修改提案失败");
        return;
      }
      setProposals((prev) => [data.proposal, ...prev]);
      setActiveProposalId(data.proposal.id);
      if (!customInstruction) setInstruction("");
      if (!data.proposal.validation.valid) {
        notify("err", "这份提案暂时无法应用，请查看原因或重新生成。");
      } else {
        notify("ok", "提案已生成，请确认修改内容。");
      }
    } catch {
      notify("err", "生成提案失败，请重试。");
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
        if (data.validation) setProposals((prev) =>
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
        notify("err", reviewMode && data.error ? data.error : "无法应用这份提案，请查看原因或重试。");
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
          ? `已应用修改并发布版本「${data.publishedVersion.label}」`
          : "已将修改保存到草稿"
      );
    } catch {
      notify("err", "应用提案失败，请重试。");
    } finally {
      setApplyingId(null);
    }
  };

  const handleRejectProposal = async (proposalId: string) => {
    try {
      const res = await fetch(`/api/works/${workId}/agent/proposals/${proposalId}/reject`, {
        method: "POST",
      });
      if (!res.ok) {
        const data = await res.json();
        notify("err", data.error || "拒绝提案失败");
        return;
      }
      setProposals((prev) =>
        prev.map((p) => (p.id === proposalId ? { ...p, status: "rejected" } : p))
      );
      notify("ok", "已拒绝该修改提案");
    } catch {
      notify("err", "拒绝提案失败，请重试。");
    }
  };

  const visibleProposals = reviewMode ? proposals : proposals.filter((p) => !isSimulation(p));
  const activeProposal =
    visibleProposals.find((p) => p.id === activeProposalId) ?? visibleProposals[0] ?? null;

  if (!loading && (loadError || !doc)) {
    return (
      <div className="flex min-h-screen items-center justify-center gap-3 bg-[#f9f8f5] text-sm">
        <p role="alert">{loadError || "加载作品失败"}</p>
        <button type="button" onClick={() => fetchWork()} className="underline">重试</button>
      </div>
    );
  }

  if (loading || !doc) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f9f8f5] text-xs text-[#5c5952]">
        <Loader2 className="mr-2 h-4 w-4 animate-spin text-[#8c887e]" />
        正在加载编辑器...
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-[#f9f8f5] text-[#171614]">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-[#e5e2da] bg-white px-4">
        <div className="flex min-w-0 items-center gap-3">
          <Link
            href="/"
            className="inline-flex shrink-0 items-center gap-1.5 rounded-md border border-[#e5e2da] bg-white px-2.5 py-1.5 text-xs font-medium text-[#5c5952] transition-colors duration-150 hover:bg-[#f2f0eb] hover:text-[#171614]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">工作台</span>
          </Link>
          <div className="flex min-w-0 items-baseline gap-2.5">
            <h1 className="truncate text-sm font-semibold tracking-[-0.01em] text-[#171614]">
              {doc.meta.title}
            </h1>
            <span className="shrink-0 text-xs text-[#8c887e]">
              {reviewMode ? `草稿 v${revision}` : "草稿"}
            </span>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={handlePublishSnapshot}
            disabled={draftBusy}
            className="rounded-md border border-[#e5e2da] bg-white px-3 py-1.5 text-xs font-medium text-[#171614] transition-colors duration-150 hover:bg-[#f2f0eb]"
          >
            {publishing ? "发布中..." : "发布版本"}
          </button>
          {latestPlayHref && (
            <Link
              href={latestPlayHref}
              className="rounded-md bg-[#c2410c] px-3 py-1.5 text-xs font-medium text-white transition-colors duration-150 hover:bg-[#9a3412]"
            >
              试玩最新版
            </Link>
          )}
        </div>
      </header>

      {/* Status Notice Banner */}
      {banner && (
        <div
          className={cn(
            "flex items-center justify-between border-b px-5 py-2 text-xs font-medium",
            banner.type === "ok"
              ? "border-[#bbf7d0] bg-[#f0fdf4] text-[#15803d]"
              : "border-[#fecaca] bg-[#fef2f2] text-[#b91c1c]"
          )}
        >
          <span>{banner.text}</span>
          <button
            type="button"
            onClick={() => setBanner(null)}
            className="opacity-70 hover:opacity-100"
          >
            关闭
          </button>
        </div>
      )}

      {/* Mobile Tab Switcher (< lg) */}
      <div className="flex border-b border-[#e5e2da] bg-white px-3 py-1.5 lg:hidden">
        {(
          [
            ["structure", "结构与版本"],
            ["canvas", "预览与编辑"],
            ["agent", "AI 助手"],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setMobileTab(key)}
            className={cn(
              "flex-1 rounded-md py-1.5 text-xs font-medium transition-colors duration-150",
              mobileTab === key
                ? "bg-[#171614] text-white"
                : "text-[#5c5952] hover:text-[#171614]"
            )}
          >
            {label}
          </button>
        ))}
      </div>

      {/* 3-Pane Studio Workspace */}
      <div className="grid flex-1 grid-cols-1 lg:grid-cols-[256px_1fr_420px]">
        {/* LEFT PANE: Structure Outline & Versions */}
        <aside
          className={cn(
            "flex-col border-r border-[#e5e2da] bg-white",
            mobileTab === "structure" ? "flex" : "hidden lg:flex"
          )}
        >
          <div className="flex-1 space-y-5 overflow-y-auto p-4">
            {/* Pages */}
            <div>
              <div className="mb-2 px-1 text-[11px] font-semibold uppercase tracking-wider text-[#8c887e]">
                页面 ({doc.pages.length})
              </div>
              <div className="space-y-0.5">
                {doc.pages.map((p) => {
                  const active =
                    selectedObject?.kind === "page" && selectedObject.value.id === p.id;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => handleSelectPage(p.id)}
                      className={cn(
                        "flex w-full items-center justify-between rounded-md px-2.5 py-1.5 text-left text-xs transition-colors duration-150",
                        active
                          ? "bg-[#fff3ed] font-medium text-[#171614]"
                          : "text-[#5c5952] hover:bg-[#f2f0eb] hover:text-[#171614]"
                      )}
                    >
                      <span className="truncate">{p.title}</span>
                      <span className="text-[11px] text-[#8c887e]">
                        {p.layout === "dm_chat" ? "私信" : "场景"}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Actions */}
            <div>
              <div className="mb-2 px-1 text-[11px] font-semibold uppercase tracking-wider text-[#8c887e]">
                互动动作 ({Object.keys(doc.actions).length})
              </div>
              <div className="space-y-0.5">
                {Object.values(doc.actions).length === 0 ? (
                  <p className="px-2.5 py-1 text-[11px] text-[#8c887e]">暂无动作</p>
                ) : (
                  Object.values(doc.actions).map((a) => {
                    const active =
                      selectedTarget.kind === "action" && selectedTarget.id === a.id;
                    return (
                      <button
                        key={a.id}
                        type="button"
                        onClick={() => selectObject({ kind: "action", id: a.id })}
                        className={cn(
                          "flex w-full flex-col rounded-md px-2.5 py-1.5 text-left text-xs transition-colors duration-150",
                          active
                            ? "bg-[#fff3ed] font-medium text-[#171614]"
                            : "text-[#5c5952] hover:bg-[#f2f0eb] hover:text-[#171614]"
                        )}
                      >
                        <span>{a.name}</span>
                      </button>
                    );
                  })
                )}
              </div>
            </div>

            {/* Lorebook */}
            <div>
              <div className="mb-2 px-1 text-[11px] font-semibold uppercase tracking-wider text-[#8c887e]">
                世界书 ({doc.lorebook.length})
              </div>
              <div className="space-y-0.5">
                {doc.lorebook.map((entry) => {
                  const active =
                    selectedTarget.kind === "lorebook" && selectedTarget.id === entry.id;
                  return (
                    <button
                      key={entry.id}
                      type="button"
                      onClick={() => selectObject({ kind: "lorebook", id: entry.id })}
                      className={cn(
                        "flex w-full flex-col rounded-md px-2.5 py-1.5 text-left text-xs transition-colors duration-150",
                        active
                          ? "bg-[#fff3ed] font-medium text-[#171614]"
                          : "text-[#5c5952] hover:bg-[#f2f0eb] hover:text-[#171614]"
                      )}
                    >
                      <span className="truncate">{entry.title}</span>
                      <span className="truncate text-[10px] text-[#8c887e]">
                        {entry.enabled ? lorebookModes.find((mode) => mode.value === entry.trigger.mode)?.label : "已停用"}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Character */}
            <div>
              <div className="mb-2 px-1 text-[11px] font-semibold uppercase tracking-wider text-[#8c887e]">
                角色
              </div>
              <button
                type="button"
                onClick={() => selectObject({ kind: "character" })}
                className={cn(
                  "flex w-full items-center justify-between rounded-md px-2.5 py-1.5 text-left text-xs transition-colors duration-150",
                  selectedTarget.kind === "character"
                    ? "bg-[#fff3ed] font-medium text-[#171614]"
                    : "text-[#5c5952] hover:bg-[#f2f0eb] hover:text-[#171614]"
                )}
              >
                <span>{doc.character.name}</span>
                <span className="text-[11px] text-[#8c887e]">人设</span>
              </button>
            </div>
          </div>

          {/* Versions Footer */}
          <div className="border-t border-[#e5e2da] bg-[#f9f8f5] p-4">
            <div className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-[#8c887e]">
              发布历史 ({versions.length})
            </div>
            <div className="max-h-48 divide-y divide-[#e5e2da] overflow-y-auto rounded-md border border-[#e5e2da] bg-white">
              {versions.map((v) => (
                <div key={v.id} className="p-2.5 text-xs">
                  <div className="font-medium text-[#171614]">{displayVersionLabel(v.label)}</div>
                  <div className="mt-1.5 flex items-center gap-3 text-[11px]">
                    <Link
                      href={`/play/${v.id}${reviewSuffix}`}
                      className="font-medium text-[#c2410c] hover:underline"
                    >
                      试玩
                    </Link>
                    <button
                      type="button"
                      disabled={draftBusy}
                      onClick={() => handleLoadVersionIntoDraft(v.id, displayVersionLabel(v.label))}
                      className="text-[#5c5952] hover:text-[#171614]"
                    >
                      载入草稿
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </aside>

        {/* CENTER PANE: Mobile Preview & Object Inspector */}
        <section
          className={cn(
            "flex-col border-r border-[#e5e2da] bg-[#f9f8f5]",
            mobileTab === "canvas" ? "flex" : "hidden lg:flex"
          )}
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#e5e2da] bg-white px-4 py-2">
            <div className="inline-flex rounded-md bg-[#f2f0eb] p-0.5">
              <button
                type="button"
                onClick={() => setCenterMode("preview")}
                className={cn(
                  "rounded px-3 py-1 text-xs font-medium transition-colors duration-150",
                  centerMode === "preview"
                    ? "bg-white text-[#171614] shadow-[0_1px_2px_rgba(0,0,0,0.06)]"
                    : "text-[#5c5952] hover:text-[#171614]"
                )}
              >
                手机预览
              </button>
              <button
                type="button"
                onClick={() => setCenterMode("inspector")}
                className={cn(
                  "rounded px-3 py-1 text-xs font-medium transition-colors duration-150",
                  centerMode === "inspector"
                    ? "bg-white text-[#171614] shadow-[0_1px_2px_rgba(0,0,0,0.06)]"
                    : "text-[#5c5952] hover:text-[#171614]"
                )}
              >
                编辑内容
              </button>
            </div>

            {centerMode === "preview" && (
              <div className="flex items-center gap-1">
                {doc.pages.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setPreviewPageId(p.id)}
                    className={cn(
                      "rounded-md px-2.5 py-1 text-xs transition-colors duration-150",
                      previewPageId === p.id
                        ? "bg-[#f2f0eb] font-medium text-[#171614]"
                        : "text-[#8c887e] hover:text-[#171614]"
                    )}
                  >
                    {p.title}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => resetPreviewFromDoc(doc)}
                  title="重置预览状态"
                  className="rounded-md p-1.5 text-[#8c887e] transition-colors duration-150 hover:bg-[#f2f0eb] hover:text-[#171614]"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
          </div>

          <div className="flex-1 overflow-auto p-4 sm:p-6">
            {centerMode === "preview" && (
              <div className="flex flex-col items-center">
                <MobileWorkPlayer
                  work={doc}
                  currentPageId={previewPageId}
                  gameplayState={previewState}
                  messages={previewMessages}
                  onExecuteAction={handlePreviewAction}
                  toastMessage={previewToast}
                  previewOnly
                  previewPlayHref={latestPlayHref}
                />
              </div>
            )}
            <div hidden={centerMode !== "inspector"}>
              {selectedObject ? (
                <ObjectEditor
                  key={`${selectedObject.kind}:${selectedObject.value.id}:${revision}`}
                  initial={selectedObject}
                  work={doc}
                  busy={draftBusy}
                  saving={savingDraft}
                  error={saveError}
                  onSave={handleSaveObject}
                />
              ) : (
                <p className="text-center text-sm text-[#8c887e]">请从作品结构中选择要编辑的内容。</p>
              )}
            </div>
          </div>
        </section>

        {/* RIGHT PANE: Agentic AI Assistant */}
        <aside
          className={cn(
            "flex-col bg-white",
            mobileTab === "agent" ? "flex" : "hidden lg:flex"
          )}
        >
          <div className="border-b border-[#e5e2da] p-4">
            <div className="mb-3 flex items-baseline justify-between">
              <h2 className="text-xs font-semibold text-[#171614]">
                AI 修改助手
              </h2>
            </div>

            {/* Workflow Preset Chips */}
            {reviewMode && workId === DEFAULT_WORK_ID && (
              <div className="mb-3 space-y-2">
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    disabled={proposing}
                    onClick={() =>
                      handlePropose(
                        "增加一个可交互的深夜客厅场景，以及从私信进入客厅的入口，并在客厅放一个「放下夜宵」按钮和「回到私信」按钮。"
                      )
                    }
                    className="rounded-md border border-[#e5e2da] bg-[#f9f8f5] px-2.5 py-1 text-[11px] text-[#171614] transition-colors duration-150 hover:border-[#d1cdc3] hover:bg-[#f2f0eb]"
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
                    className="rounded-md border border-[#e5e2da] bg-[#f9f8f5] px-2.5 py-1 text-[11px] text-[#171614] transition-colors duration-150 hover:border-[#d1cdc3] hover:bg-[#f2f0eb]"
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
                    className="rounded-md border border-[#e5e2da] bg-[#f9f8f5] px-2.5 py-1 text-[11px] text-[#171614] transition-colors duration-150 hover:border-[#d1cdc3] hover:bg-[#f2f0eb]"
                  >
                    3. 新增条件世界书
                  </button>
                </div>

                <div className="flex flex-wrap gap-2 text-[11px]">
                  <button
                    type="button"
                    disabled={proposing}
                    onClick={() => handlePropose("", "missing_action")}
                    className="text-[#b91c1c] underline decoration-[#fecaca] underline-offset-4 hover:decoration-[#b91c1c]"
                  >
                    模拟失败：缺失动作引用
                  </button>
                  <span className="text-[#d1cdc3]">·</span>
                  <button
                    type="button"
                    disabled={proposing}
                    onClick={() => handlePropose("", "stale_draft")}
                    className="text-[#a16207] underline decoration-[#fde68a] underline-offset-4 hover:decoration-[#a16207]"
                  >
                    模拟失败：草稿版本冲突
                  </button>
                </div>
              </div>
            )}

            {/* Prompt Input */}
            <div className="space-y-2">
              <textarea
                rows={2}
                value={instruction}
                onChange={(e) => setInstruction(e.target.value)}
                aria-label="想让 AI 修改什么"
                placeholder="例如：把主角的说话风格改得更轻松"
                className="w-full resize-none rounded-md border border-[#e5e2da] bg-white px-3 py-2 text-xs text-[#171614] placeholder:text-[#8c887e] outline-none transition-colors duration-150 focus:border-[#171614]"
              />
              <div className="flex justify-end">
                <button
                  type="button"
                  disabled={proposing || !instruction.trim()}
                  onClick={() => handlePropose()}
                  className="inline-flex items-center gap-1.5 rounded-md bg-[#c2410c] px-3.5 py-1.5 text-xs font-medium text-white transition-colors duration-150 hover:bg-[#9a3412] disabled:opacity-40"
                >
                  {proposing && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  <span>{proposing ? "生成中..." : "生成修改提案"}</span>
                </button>
              </div>
            </div>
          </div>

          {/* Proposal Review Area */}
          <div className="flex-1 overflow-y-auto p-4">
            {visibleProposals.length === 0 ? (
              <p className="rounded-md bg-[#f9f8f5] p-4 text-xs leading-relaxed text-[#5c5952]">
                提案生成后，你可以查看修改内容，再决定是否应用。
              </p>
            ) : (
              <div className="space-y-4">
                {visibleProposals.length > 1 && (
                  <div className="flex gap-1 overflow-x-auto pb-1">
                    {visibleProposals.slice(0, 6).map((p, i) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => setActiveProposalId(p.id)}
                        className={cn(
                          "shrink-0 rounded-md px-2 py-1 font-mono text-[11px] transition-colors duration-150",
                          activeProposal?.id === p.id
                            ? "bg-[#171614] text-white"
                            : "bg-[#f2f0eb] text-[#5c5952] hover:text-[#171614]"
                        )}
                      >
                        #{visibleProposals.length - i} · {proposalStatusLabels[p.status]}
                      </button>
                    ))}
                  </div>
                )}

                {activeProposal && (
                  <div className="space-y-4">
                    {/* Proposal Header */}
                    <div className="border-b border-[#e5e2da] pb-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="text-xs font-semibold leading-snug text-[#171614]">
                          {activeProposal.payload.summary}
                        </div>
                        <span
                          className={cn(
                            "shrink-0 font-mono text-[11px] font-medium",
                            activeProposal.status === "applied"
                              ? "text-[#15803d]"
                              : activeProposal.status === "failed"
                                ? "text-[#b91c1c]"
                                : activeProposal.status === "rejected"
                                  ? "text-[#8c887e]"
                                  : "text-[#a16207]"
                          )}
                        >
                          {proposalStatusLabels[activeProposal.status]}
                        </span>
                      </div>
                      {reviewMode && (
                        <>
                          <div className="mt-1.5 flex flex-wrap gap-2 font-mono text-[11px] text-[#8c887e]">
                            <span>base rev #{activeProposal.baseDraftRevision}</span>
                            {activeProposal.modelUsed && (
                              <span>· {activeProposal.modelUsed}</span>
                            )}
                          </div>
                          <p className="mt-2 text-xs leading-relaxed text-[#5c5952]">
                            {activeProposal.payload.reasoning}
                          </p>
                        </>
                      )}
                    </div>

                    {/* Reused Actions */}
                    {reviewMode && (activeProposal.validation.reusedActions.length > 0 ||
                      activeProposal.payload.reusedActions.length > 0) && (
                      <div className="border-l-2 border-[#171614] pl-3 text-xs text-[#171614]">
                        <span className="text-[#5c5952]">复用已有动作：</span>
                        {Array.from(
                          new Set([
                            ...activeProposal.validation.reusedActions,
                            ...activeProposal.payload.reusedActions,
                          ])
                        ).map((id) => (
                          <code
                            key={id}
                            className="ml-1 rounded bg-[#f2f0eb] px-1.5 py-0.5 font-mono text-[11px]"
                          >
                            {id}
                          </code>
                        ))}
                      </div>
                    )}

                    {/* Validation Result */}
                    {!activeProposal.validation.valid && (
                      <div className="space-y-2 rounded-md border border-[#fecaca] bg-[#fef2f2] p-3 text-xs">
                        <div className="font-semibold text-[#b91c1c]">
                          无法应用（{activeProposal.validation.issues.length} 项问题）
                        </div>
                        {activeProposal.validation.issues.map((issue, idx) => (
                          <div
                            key={idx}
                            className="border-t border-[#fecaca] pt-2 text-[11px] leading-relaxed"
                          >
                            <div className="font-medium text-[#171614]">
                              {reviewMode ? issue.message : validationMessages[issue.code]}
                            </div>
                            {reviewMode && <div className="mt-0.5 text-[#5c5952]">建议：{issue.recoveryHint}</div>}
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Diffs */}
                    {activeProposal.validation.diffs.length > 0 && (
                      <div>
                        <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#8c887e]">
                          变更明细 ({activeProposal.validation.diffs.length})
                        </div>
                        <div className="divide-y divide-[#e5e2da] rounded-md border border-[#e5e2da]">
                          {activeProposal.validation.diffs.map((d, idx) => (
                            <div key={idx} className="p-2.5 text-xs text-[#171614]">
                              {reviewMode ? d.description : describeChange(d)}
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Action Buttons */}
                    {activeProposal.status !== "applied" &&
                      activeProposal.status !== "rejected" && (
                        <div className="flex flex-wrap items-center gap-2 border-t border-[#e5e2da] pt-3">
                          {(activeProposal.validation.valid || reviewMode) && (
                            <button
                              type="button"
                              disabled={draftBusy}
                              onClick={() => handleApplyProposal(activeProposal, true)}
                              className="flex-1 rounded-md bg-[#c2410c] px-3 py-2 text-xs font-medium text-white transition-colors duration-150 hover:bg-[#9a3412] disabled:opacity-40"
                            >
                              {applyingId === activeProposal.id
                                ? "正在应用..."
                                : activeProposal.validation.valid
                                  ? "应用并发布新版本"
                                  : "尝试应用（演示拦截）"}
                            </button>
                          )}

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
                              className="rounded-md border border-[#171614] bg-white px-3 py-2 text-xs font-medium text-[#171614] transition-colors duration-150 hover:bg-[#f2f0eb]"
                            >
                              重新生成提案
                            </button>
                          )}

                          <button
                            type="button"
                            disabled={applyingId !== null}
                            onClick={() => handleRejectProposal(activeProposal.id)}
                            className="rounded-md border border-[#e5e2da] bg-white px-3 py-2 text-xs text-[#5c5952] transition-colors duration-150 hover:bg-[#f2f0eb] hover:text-[#171614]"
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
