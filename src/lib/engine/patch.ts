import {
  type DiffItem,
  type PatchOperation,
  type ValidationIssue,
  type ValidationResult,
} from "../schema/patch.ts";
import { type WorkDocument, WorkDocumentSchema } from "../schema/work.ts";

function cloneDoc(doc: WorkDocument): WorkDocument {
  return JSON.parse(JSON.stringify(doc)) as WorkDocument;
}

export function validateAndPreviewPatch(params: {
  currentDoc: WorkDocument;
  currentRevision: number;
  baseDraftRevision: number;
  operations: PatchOperation[];
}): ValidationResult {
  const { currentDoc, currentRevision, baseDraftRevision, operations } = params;
  const issues: ValidationIssue[] = [];
  const diffs: DiffItem[] = [];
  const reusedActions = new Set<string>();

  // 1. Optimistic concurrency check
  if (baseDraftRevision !== currentRevision) {
    issues.push({
      code: "STALE_DRAFT",
      path: "draft.revision",
      message: `草稿版本已变化：该提案基于 revision #${baseDraftRevision}，但当前草稿已更新至 revision #${currentRevision}。`,
      recoveryHint: "点击「基于最新草稿重新生成」让 AI 助手同步最新草稿后重新提出变更。",
    });
  }

  const next = cloneDoc(currentDoc);
  const existingActionIds = new Set(Object.keys(currentDoc.actions));

  // 2. Apply operations step-by-step on cloned document
  for (let i = 0; i < operations.length; i++) {
    const op = operations[i];
    const opPath = `operations[${i}]`;

    switch (op.op) {
      case "upsert_state_var": {
        const idx = next.stateSchema.findIndex((v) => v.key === op.variable.key);
        const before = idx >= 0 ? next.stateSchema[idx] : undefined;
        if (idx >= 0) {
          next.stateSchema[idx] = op.variable;
        } else {
          next.stateSchema.push(op.variable);
        }
        if (!(op.variable.key in next.opening.initialState)) {
          next.opening.initialState[op.variable.key] = op.variable.defaultValue;
        }
        diffs.push({
          op: op.op,
          target: `stateSchema.${op.variable.key}`,
          description: before
            ? `更新状态变量「${op.variable.label}」(${op.variable.key})`
            : `新增状态变量「${op.variable.label}」(${op.variable.key}) = ${String(op.variable.defaultValue)}`,
          before,
          after: op.variable,
        });
        break;
      }

      case "upsert_action": {
        const before = next.actions[op.action.id];
        next.actions[op.action.id] = op.action;
        diffs.push({
          op: op.op,
          target: `actions.${op.action.id}`,
          description: before
            ? `更新动作「${op.action.name}」(${op.action.id})`
            : `新增动作「${op.action.name}」(${op.action.id})`,
          before,
          after: op.action,
        });
        break;
      }

      case "upsert_page": {
        const idx = next.pages.findIndex((p) => p.id === op.page.id);
        const before = idx >= 0 ? next.pages[idx] : undefined;
        if (idx >= 0) {
          next.pages[idx] = op.page;
        } else {
          next.pages.push(op.page);
        }
        diffs.push({
          op: op.op,
          target: `pages.${op.page.id}`,
          description: before
            ? `更新页面「${op.page.title}」(${op.page.layout})`
            : `新增页面「${op.page.title}」(${op.page.layout})`,
          before,
          after: op.page,
        });
        break;
      }

      case "upsert_dm_quick_action": {
        const page = next.pages.find((p) => p.id === op.pageId);
        if (!page) {
          issues.push({
            code: "MISSING_PAGE",
            path: opPath,
            message: `目标页面 "${op.pageId}" 不存在，无法添加私信快捷入口。`,
            recoveryHint: "确认目标页面 ID 或先创建对应私信页面。",
          });
          break;
        }
        if (page.layout !== "dm_chat") {
          issues.push({
            code: "LAYOUT_MISMATCH",
            path: opPath,
            message: `页面 "${op.pageId}" 的布局为 ${page.layout}，不是 dm_chat，无法添加 quickAction。`,
            recoveryHint: "请对 interactive_scene 页面使用 upsert_scene_element。",
          });
          break;
        }
        const idx = page.quickActions.findIndex((q) => q.id === op.quickAction.id);
        const before = idx >= 0 ? page.quickActions[idx] : undefined;
        if (idx >= 0) {
          page.quickActions[idx] = op.quickAction;
        } else {
          page.quickActions.push(op.quickAction);
        }
        if (existingActionIds.has(op.quickAction.actionId)) {
          reusedActions.add(op.quickAction.actionId);
        }
        diffs.push({
          op: op.op,
          target: `pages.${op.pageId}.quickActions.${op.quickAction.id}`,
          description: before
            ? `更新私信快捷入口「${op.quickAction.label}」→ 绑定动作 ${op.quickAction.actionId}`
            : `新增私信快捷入口「${op.quickAction.label}」→ 绑定动作 ${op.quickAction.actionId}`,
          before,
          after: op.quickAction,
        });
        break;
      }

      case "remove_dm_quick_action": {
        const page = next.pages.find((p) => p.id === op.pageId);
        if (!page || page.layout !== "dm_chat") {
          issues.push({
            code: "MISSING_PAGE",
            path: opPath,
            message: `私信页面 "${op.pageId}" 不存在。`,
            recoveryHint: "检查页面 ID 后重试。",
          });
          break;
        }
        const before = page.quickActions.find((q) => q.id === op.quickActionId);
        page.quickActions = page.quickActions.filter((q) => q.id !== op.quickActionId);
        diffs.push({
          op: op.op,
          target: `pages.${op.pageId}.quickActions.${op.quickActionId}`,
          description: `移除私信快捷入口 "${op.quickActionId}"`,
          before,
          after: null,
        });
        break;
      }

      case "upsert_scene_element": {
        const page = next.pages.find((p) => p.id === op.pageId);
        if (!page) {
          issues.push({
            code: "MISSING_PAGE",
            path: opPath,
            message: `目标场景页面 "${op.pageId}" 不存在。`,
            recoveryHint: "先创建该场景页面，或指定已有的场景页面 ID。",
          });
          break;
        }
        if (page.layout !== "interactive_scene") {
          issues.push({
            code: "LAYOUT_MISMATCH",
            path: opPath,
            message: `页面 "${op.pageId}" 的布局为 ${page.layout}，不是 interactive_scene。`,
            recoveryHint: "请对 dm_chat 页面使用 upsert_dm_quick_action。",
          });
          break;
        }
        const idx = page.elements.findIndex((e) => e.id === op.element.id);
        const before = idx >= 0 ? page.elements[idx] : undefined;
        if (idx >= 0) {
          page.elements[idx] = op.element;
        } else {
          page.elements.push(op.element);
        }
        if (
          (op.element.kind === "button" || op.element.kind === "hotspot") &&
          existingActionIds.has(op.element.actionId)
        ) {
          reusedActions.add(op.element.actionId);
        }
        const kindLabel =
          op.element.kind === "hotspot"
            ? "场景热区"
            : op.element.kind === "button"
              ? "操作按钮"
              : "状态徽章";
        const actionNote =
          op.element.kind === "status_badge"
            ? `监听状态 ${op.element.stateKey}`
            : `绑定动作 ${op.element.actionId}`;
        diffs.push({
          op: op.op,
          target: `pages.${op.pageId}.elements.${op.element.id}`,
          description: before
            ? `局部调整「${op.element.label}」为${kindLabel}（${actionNote}）`
            : `新增${kindLabel}「${op.element.label}」（${actionNote}）`,
          before,
          after: op.element,
        });
        break;
      }

      case "remove_scene_element": {
        const page = next.pages.find((p) => p.id === op.pageId);
        if (!page || page.layout !== "interactive_scene") {
          issues.push({
            code: "MISSING_PAGE",
            path: opPath,
            message: `目标场景页面 "${op.pageId}" 不存在。`,
            recoveryHint: "检查页面 ID 后重试。",
          });
          break;
        }
        const before = page.elements.find((e) => e.id === op.elementId);
        page.elements = page.elements.filter((e) => e.id !== op.elementId);
        diffs.push({
          op: op.op,
          target: `pages.${op.pageId}.elements.${op.elementId}`,
          description: `移除场景元素 "${op.elementId}"`,
          before,
          after: null,
        });
        break;
      }

      case "upsert_lorebook_entry": {
        const idx = next.lorebook.findIndex((e) => e.id === op.entry.id);
        const before = idx >= 0 ? next.lorebook[idx] : undefined;
        if (idx >= 0) {
          next.lorebook[idx] = op.entry;
        } else {
          next.lorebook.push(op.entry);
        }
        diffs.push({
          op: op.op,
          target: `lorebook.${op.entry.id}`,
          description: before
            ? `更新世界书条目「${op.entry.title}」`
            : `新增世界书条目「${op.entry.title}」（触发条件: ${op.entry.trigger.mode}）`,
          before,
          after: op.entry,
        });
        break;
      }

      case "remove_lorebook_entry": {
        const before = next.lorebook.find((e) => e.id === op.entryId);
        next.lorebook = next.lorebook.filter((e) => e.id !== op.entryId);
        diffs.push({
          op: op.op,
          target: `lorebook.${op.entryId}`,
          description: `移除世界书条目 "${op.entryId}"`,
          before,
          after: null,
        });
        break;
      }

      case "update_character": {
        const before = { ...next.character };
        next.character = { ...next.character, ...op.patch };
        diffs.push({
          op: op.op,
          target: "character",
          description: "更新角色人设信息",
          before,
          after: next.character,
        });
        break;
      }
    }
  }

  const documentValidation = validateWorkDocument(next);
  issues.push(...documentValidation.issues);

  return {
    valid: issues.length === 0,
    issues,
    diffs,
    reusedActions: Array.from(reusedActions),
    previewDocument: issues.length === 0 ? documentValidation.document : undefined,
  };
}

