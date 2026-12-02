# SceneDraft 系统架构说明

## 1. 核心数据模型与模块边界

系统将 **作品编辑器（Editor）**、**AI 修改助手（Agent）** 与 **玩家运行时（Player Runtime）** 解耦为三个边界清晰的域，通过一份共享的 Zod Schema（`src/lib/schema/work.ts`）与 SQLite 数据表进行隔离：

| 域 / 职责 | 持久化表 | 读写权限与数据边界 |
| :--- | :--- | :--- |
| **作品定义（草稿）** | `works`、`work_drafts` | 仅编辑器与 Agent Apply 链路可写；通过 `revision` 乐观锁保护并发一致性。 |
| **可玩版本（不可变快照）** | `work_versions` | **只追加、永不覆盖（Immutable Snapshot）**。任何编辑失败或后续改动都不会影响已发布版本的可玩性。 |
| **Agent 修改提案** | `agent_proposals` | 记录指令、`baseDraftRevision`、结构化 `PatchOperation[]` 与校验报告；必须经创作者确认且再次通过服务端校验后才写入草稿。 |
| **游玩会话与状态** | `play_sessions`、`session_messages` | 运行时按 `versionId` 只读加载作品快照，独立管理 `currentPageId`、游玩状态 `stateJson` 与消息/场景事件历史。 |
| **会话摘要** | `session_memories` | 每个会话的滚动摘要及最后处理的原始消息位置，与角色回复在同一事务中写入。 |
| **上下文审计追踪** | `session_turn_traces` | 记录每轮对话实际送入大模型的 `systemPrompt`、`messages`、游玩状态快照与每条世界书的命中/未命中原因。 |

### WorkDocument 关键建模
- **多布局页面（`pages`）**：使用判别联合类型（`layout: "dm_chat" | "interactive_scene"`），同一份文档同时驱动私信聊天界面和带 2D 百分比坐标热区（`hotspot.rect`）的场景界面。
- **动作与 UI 解耦（`actions`）**：所有状态变更、页面跳转、系统事件记录均声明在 `work.actions[actionId]` 中，UI 元素（按钮、热区、私信快捷入口）仅持有 `actionId` 引用。

---

## 2. 一次 AI 修改进入试玩的完整链路

```mermaid
sequenceDiagram
    actor Creator as 创作者 (Editor UI)
    participant AgentAPI as Agent Propose API
    participant Validator as Patch & Semantic Validator
    participant DB as SQLite (Drafts / Versions)
    participant Runtime as Player Runtime & LLM

    Creator->>AgentAPI: 1. 输入修改指令 (如: 按钮移到茶几热区)
    AgentAPI->>DB: 读取当前 work_drafts (revision = N)
    AgentAPI->>AgentAPI: 调用 LLM Structured Output 生成 PatchOperation[]
    AgentAPI->>Validator: 2. 预校验 (Zod + 引用完整性 + 乐观锁)
    Validator-->>Creator: 返回 Diff 预览、复用动作列表与校验报告

    Creator->>AgentAPI: 3. 审核后点击「应用并发布新版本」
    AgentAPI->>Validator: 4. 针对最新 DB 草稿二次校验
    alt 校验失败 (如 MISSING_ACTION_REF / STALE_DRAFT)
        Validator-->>Creator: 返回 409 + 错误码与恢复建议 (草稿与旧版本不变)
    else 校验通过
        AgentAPI->>DB: 更新 work_drafts (revision = N+1) 并插入不可变 work_versions
        AgentAPI-->>Creator: 返回新 versionId
    end

    Creator->>Runtime: 5. 打开 /play/[versionId] 试玩
    Runtime->>DB: 只读加载指定 version 快照，创建 play_session
    Runtime->>Runtime: 执行客厅热区动作 -> 更新 stateJson + 追加 system_event
    Runtime->>Runtime: 回到私信发消息 -> 评估 Lorebook -> 组装 Prompt 调用真实 LLM
    Runtime-->>Creator: 返回角色回复 + Context Inspector 审计追踪
```

---

## 3. 两个关键设计取舍

1. **结构化 DSL + 原子 Patch 协议，而非让 AI 直接重写整份 JSON 或前端代码**
   - **取舍**：牺牲了一定的“任意自由编写自定义 React 代码”的上限，换取了 **100% 可静态校验、可精确 Diff、可复用已有动作、失败可零污染拦截** 的确定性。
   - **收益**：第二轮将「放下夜宵」从按钮改为桌面热区时，Agent 只需输出 `remove_scene_element` + `upsert_scene_element`，天然复用 `action_put_midnight_snack`，不会破坏动作逻辑和状态定义。

2. **草稿可变（乐观锁）+ 发布版本不可变（Immutable Snapshot）双轨存储**
   - **取舍**：相比单表直接覆盖，多了一层 `work_drafts` 与 `work_versions` 的边界。
   - **收益**：正在试玩 `v1` 或 `v2` 的玩家会话永远不会被编辑器里的草稿改动或失败操作污染；同时评审可以随时切换试玩 `v1 / v2 / v3`，或将任意历史版本无损载入草稿继续迭代。

---

## 4. 扩展性示例：未来新增一个场景（如「深夜阳台」）需要改什么？

得益于数据驱动的多布局渲染与动作解耦设计，新增一个同类型互动场景 **无需修改前端渲染器、运行时引擎或数据库表结构**：

1. **数据层（通过编辑器或 Agent Patch 完成）**：
   - **页面**：在 `work.pages` 中新增一条 `layout: "interactive_scene"` 的页面（`id: "page_balcony"`，配置背景图与热区/按钮元素）。
   - **动作**：在 `work.actions` 中新增跳转动作（如 `action_go_balcony`、`action_back_to_living_room`）及场景交互动作（如 `action_watch_night_view`，修改 `stateSchema` 中的新变量并追加 `system_event`）。
   - **入口**：在客厅或私信页的 `elements` / `quickActions` 中增加指向 `action_go_balcony` 的入口。
2. **仅当需要全新页面布局类型时（如新增「直播间弹幕页 `live_stream`」）才需扩展代码**：
   - `src/lib/schema/work.ts`：在 `PageDefinitionSchema` 判别联合中增加 `LiveStreamPageSchema`。
   - `src/lib/engine/patch.ts`：按需补充新布局的引用完整性校验规则。
   - `src/components/mobile/MobileWorkPlayer.tsx`：新增对应的 `LiveStreamRenderer` 渲染分支。


## 长对话上下文

- 每轮保留当前输入、角色设定和当前场景状态。最多选取 18 条最近消息，并按整轮输入预算进一步限制长度。输入长度按 UTF-8 字节做跨模型保守估算。
- 有至少 8 条消息离开近期窗口时，按顺序取最多 12 条更新会话摘要。模型超时或不可用时，以原文摘录延续摘要进度。原始消息保留在数据库中。
- 从当前消息中分词，在同一会话的旧消息里按关键词匹配得分召回最多 4 条原文。近期消息、摘要和召回记录分别进入提示词。世界书继续独立按关键词和状态条件触发，匹配时按优先级在预算内注入。
- 验收视图能查看实际拼装的提示词。新建会话和切换版本使用各自的记忆记录。
