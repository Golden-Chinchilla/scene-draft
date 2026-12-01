import { type WorkDocument } from "../lib/schema/work.ts";

export const DEFAULT_WORK_ID = "work_roommate_streamer";
export const VERSION_V1_ID = "ver_v1_initial";
export const VERSION_V2_ID = "ver_v2_ui_living_room";
export const VERSION_V3_ID = "ver_v3_final_lorebook";

/**
 * v1 初始版：仅包含与主播室友林小满的私信对话与基础世界设定
 */
export const WORK_V1_INITIAL: WorkDocument = {
  meta: {
    title: "我的合租室友是主播",
    subtitle: "深夜下播后的合租私信日常",
    theme: "都市合租 · 互动轻小说",
    description:
      "凌晨将近十二点，和你合租两居室的深夜杂谈/游戏主播「林小满」刚刚下播。隔着一扇房门，她发来了一条委屈巴巴的私信……",
  },
  character: {
    id: "char_lin_xiaoman",
    name: "林小满",
    handle: "@满崽今晚不熬夜",
    avatar: "/assets/avatar-linxiaoman.jpg",
    role: "合租室友 · 深夜人气杂谈/游戏主播",
    statusBadge: "刚下播 · 肚子饿",
    persona:
      "23岁，全职晚间主播，镜头前嘴甜会整活、私下是有点迷糊的宅女。刚连播了四个小时，嗓子有点干，饿得前胸贴后背但懒得出门。和你合租同一套两居室半年，关系熟络又带点互相拌嘴的默契。",
    speakingStyle:
      "口语化、自然、带一点撒娇和吐槽，偶尔用网络热词或颜文字，不用长篇大论，像真正在微信/私信里打字。",
    relationship: "合租半年的室友，平时互相帮拿快递、拼夜宵，彼此很熟悉但还保留一点微妙的暧昧感。",
  },
  opening: {
    initialPageId: "page_dm",
    initialState: {
      affection: 35,
      snack_delivered: false,
      snack_type: "未放夜宵",
      door_knocked: false,
    },
    messages: [
      {
        id: "open_msg_1",
        sender: "system",
        content: "23:42 · 隔壁房间传来收起麦克风支架的轻响，手机屏幕亮起一条新私信。",
        timestampLabel: "23:42",
      },
      {
        id: "open_msg_2",
        sender: "character",
        content: "救命！！终于下播了，今天连麦唱了三小时感觉灵魂出窍了……",
        timestampLabel: "23:42",
      },
      {
        id: "open_msg_3",
        sender: "character",
        content: "你在家嘛？我刚刚好像听到客厅有动静，你是不是偷偷买了夜宵没叫我 👀",
        timestampLabel: "23:43",
      },
    ],
  },
  stateSchema: [
    {
      key: "affection",
      label: "室友好感度",
      type: "number",
      defaultValue: 35,
      description: "林小满对你的好感与亲近度（0-100）",
    },
    {
      key: "snack_delivered",
      label: "夜宵已放在客厅",
      type: "boolean",
      defaultValue: false,
      description: "玩家是否已经在客厅茶几上放好了夜宵",
    },
    {
      key: "snack_type",
      label: "夜宵内容",
      type: "string",
      defaultValue: "未放夜宵",
      description: "放在客厅茶几上的夜宵具体内容",
    },
  ],
  actions: {},
  pages: [
    {
      id: "page_dm",
      title: "林小满 · 私信",
      layout: "dm_chat",
      headerSubtitle: "刚刚下播 · 卧室在线",
      theme: "im_dark",
      quickActions: [],
    },
  ],
  lorebook: [
    {
      id: "lore_apartment_rules",
      title: "合租公约与房租约定",
      content:
        "你们合租的这套两居室位于地铁口老小区顶楼，房租水电AA。两人签过一条搞笑的《合租公约》：谁在凌晨一点后外放声音超过50分贝，就要请对方喝一周的生椰拿铁。",
      enabled: true,
      priority: 40,
      trigger: {
        mode: "keywords_any",
        keywords: ["房租", "合租公约", "水电", "咖啡", "生椰拿铁"],
      },
      description: "当对话提及房租、合租公约或咖啡时触发",
    },
  ],
};