export function validateWorkDocument(input: unknown): {
  document?: WorkDocument;
  issues: ValidationIssue[];
} {
  const issues: ValidationIssue[] = [];
  const parsed = WorkDocumentSchema.safeParse(input);
  if (!parsed.success) {
    for (const err of parsed.error.issues) {
      issues.push({
        code: "SCHEMA_INVALID",
        path: err.path.join("."),
        message: err.message,
        recoveryHint: "检查字段类型或必填项，重新生成合法的结构化提案。",
      });
    }
    return { issues };
  }

  const next = parsed.data;
  const pageIds = new Set(next.pages.map((p) => p.id));
  const actionIds = new Set(Object.keys(next.actions));
  if (pageIds.size !== next.pages.length) {
    issues.push({
      code: "SCHEMA_INVALID",
      path: "pages",
      message: "页面 ID 必须唯一。",
      recoveryHint: "为重复的页面配置不同的 ID，并检查对应引用。",
    });
  }

  if (!pageIds.has(next.opening.initialPageId)) {
    issues.push({
      code: "INVALID_INITIAL_PAGE",
      path: "opening.initialPageId",
      message: `初始页面 "${next.opening.initialPageId}" 不在 pages 列表中。`,
      recoveryHint: "确保 opening.initialPageId 指向已存在的页面。",
    });
  }

  // Check action navigate targets
  for (const [actionId, action] of Object.entries(next.actions)) {
    if (action.id !== actionId) {
      issues.push({
        code: "SCHEMA_INVALID",
        path: `actions.${actionId}.id`,
        message: `动作 ID 必须与动作键「${actionId}」一致。`,
        recoveryHint: "保留原动作 ID，以便页面继续引用该动作。",
      });
    }
    for (const effect of action.effects) {
      if (effect.type === "navigate" && !pageIds.has(effect.targetPageId)) {
        issues.push({
          code: "INVALID_NAVIGATE_TARGET",
          path: `actions.${actionId}.effects`,
          message: `动作 "${actionId}" 试图跳转到不存在的页面 "${effect.targetPageId}"。`,
          recoveryHint: "先创建目标页面，或修正 navigate.targetPageId。",
        });
      }
    }
  }

  // Check UI -> Action references
  for (const page of next.pages) {
    if (page.layout === "dm_chat") {
      for (const qa of page.quickActions) {
        if (!actionIds.has(qa.actionId)) {
          issues.push({
            code: "MISSING_ACTION_REF",
            path: `pages.${page.id}.quickActions.${qa.id}`,
            message: `私信入口「${qa.label}」引用了不存在的动作 "${qa.actionId}"。`,
            recoveryHint: `请先在 actions 中定义 "${qa.actionId}"，或改为绑定已有动作（可用动作：${Array.from(actionIds).join(", ") || "无"}）。`,
          });
        }
      }
    } else if (page.layout === "interactive_scene") {
      for (const el of page.elements) {
        if ((el.kind === "button" || el.kind === "hotspot") && !actionIds.has(el.actionId)) {
          issues.push({
            code: "MISSING_ACTION_REF",
            path: `pages.${page.id}.elements.${el.id}`,
            message: `场景元素「${el.label}」引用了不存在的动作 "${el.actionId}"。`,
            recoveryHint: `请先在 actions 中定义 "${el.actionId}"，或绑定已有动作（可用动作：${Array.from(actionIds).join(", ") || "无"}）。`,
          });
        }
      }
    }
  }

  // Check lorebook triggers
  for (const entry of next.lorebook) {
    if (entry.trigger.mode === "state_match" && !entry.trigger.stateCondition) {
      issues.push({
        code: "INVALID_LOREBOOK_TRIGGER",
        path: `lorebook.${entry.id}.trigger.stateCondition`,
        message: `世界书条目「${entry.title}」缺少状态触发条件。`,
        recoveryHint: "添加状态条件，或选择其他触发模式。",
      });
    }
    if (
      (entry.trigger.mode === "keywords_any" || entry.trigger.mode === "keywords_all") &&
      entry.trigger.keywords.filter((k) => k.trim().length > 0).length === 0
    ) {
      issues.push({
        code: "INVALID_LOREBOOK_TRIGGER",
        path: `lorebook.${entry.id}.trigger.keywords`,
        message: `世界书条目「${entry.title}」使用关键词触发模式，但未配置任何关键词。`,
        recoveryHint: "至少添加一个触发关键词，或将触发模式改为 always / state_match。",
      });
    }
  }

  return { document: issues.length === 0 ? next : undefined, issues };
}
