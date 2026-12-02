import { generateObject } from "ai";
import { getLanguageModel } from "../llm/client.ts";
import {
  type AgentProposalPayload,
  AgentProposalPayloadSchema,
  PatchOperationSchema,
} from "../schema/patch.ts";
import { type WorkDocument } from "../schema/work.ts";

const patchOperationNames = PatchOperationSchema.options.map((option) => option.shape.op.value).join("、");

export type SimulateFailureMode = "none" | "missing_action" | "stale_draft";

function buildSimulatedFailureProposal(
  doc: WorkDocument,
  mode: Exclude<SimulateFailureMode, "none">
): AgentProposalPayload {
  if (mode === "missing_action") {
    const livingRoom = doc.pages.find((p) => p.layout === "interactive_scene");
    if (livingRoom) {
      return {
        summary: "【错误演示】在客厅添加引用不存在动作的交互热区",
        reasoning:
          "故意引用一个未在 work.actions 中声明的动作 ID（action_nonexistent_order_takeout），以演示校验层如何拦截非法变更、阻断 Apply 并给出修复建议。",
        targetScope: [`pages.${livingRoom.id}.elements.el_broken_hotspot`],
        reusedActions: [],
        operations: [
          {
            op: "upsert_scene_element",
            pageId: livingRoom.id,
            element: {
              id: "el_broken_hotspot",
              kind: "hotspot",
              label: "点外卖（错误引用）",
              hint: "该热区引用了不存在的动作",
              actionId: "action_nonexistent_order_takeout",
              rect: { x: 10, y: 40, width: 28, height: 14 },
              pulse: true,
            },
          },
        ],
      };
    }

    const dmPage = doc.pages[0];
    return {
      summary: "【错误演示】在私信页添加引用不存在动作的快捷入口",
      reasoning:
        "故意引用一个未定义的动作 ID（action_nonexistent_door），验证引用完整性校验拦截与错误恢复。",
      targetScope: [`pages.${dmPage.id}.quickActions.qa_broken`],
      reusedActions: [],
      operations: [
        {
          op: "upsert_dm_quick_action",
          pageId: dmPage.id,
          quickAction: {
            id: "qa_broken",
            label: "打开神秘房间（错误引用）",
            actionId: "action_nonexistent_door",
            style: "pill",
          },
        },
      ],
    };
  }

  // stale_draft: generate a valid lorebook patch, caller will bind it to an outdated revision
  return {
    summary: "【并发冲突演示】基于过期草稿 revision 提出的修改提案",
    reasoning:
      "该提案故意绑定到旧的 baseDraftRevision，模拟草稿在审阅期间已被他人或手动编辑修改的场景，触发乐观锁拦截（STALE_DRAFT）。",
    targetScope: ["lorebook.lore_stale_demo"],
    reusedActions: [],
    operations: [
      {
        op: "upsert_lorebook_entry",
        entry: {
          id: "lore_stale_demo",
          title: "直播间禁言梗",
          content: "林小满直播间里有个老梗：谁提她昨天玩恐怖游戏尖叫破音，就会被房管禁言一分钟。",
          enabled: true,
          priority: 65,
          trigger: {
            mode: "keywords_any",
            keywords: ["恐怖游戏", "破音", "禁言"],
          },
          description: "提及恐怖游戏或破音时触发",
        },
      },
    ],
  };
}