/**
 * v2 界面修改版：新增可交互客厅场景、私信→客厅入口、动作「放下夜宵」（已局部优化为茶几桌面热区）与返回私信
 */
export const WORK_V2_UI_MODIFIED: WorkDocument = {
  ...WORK_V1_INITIAL,
  actions: {
    action_go_living_room: {
      id: "action_go_living_room",
      name: "去客厅看看",
      description: "从私信界面切换到合租公寓的深夜客厅场景",
      effects: [
        { type: "navigate", targetPageId: "page_living_room" },
        { type: "toast", message: "已进入合租公寓客厅" },
      ],
    },
    action_back_to_dm: {
      id: "action_back_to_dm",
      name: "回到私信",
      description: "从客厅返回与林小满的私信聊天界面",
      effects: [{ type: "navigate", targetPageId: "page_dm" }],
    },
    action_put_midnight_snack: {
      id: "action_put_midnight_snack",
      name: "放下夜宵",
      description: "将刚买回来的微辣小龙虾拌面和冰可乐放在客厅木茶几上",
      onceStateKey: "snack_delivered",
      completedLabel: "夜宵已经稳稳放在茶几上了",
      effects: [
        { type: "set_state", key: "snack_delivered", value: true },
        { type: "set_state", key: "snack_type", value: "微辣小龙虾拌面 + 冰可乐" },
        { type: "increment_state", key: "affection", delta: 8 },
        {
          type: "append_system_event",
          text: "你在客厅的木茶几上放好了热腾腾的「微辣小龙虾拌面 + 冰可乐」，香味顺着虚掩的房门缝飘进了林小满的卧室。",
        },
        { type: "toast", message: "已把夜宵放到客厅茶几！好感度 +8" },
      ],
    },
  },
  pages: [
    {
      id: "page_dm",
      title: "林小满 · 私信",
      layout: "dm_chat",
      headerSubtitle: "刚刚下播 · 卧室在线",
      theme: "im_dark",
      quickActions: [
        {
          id: "qa_enter_living_room",
          label: "去客厅看看",
          subtitle: "切到客厅场景操作",
          icon: "sofa",
          actionId: "action_go_living_room",
          style: "pill",
        },
      ],
    },
    {
      id: "page_living_room",
      title: "深夜客厅",
      layout: "interactive_scene",
      subtitle: "落地灯亮着暖黄的光，右侧主卧门缝漏出一点直播间的淡紫霓虹。",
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
          id: "el_put_snack_hotspot",
          kind: "hotspot",
          label: "放下夜宵",
          hint: "点击茶几桌面，放上小龙虾拌面与冰可乐",
          actionId: "action_put_midnight_snack",
          rect: { x: 23, y: 68, width: 54, height: 15 },
          pulse: true,
        },
        {
          id: "el_back_to_dm",
          kind: "button",
          label: "回到私信",
          description: "回房间继续和林小满发消息",
          icon: "message-circle",
          actionId: "action_back_to_dm",
          position: "bottom_bar",
          style: "secondary",
        },
      ],
    },
  ],
};

/**
 * v3 最终版：在界面修改版基础上，新增一条带明确触发条件的独立世界书条目「直播间暗号：榜一免单券」
 */
export const WORK_V3_FINAL: WorkDocument = {
  ...WORK_V2_UI_MODIFIED,
  lorebook: [
    ...WORK_V2_UI_MODIFIED.lorebook,
    {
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
      description: "当玩家输入包含「免单券 / 满崽请客 / 十万粉 / 愿望」任意关键词时注入上下文",
    },
  ],
};
