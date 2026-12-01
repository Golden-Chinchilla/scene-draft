import test from "node:test";
import assert from "node:assert/strict";
import { WORK_V1_INITIAL, WORK_V2_UI_MODIFIED, WORK_V3_FINAL } from "../src/db/seed-data.ts";
import { validateAndPreviewPatch, validateWorkDocument } from "../src/lib/engine/patch.ts";
import { evaluateLorebook } from "../src/lib/engine/lorebook.ts";
import { buildTurnContext, executeWorkAction, getInitialWorkState } from "../src/lib/engine/runtime.ts";

test("Patch engine: local UI edit reuses existing action without mutating action definition", () => {
  const result = validateAndPreviewPatch({
    currentDoc: WORK_V2_UI_MODIFIED,
    currentRevision: 2,
    baseDraftRevision: 2,
    operations: [
      {
        op: "upsert_scene_element",
        pageId: "page_living_room",
        element: {
          id: "el_put_snack_hotspot",
          kind: "hotspot",
          label: "放下夜宵（茶几）",
          hint: "点击茶几桌面放下夜宵",
          actionId: "action_put_midnight_snack",
          rect: { x: 23, y: 68, width: 54, height: 15 },
          pulse: true,
        },
      },
    ],
  });

  assert.equal(result.valid, true);
  assert.deepEqual(result.reusedActions, ["action_put_midnight_snack"]);
  assert.ok(result.previewDocument);
});

test("Patch engine: blocks MISSING_ACTION_REF and leaves previewDocument undefined", () => {
  const result = validateAndPreviewPatch({
    currentDoc: WORK_V2_UI_MODIFIED,
    currentRevision: 2,
    baseDraftRevision: 2,
    operations: [
      {
        op: "upsert_scene_element",
        pageId: "page_living_room",
        element: {
          id: "el_bad",
          kind: "hotspot",
          label: "坏热区",
          actionId: "action_does_not_exist",
          rect: { x: 10, y: 10, width: 20, height: 20 },
          pulse: true,
        },
      },
    ],
  });

  assert.equal(result.valid, false);
  assert.equal(result.previewDocument, undefined);
  assert.ok(result.issues.some((i) => i.code === "MISSING_ACTION_REF"));
});

test("Patch engine: blocks STALE_DRAFT when baseDraftRevision lags behind currentRevision", () => {
  const result = validateAndPreviewPatch({
    currentDoc: WORK_V1_INITIAL,
    currentRevision: 5,
    baseDraftRevision: 4,
    operations: [
      {
        op: "upsert_lorebook_entry",
        entry: {
          id: "lore_test",
          title: "测试条目",
          content: "测试内容",
          enabled: true,
          priority: 50,
          trigger: { mode: "keywords_any", keywords: ["测试"] },
          description: "测试",
        },
      },
    ],
  });

  assert.equal(result.valid, false);
  assert.ok(result.issues.some((i) => i.code === "STALE_DRAFT"));
});

test("Work validation rejects broken page references in manually edited drafts", () => {
  const document = structuredClone(WORK_V1_INITIAL);
  document.pages[0].id = "renamed";

  const result = validateWorkDocument(document);
  assert.equal(result.document, undefined);
  assert.ok(result.issues.some((issue) => issue.code === "INVALID_INITIAL_PAGE"));
});

test("Lorebook never matches a state trigger with no condition", () => {
  const document = structuredClone(WORK_V3_FINAL);
  const entry = document.lorebook[0];
  entry.trigger = { mode: "state_match", keywords: [] };

  const validation = validateWorkDocument(document);
  assert.ok(validation.issues.some((issue) => issue.code === "INVALID_LOREBOOK_TRIGGER"));
  const result = evaluateLorebook({ entries: [entry], userMessage: "", gameplayState: {} });
  assert.equal(result.allEvaluations[0].matched, false);
  assert.equal(result.allEvaluations[0].stateConditionMet, false);
});

test("Runtime applies declared defaults and preserves explicit opening values", () => {
  const document = structuredClone(WORK_V3_FINAL);
  delete document.opening.initialState.affection;
  document.opening.initialState.snack_delivered = true;

  const state = getInitialWorkState(document);
  assert.equal(state.affection, 35);
  assert.equal(state.snack_delivered, true);
});

test("Lorebook engine: accurately distinguishes hit vs miss inputs", () => {
  const miss = evaluateLorebook({
    entries: WORK_V3_FINAL.lorebook,
    userMessage: "今天直播唱了什么歌呀？",
    gameplayState: WORK_V3_FINAL.opening.initialState,
  });
  assert.equal(miss.matchedEntries.length, 0);

  const hit = evaluateLorebook({
    entries: WORK_V3_FINAL.lorebook,
    userMessage: "你十万粉写的免单券还算数吗？满崽请客！",
    gameplayState: WORK_V3_FINAL.opening.initialState,
  });
  assert.equal(hit.matchedEntries.length, 1);
  assert.equal(hit.matchedEntries[0].entryId, "lore_secret_coupon");
  assert.ok(hit.matchedEntries[0].matchedKeywords.includes("免单券"));
});

test("Runtime engine: living room action updates state and flows into next DM turn prompt", () => {
  const outcome = executeWorkAction({
    work: WORK_V3_FINAL,
    actionId: "action_put_midnight_snack",
    currentPageId: "page_living_room",
    currentState: { ...WORK_V3_FINAL.opening.initialState },
  });

  assert.equal(outcome.ok, true);
  assert.equal(outcome.nextState.snack_delivered, true);
  assert.equal(outcome.nextState.affection, 43);
  assert.equal(outcome.systemEvents.length, 1);

  const ctx = buildTurnContext({
    work: WORK_V3_FINAL,
    history: [
      {
        id: "evt_1",
        sender: "system",
        content: outcome.systemEvents[0],
        pageId: "page_living_room",
        timestampLabel: "23:45",
        createdAt: new Date().toISOString(),
      },
    ],
    gameplayState: outcome.nextState,
    userMessage: "夜宵放客厅啦，顺便用一下你的免单券！",
  });

  assert.ok(ctx.systemPrompt.includes("微辣小龙虾拌面"));
  assert.ok(ctx.injectedLorebookIds.includes("lore_secret_coupon"));
  assert.ok(ctx.messages.some((m) => m.content.includes("[场景事件通知]")));
});