function buildDeterministicFallbackProposal(
  doc: WorkDocument,
  instruction: string
): AgentProposalPayload | null {
  const text = instruction.toLowerCase();

  if (text.startsWith("演示草稿版本冲突")) {
    return buildSimulatedFailureProposal(doc, "stale_draft");
  }

  // Case 1: Local adjustment — move "放下夜宵" from button to table hotspot reusing existing action
  const existingSnackActionId = "action_put_midnight_snack";
  const livingRoom = doc.pages.find((p) => p.id === "page_living_room");
  const recoverMissingAction = text.startsWith("演示引用不存在动作");
  const canRecoverHotspot = recoverMissingAction &&
    livingRoom?.layout === "interactive_scene" && doc.actions[existingSnackActionId];
  if (canRecoverHotspot || (text.includes("放下夜宵") && /热区|桌面|茶几|移到/.test(text))) {
    if (livingRoom?.layout !== "interactive_scene" || !doc.actions[existingSnackActionId]) {
      return null;
    }
    const existingButton = livingRoom.elements.find(
      (el) => el.kind === "button" && el.actionId === existingSnackActionId
    );

    const ops: AgentProposalPayload["operations"] = [];
    if (existingButton) {
      ops.push({
        op: "remove_scene_element",
        pageId: livingRoom.id,
        elementId: existingButton.id,
      });
    }
    ops.push({
      op: "upsert_scene_element",
      pageId: livingRoom.id,
      element: {
        id: "el_put_snack_hotspot",
        kind: "hotspot",
        label: "放下夜宵",
        hint: "点击茶几桌面，放下刚买的小龙虾拌面和冰可乐",
        actionId: existingSnackActionId,
        rect: { x: 23, y: 68, width: 54, height: 15 },
        pulse: true,
      },
    });

    return {
      summary: "将客厅中的「放下夜宵」从底部按钮局部调整为茶几桌面热区（复用已有动作）",
      reasoning: `定位到场景页面 ${livingRoom.id}，移除原有按钮入口并在茶几区域 (x:24%, y:66%, 52%×18%) 新增热区元素，直接复用已有动作 ${existingSnackActionId}，无需改动动作逻辑与状态定义。`,
      targetScope: [`pages.${livingRoom.id}.elements`],
      reusedActions: [existingSnackActionId],
      operations: ops,
    };
  }

  // Case 2: Add living room scene + DM entry + put midnight snack action (as button first)
  if ((text.includes("客厅") && /新增|增加|添加/.test(text)) || recoverMissingAction) {
    const dmPage = doc.pages.find((p) => p.layout === "dm_chat");
    if (!dmPage) return null;
    return {
      summary: "新增可交互「深夜客厅」场景、私信进入入口及「放下夜宵」动作",
      reasoning:
        "在动作表中注册页面跳转动作（私信↔客厅）和「放下夜宵」状态更新动作；在私信页添加「去客厅看看」快捷入口；新增 interactive_scene 布局的客厅页面，初始以底部按钮形式提供「放下夜宵」交互。",
      targetScope: [
        "actions.action_go_living_room",
        "actions.action_back_to_dm",
        "actions.action_put_midnight_snack",
        `pages.${dmPage.id}.quickActions`,
        "pages.page_living_room",
      ],
      reusedActions: [],
      operations: [
        {
          op: "upsert_action",
          action: {
            id: "action_go_living_room",
            name: "去客厅看看",
            description: "从私信进入深夜客厅场景",
            effects: [
              { type: "navigate", targetPageId: "page_living_room" },
              { type: "toast", message: "已进入合租客厅" },
            ],
          },
        },
        {
          op: "upsert_action",
          action: {
            id: "action_back_to_dm",
            name: "回到私信",
            description: "从客厅返回林小满私信界面",
            effects: [{ type: "navigate", targetPageId: dmPage.id }],
          },
        },
        {
          op: "upsert_action",
          action: {
            id: "action_put_midnight_snack",
            name: "放下夜宵",
            description: "把热腾腾的微辣小龙虾拌面和冰可乐放到客厅茶几上",
            onceStateKey: "snack_delivered",
            completedLabel: "夜宵已经放在茶几上了",
            effects: [
              { type: "set_state", key: "snack_delivered", value: true },
              { type: "set_state", key: "snack_type", value: "微辣小龙虾拌面 + 冰可乐" },
              { type: "increment_state", key: "affection", delta: 8 },
              {
                type: "append_system_event",
                text: "你在客厅茶几上放好了热腾腾的「微辣小龙虾拌面 + 冰可乐」，香味顺着门缝飘进了林小满卧室。",
              },
              { type: "toast", message: "已放下夜宵！室友好感度 +8" },
            ],
          },
        },
        {
          op: "upsert_dm_quick_action",
          pageId: dmPage.id,
          quickAction: {
            id: "qa_enter_living_room",
            label: "去客厅看看",
            subtitle: "进入客厅场景",
            icon: "sofa",
            actionId: "action_go_living_room",
            style: "pill",
          },
        },
        {
          op: "upsert_page",
          page: {
            id: "page_living_room",
            title: "深夜客厅",
            layout: "interactive_scene",
            subtitle: "落地灯亮着暖黄的光，右侧卧室门缝漏出直播间的淡紫光。",
            backgroundImage: "/assets/scene-living-room.jpg",
            ambientTag: "23:44 · 合租客厅",
            elements: [
              {
                id: "el_badge_snack",
                kind: "status_badge",
                label: "茶几夜宵",
                stateKey: "snack_delivered",
                trueText: "已放好夜宵",
                falseText: "空茶几",
                position: "top_left",
              },
              {
                id: "el_put_snack_btn",
                kind: "button",
                label: "放下夜宵",
                description: "把小龙虾拌面和冰可乐放到茶几上",
                icon: "utensils",
                actionId: "action_put_midnight_snack",
                position: "bottom_bar",
                style: "primary",
              },
              {
                id: "el_back_to_dm",
                kind: "button",
                label: "回到私信",
                description: "返回与林小满的私信聊天",
                icon: "message-circle",
                actionId: "action_back_to_dm",
                position: "bottom_bar",
                style: "secondary",
              },
            ],
          },
        },
      ],
    };
  }

  if (!text.includes("免单券") || !text.includes("世界书")) return null;

  // Case 3: Add or update Lorebook entry
  return {
    summary: "新增独立世界书条目「直播间隐藏福利：室友专属免单券」并配置关键词触发条件",
    reasoning:
      "在 lorebook 数组中新增独立条目 lore_secret_coupon，设置 keywords_any 触发条件（免单券 / 满崽请客 / 十万粉 / 愿望），确保仅在玩家提及相关暗号时才注入模型上下文。",
    targetScope: ["lorebook.lore_secret_coupon"],
    reusedActions: [],
    operations: [
      {
        op: "upsert_lorebook_entry",
        entry: {
          id: "lore_secret_coupon",
          title: "直播间隐藏福利：室友专属免单券",
          content:
            "林小满上周直播破十万粉时喝了半罐果酒，借着酒劲手写了一张「室友专属夜宵免单券」塞在你门缝里，规定只要你说出暗号「满崽请客」或提起「免单券」，她就必须无条件答应你一个小愿望（或者帮你点一周外卖），但她清醒后其实一直有点害羞想装作忘了这件事。",
          enabled: true,
          priority: 90,
          trigger: {
            mode: "keywords_any",
            keywords: ["免单券", "满崽请客", "十万粉", "愿望"],
          },
          description: "玩家输入包含「免单券 / 满崽请客 / 十万粉 / 愿望」时触发注入",
        },
      },
    ],
  };
}

