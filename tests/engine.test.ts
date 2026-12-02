import test from "node:test";
import assert from "node:assert/strict";
import { WORK_V1_INITIAL, WORK_V2_UI_MODIFIED, WORK_V3_FINAL } from "../src/db/seed-data.ts";
import { validateAndPreviewPatch, validateWorkDocument } from "../src/lib/engine/patch.ts";
import { generateAgentProposal } from "../src/lib/engine/agent.ts";
import { createWorkDocument } from "../src/lib/engine/create-work.ts";
import { evaluateLorebook } from "../src/lib/engine/lorebook.ts";
import { buildTurnContext, executeWorkAction, getInitialWorkState, type SessionMessageRecord } from "../src/lib/engine/runtime.ts";
import { budgetUnits, fallbackSummary, INPUT_BUDGET, MAX_PLAYER_INPUT, recallTerms, SUMMARY_BUDGET } from "../src/lib/engine/conversation-memory.ts";

test("Agent requests JSON mode and validates proposals locally", async (t) => {
  const proposal = {
    summary: "修改角色名",
    reasoning: "只修改指定字段",
    targetScope: ["character.name"],
    operations: [{ op: "update_character", patch: { name: "小雅" } }],
  };
  const modelEnv = {
    LLM_API_KEY: "test-key",
    LLM_BASE_URL: "https://test.invalid/v1",
    AGENT_MODEL: "openai/gpt-4o-mini",
  };
  for (const [name, value] of Object.entries(modelEnv)) {
    const previous = process.env[name];
    process.env[name] = value;
    t.after(() => {
      if (previous === undefined) delete process.env[name];
      else process.env[name] = previous;
    });
  }

  const requests: unknown[] = [];
  const responses = [proposal, { ...proposal, operations: [] }];
  t.mock.method(globalThis, "fetch", async (url: string, request: RequestInit) => {
    const body = JSON.parse(request.body as string);
    requests.push({
      url,
      authorization: new Headers(request.headers).get("authorization"),
      model: body.model,
      format: body.response_format,
    });
    return Response.json({
      id: "test-proposal",
      created: 0,
      model: "openai/gpt-4o-mini",
      choices: [{
        index: 0,
        finish_reason: "stop",
        message: { role: "assistant", content: JSON.stringify(responses.shift()) },
      }],
    });
  });

  const input = {
    doc: WORK_V1_INITIAL,
    instruction: "将角色名字改成小雅",
  };
  const valid = await generateAgentProposal(input);
  const invalid = await generateAgentProposal(input);

  assert.equal(requests.length, 2);
  for (const request of requests) {
    assert.deepEqual(request, {
      url: "https://test.invalid/v1/chat/completions",
      authorization: "Bearer test-key",
      model: "openai/gpt-4o-mini",
      format: { type: "json_object" },
    });
  }
  assert.equal(valid?.mode, "live_llm");
  assert.deepEqual(valid.payload.operations, proposal.operations);
  assert.deepEqual(valid.payload.reusedActions, []);
  assert.equal(invalid, null);
});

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


test("Long conversations include bounded recent history, summaries, and relevant original excerpts", () => {
  const history: SessionMessageRecord[] = Array.from({ length: 24 }, (_, index) => ({
    id: `history_${index}`,
    sender: index % 2 ? "character" : "player",
    content: index === 0 ? "很长的铺垫".repeat(1000) + "紫色雨伞的编号是 A17。" : `聊天 ${index}`,
    pageId: "page_dm",
    timestampLabel: "23:45",
    createdAt: new Date(index).toISOString(),
  }));
  const userMessage = "你还记得之前那把紫色雨伞吗？顺便问一下免单券。";
  assert.ok(recallTerms(userMessage).includes("雨伞"));
  const result = buildTurnContext({
    work: WORK_V3_FINAL,
    history,
    recalled: [history[0], history.at(-1)!],
    summary: "玩家说下周要搬家。",
    gameplayState: getInitialWorkState(WORK_V3_FINAL),
    userMessage,
  });
  assert.equal(result.historyTurnCount, 18);
  assert.equal(result.messages.at(-1)?.content, userMessage);
  assert.deepEqual(result.recalledMessageIds, ["history_0"]);
  assert.match(result.systemPrompt, /玩家说下周要搬家/);
  assert.match(result.systemPrompt, /紫色雨伞的编号是 A17/);
  assert.ok(!result.messages.some(({ content }) => content.includes("很长的铺垫")));
  assert.ok(result.injectedLorebookIds.includes("lore_secret_coupon"));
});

test("Long user messages and oversized lorebook content respect the input budget", () => {
  const work = structuredClone(WORK_V3_FINAL);
  work.character.persona = "人设".repeat(10_000);
  work.lorebook[0].content = "世界书".repeat(10_000);
  const input = {
    work,
    history: [],
    summary: "摘要".repeat(10_000),
    gameplayState: getInitialWorkState(work),
    userMessage: "房租" + "字".repeat(Math.floor((MAX_PLAYER_INPUT - 6) / 3)),
  };
  const result = buildTurnContext(input);
  assert.ok(result.inputUnits <= INPUT_BUDGET);
  assert.equal(result.messages.at(-1)?.content, input.userMessage);
  assert.ok(result.lorebookEvaluations.some((entry) => entry.entryId === work.lorebook[0].id && entry.matched));
  assert.ok(!result.injectedLorebookIds.includes(work.lorebook[0].id));
  assert.throws(() => buildTurnContext({ ...input, userMessage: input.userMessage + "字" }), RangeError);
});

test("Summary fallback preserves excerpts within the summary budget", () => {
  const batch: SessionMessageRecord[] = Array.from({ length: 12 }, (_, index) => ({
    id: String(index), sender: "player", content: `约定 ${index}。 ` + "对话".repeat(200),
    pageId: "page_dm", timestampLabel: "23:45", createdAt: new Date(index).toISOString(),
  }));
  const summary = fallbackSummary("先前的约定", batch);
  assert.ok(budgetUnits(summary) <= SUMMARY_BUDGET);
  assert.match(summary, /先前的约定/);
  assert.match(summary, /约定 0/);
  assert.match(summary, /约定 11/);
});


test("New works use their own description as the opening, independent of the sample", () => {
  const description = "末班车开走后，许照在失物招领处找到一把写着玩家名字的红伞。";
  const doc = createWorkDocument({ title: "凌晨三点的失物招领处", description, characterName: "许照" });
  assert.ok(validateWorkDocument(doc).document);
  assert.equal(doc.character.name, "许照");
  assert.equal(doc.character.avatar, "");
  assert.equal(doc.pages[0].title, "许照 · 私信");
  assert.deepEqual(doc.opening.messages.map((message) => message.content), [description]);
  assert.deepEqual(doc.lorebook, []);
  assert.deepEqual(getInitialWorkState(doc), {});
  const turn = buildTurnContext({ work: doc, history: [], gameplayState: {}, userMessage: "红伞是谁送来的？" });
  assert.ok(turn.systemPrompt.includes(description));
  assert.doesNotMatch(JSON.stringify(doc), /下播|林小满|合租|房租/);
});

test("A title alone is enough to create a valid independent starter", () => {
  const doc = createWorkDocument({ title: "我的新故事" });
  assert.ok(validateWorkDocument(doc).document);
  assert.equal(doc.character.name, "主角");
  assert.equal(doc.opening.messages[0].sender, "character");
  assert.equal(doc.pages[0].id, doc.opening.initialPageId);
});