export async function generateAgentProposal(params: {
  doc: WorkDocument;
  instruction: string;
  simulateFailure?: SimulateFailureMode;
  demoWork?: boolean;
}): Promise<{
  payload: AgentProposalPayload;
  mode: "live_llm" | "local_rule_fallback" | "simulated_failure";
  modelUsed: string;
} | null> {
  const { doc, instruction, simulateFailure = "none", demoWork = false } = params;

  if (demoWork && simulateFailure !== "none") {
    return {
      payload: buildSimulatedFailureProposal(doc, simulateFailure),
      mode: "simulated_failure",
      modelUsed: "failure-simulator",
    };
  }

  const llm = getLanguageModel("agent");
  if (!llm) {
    const payload = demoWork ? buildDeterministicFallbackProposal(doc, instruction) : null;
    return payload && {
      payload,
      mode: "local_rule_fallback",
      modelUsed: "local-rule-fallback",
    };
  }

  const systemPrompt = [
    "你是「Agentic 互动作品编辑器」的 AI 修改助手。",
    "你的任务是根据当前作品的 JSON 定义和创作者指令，精准定位需要修改的对象，输出结构化的 PatchOperation 列表。",
    `operations 中的 op 必须使用以下名称之一：${patchOperationNames}。禁止使用通用 JSON Patch 操作，也不要把字段名拼进 op。`,
    `例如只修改角色名字时，operations 应为 [{"op":"update_character","patch":{"name":"新名字"}}]。`,
    "核心约束：",
    "1. 只输出最小必要变更（operations），不要重写无关部分。",
    "2. 如果创作者要求局部调整 UI 入口（例如把按钮改成桌面热区），必须复用 work.actions 中已有的 actionId，并将复用的 ID 列入 reusedActions，同时用 remove_scene_element 移除旧按钮、upsert_scene_element 添加热区。",
    ...(demoWork ? ["新增客厅场景时，使用 backgroundImage: '/assets/scene-living-room.jpg'。私信入口、放下夜宵、返回私信各绑定一个动作，首次定义放下夜宵动作时用 action_put_midnight_snack。已有动作可以复用，缺失的动作必须在同一提案里分别用 upsert_action 定义。"] : []),
    "3. 返回前逐项检查本提案新增或修改页面上的 actionId。每个 ID 都必须精确匹配当前 work.actions 的键或本提案的 upsert_action.action.id。所有 navigate.targetPageId 都必须指向已有页面或本提案新增的页面。",
    "4. 新增世界书条目时，必须定义清晰的 trigger.mode 和 trigger.keywords（若为关键词模式）。",
  ].join("\n");

  const userPrompt = [
    `【当前作品 JSON】\n${JSON.stringify(doc, null, 2)}`,
    `【创作者指令】\n${instruction}`,
  ].join("\n\n");

  try {
    const result = await generateObject({
      model: llm.model,
      // Send JSON mode to the provider and validate the full proposal locally.
      mode: "json",
      schema: AgentProposalPayloadSchema,
      system: systemPrompt,
      prompt: userPrompt,
    });

    return {
      payload: result.object,
      mode: "live_llm",
      modelUsed: llm.config.model,
    };
  } catch {
    const payload = demoWork ? buildDeterministicFallbackProposal(doc, instruction) : null;
    return payload && {
      payload,
      mode: "local_rule_fallback",
      modelUsed: `${llm.config.model} (fallback)`,
    };
  }
}
