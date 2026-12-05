import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import type { ReactNode } from "react";
import { DatabaseDiagram, PlayerDialogueDiagram } from "./MechanismDiagrams";
import { TopicNavigation } from "./TopicNavigation";
import styles from "./mechanisms.module.css";

export const metadata: Metadata = {
  title: "核心机制 · SceneDraft",
  description: "了解 SceneDraft 的创作、试玩、状态管理、模型上下文和数据持久化。",
};

const sections = [
  { id: "flows", title: "1. 两个核心调用链" },
  { id: "state", title: "2. 核心数据结构与状态管理" },
  { id: "prompts", title: "3. 三套 Prompt 及其组成部分" },
  { id: "database", title: "4. 九张数据库表" },
  { id: "summary", title: "核心机制总结" },
] as const;

function Section({ id, children }: { id: (typeof sections)[number]["id"]; children: ReactNode }) {
  return (
    <section id={id} className={styles.section} aria-labelledby={`${id}-title`}>
      <h2 id={`${id}-title`}>{sections.find((section) => section.id === id)?.title}</h2>
      {children}
    </section>
  );
}

function ReferenceTable({
  label,
  columns,
  rows,
}: {
  label: string;
  columns: readonly string[];
  rows: readonly (readonly ReactNode[])[];
}) {
  return (
    <table className={styles.table} aria-label={label}>
      <thead>
        <tr>{columns.map((column) => <th key={column} scope="col">{column}</th>)}</tr>
      </thead>
      <tbody>
        {rows.map(([heading, ...cells], index) => (
          <tr key={index}>
            <th scope="row">{heading}</th>
            {cells.map((cell, cellIndex) => <td key={cellIndex}>{cell}</td>)}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function Code({ children }: { children: string }) {
  return <pre className={styles.code}><code>{children}</code></pre>;
}

type Topic = "work-document" | "gameplay-definition" | "action-effects-definition" | "author-prompt" | "player-prompt" | "summary-prompt" | "database-relations" | "prompt-tables";

function TopicLink({ to, children }: { to: Topic; children: ReactNode }) {
  return <a href={`#${to}`} className={styles.topicLink}>{children}</a>;
}

export default function MechanismsPage() {
  return (
    <>
      <header className={styles.header}>
        <div className={styles.shell}>
          <Link href="/" className={styles.back}><ArrowLeft size={15} aria-hidden="true" /> 工作台</Link>
          <Link href="/submission">项目交付</Link>
        </div>
      </header>

      <main className={`${styles.shell} ${styles.main}`}>
        <TopicNavigation />
        <div className={styles.hero}>
          <h1>SceneDraft 核心机制整理</h1>
        </div>

        <div className={styles.layout}>
          <nav className={styles.contents} aria-label="本页目录">
            <h2>本页目录</h2>
            <ul>
              {sections.map(({ id, title }) => <li key={id}><a href={`#${id}`}>{title}</a></li>)}
            </ul>
          </nav>

          <div className={styles.article}>
            <Section id="flows">
              <h3>1.1 创作者：Agent 修改作品</h3>
              <Code>{`用户自然语言指令
    ↓
Agent Prompt（当前作品定义 + 用户指令 + 操作协议）
    ↓
LLM 生成结构化 Patch
    ↓
Zod 校验 + 业务校验 + Revision 校验
    ↓
agent_proposals（提案落库）
    ↓
前端展示 Diff，等待用户确认
    ↓
用户确认，后端再次校验
    ↓
Patch Engine 执行预定义修改逻辑
    ↓
work_drafts（更新作品定义）
    ↓
work_versions（发布新版本）`}</Code>
              <p>服务端先组装 <TopicLink to="author-prompt">创作 Agent Prompt</TopicLink>。第一次校验生成预览和差异，并保存提案。确认时会对最新草稿重新校验和应用，选择发布时才新增版本。</p>
              <h3>1.2 玩家：游戏交互与 AI 对话</h3>
              <PlayerDialogueDiagram />
              <p>场景交互由运行时执行 <TopicLink to="action-effects-definition">Action 和 Effect</TopicLink>，并写入 <TopicLink to="gameplay-definition">Gameplay State</TopicLink>。玩家发送私信时，更新后的状态和相关事件进入下一轮 <TopicLink to="player-prompt">玩家角色 Prompt</TopicLink>。</p>
            </Section>

            <Section id="state">
              <h3>2.1 核心业务数据结构（持久化）</h3>
              <ReferenceTable label="2.1 核心业务数据结构（持久化）" columns={["数据结构", "职责", "后端持久化位置"]} rows={[
                [<TopicLink key="work-document" to="work-document"><code>WorkDocument</code></TopicLink>, "作品定义", <><code>work_drafts</code> / <code>work_versions</code></>],
                [<TopicLink key="gameplay-definition" to="gameplay-definition"><code>Gameplay State</code></TopicLink>, "实时游戏状态", <><code>play_sessions.state_json</code></>],
                [<><code>Session Messages</code></>, "聊天记录、场景事件", <><code>session_messages</code></>],
                [<TopicLink key="summary-prompt" to="summary-prompt"><code>Session Memory</code></TopicLink>, "历史滚动摘要", <><code>session_memories</code></>],
                [<TopicLink key="author-prompt" to="author-prompt"><code>Agent Proposal</code></TopicLink>, "AI 生成的 Patch 提案", <><code>agent_proposals</code></>],
              ]} />
              <p>这些数据主要由后端数据库持久化，前端根据需要维护其 React State 副本。</p>
              <h4 id="work-document" className={styles.topicTarget}>WorkDocument 结构</h4>
              <Code>{`type WorkDocument = {
  meta: WorkMeta;               // 作品信息
  character: Character;         // 角色设定
  opening: Opening;             // 开场消息、初始状态
  stateSchema: StateVariable[]; // 游戏状态定义
  actions: Record<string, ActionDefinition>; // 动作
  pages: PageDefinition[];      // 页面及交互元素
  lorebook: LorebookEntry[];     // 世界书
};`}</Code>
              <h3>2.2 前端临时状态（非持久化）</h3>
              <ReferenceTable label="2.2 前端临时状态（非持久化）" columns={["状态", "职责"]} rows={[
                [<><code>ObjectEditor.draft</code></>, <>表单内尚未保存的修改。保存成功后更新编辑器的 <code>doc</code>。</>],
                [<><code>previewState</code></>, "编辑器预览游戏状态"],
                [<><code>previewPageId</code></>, "编辑器预览页面"],
                [<><code>previewMessages</code></>, "编辑器预览消息"],
                [<><code>selectedTarget</code></>, "编辑器当前选中对象"],
                [<><code>input</code> / <code>instruction</code></>, "尚未提交的用户输入"],
                [<><code>loading</code> / <code>proposing</code> 等</>, "网络请求过程状态"],
                ["Tab、面板开关等", "UI 状态"],
              ]} />
              <h3>2.3 状态管理原则</h3>
              <p><strong>Definition State（作品定义）</strong></p>
              <p>描述游戏是什么、有哪些规则。创作者 / Agent 修改 → 持久化。</p>
              <p><strong>Runtime State（运行时状态）</strong></p>
              <p>描述玩家做了什么、当前处于什么状态。玩家 Action 修改 → 持久化。</p>
              <p><strong>UI State（界面状态）</strong></p>
              <p>描述界面当前如何展示、用户正在操作什么。React State 管理 → 通常不持久化。</p>
              <details id="gameplay" className={styles.explainer}>
                <summary>2.4 Gameplay State 数据结构</summary>
                <div className={styles.explainerBody}>
                  <p id="gameplay-definition" className={styles.topicTarget}>Gameplay State 本质上是一个键值对对象。</p>
                  <h4>类型定义</h4>
                  <Code>{`type StateValue = string | number | boolean;

type GameplayState = Record<string, StateValue>;`}</Code>
                  <h4>数据示例</h4>
                  <Code>{`const gameplayState = {
  snack_delivered: true,
  snack_type: "小龙虾拌面",

  // 以下为扩展示例
  affection: 80,
  door_opened: false,
};`}</Code>
                  <p className={styles.source}>以上是简化数据。交付作品从好感度 35 开始，点击茶几后变成 43。</p>
                  <h4>状态定义与实际状态的区别</h4>
                  <ReferenceTable label="状态定义与实际状态的区别" columns={["对比维度", "State Schema", "Gameplay State"]} rows={[
                    ["本质", "状态变量的定义", "状态变量的实际值"],
                    ["所属", "WorkDocument", "PlaySession"],
                    ["修改者", "创作者 / Agent", "玩家交互"],
                    ["数据库", <><code>work_versions</code></>, <><code>play_sessions</code></>],
                  ]} />
                  <Code>{`// State Schema：定义变量
{
  key: "snack_delivered",
  label: "是否送达夜宵",
  type: "boolean",
  defaultValue: false
}

// Gameplay State：记录实际值
{
  snack_delivered: true
}`}</Code>
                  <h4>状态变更机制</h4>
                  <Code>{`// Action 中预定义的 Effect
{
  type: "set_state",
  key: "snack_delivered",
  value: true
}`}</Code>
                  <Code>{`玩家点击 UI
    ↓
Action → Effect
    ↓
Runtime Engine 修改 Gameplay State
    ↓
play_sessions.state_json
    ↓
下一轮 Prompt
    ↓
影响 AI 回复`}</Code>
                  <details id="action-effects" className={styles.explainer}>
                    <summary>展开了解 Action 和 Effect</summary>
                    <div className={styles.explainerBody}>
                      <p id="action-effects-definition" className={styles.topicTarget}><strong>Action 定义玩家要做什么，Effect 定义这次操作要执行哪些步骤。</strong> 作者或 Agent 可以在 <TopicLink to="work-document"><code>WorkDocument.actions</code></TopicLink> 中新增动作。每个动作的 <code>effects</code> 数组使用开发者预定义的效果类型，由运行引擎逐项执行。</p>

                      <h4>「放下夜宵」的动作配置节选</h4>
                      <Code>{`{
  id: "action_put_midnight_snack",
  name: "放下夜宵",
  effects: [
    { type: "set_state", key: "snack_delivered", value: true },
    { type: "increment_state", key: "affection", delta: 8 },
    { type: "append_system_event", text: "你把夜宵放在茶几上。" },
    { type: "toast", message: "已把夜宵放到客厅茶几！好感度 +8" },
  ],
}`}</Code>
                      <p className={styles.source}>使用项目里的动作 ID，省略了其他配置，场景事件文案作了简化。</p>

                      <h4>项目支持的五种 Effect</h4>
                      <ReferenceTable label="五种动作效果" columns={["Effect 类型", "执行逻辑"]} rows={[
                        [<code key="set_state">set_state</code>, "给一个游玩状态赋值，例如把夜宵标记为已放好。"],
                        [<code key="increment_state">increment_state</code>, "给数值状态加上 delta，负数会减少数值。"],
                        [<code key="navigate">navigate</code>, "切换到目标页面。"],
                        [<code key="append_system_event">append_system_event</code>, "追加场景事件，正式试玩中保存到 session_messages。"],
                        [<code key="toast">toast</code>, "把操作提示返回给前端显示。"],
                      ]} />

                      <h4>点击后怎么执行</h4>
                      <p>玩家点茶几 → 前端提交 <code>actionId</code> → 服务端从试玩版本找到 Action → <code>executeWorkAction()</code> 按顺序执行 Effects → 保存页面、状态或事件，并把结果返回界面。</p>
                    </div>
                  </details>
                </div>
              </details>
            </Section>

            <Section id="prompts">
              <h3 id="author-prompt" className={styles.topicTarget}>3.1 创作 Agent Prompt</h3>
              <p><strong>触发时机</strong> 创作者提交自然语言修改指令。</p>
              <ReferenceTable label="3.1 创作 Agent Prompt" columns={["组成部分", "数据来源"]} rows={[
                ["Role（角色职责）", "代码预定义。定义助手的职责与修改范围。"],
                ["Operation Protocol（Patch 操作协议）", <>代码预定义。允许的操作、字段与类型由 <code>PatchOperationSchema</code> 定义。</>],
                ["Constraints（操作约束）", "代码预定义。只做必要改动、复用已有动作、保持页面和动作引用有效。"],
                [<TopicLink key="work-document" to="work-document">WorkDocument（完整作品定义）</TopicLink>, <><code>work_drafts.document_json</code>。读取当前草稿的完整作品定义。</>],
                ["User Instruction（用户指令）", <>前端输入。作者提交的自然语言 <code>instruction</code>。</>],
              ]} />
              <p><strong>模型调用</strong> <code>generateObject()</code></p>
              <p><strong>输出</strong> 结构化 Agent Proposal，其中包含 <code>PatchOperation[]</code>。</p>
              <p><strong>源码</strong> <code>src/lib/engine/agent.ts</code></p>
              <h3 id="player-prompt" className={styles.topicTarget}>3.2 玩家角色 Prompt</h3>
              <p><strong>触发时机</strong> 玩家向 AI 角色发送聊天消息。</p>
              <p>模型收到的是组装后的系统提示词和消息数组。下表列出了组装所用的数据及其来源。</p>
              <ReferenceTable label="3.2 玩家角色 Prompt" columns={["组成部分", "数据来源"]} rows={[
                [<TopicLink key="work-document" to="work-document">WorkDocument（发布版作品定义）</TopicLink>, <>从 <code>work_versions.document_json</code> 读取整份作品，供后端提取标题、角色设定、状态定义和本轮适用的世界书。</>],
                ["Role（角色职责）", <>代码预定义的角色模板，加上 <code>work_versions.document_json</code> 中的 <code>meta.title</code>、<code>character.name</code> 和 <code>character.role</code>。</>],
                ["Constraints（回复约束）", "代码预定义。规定回复风格、长度及如何使用状态和历史。"],
                ["Character Persona（角色人设、风格、关系）", <><code>work_versions.document_json</code> 中的 <code>character.persona</code>、<code>character.speakingStyle</code> 和 <code>character.relationship</code>。</>],
                [<TopicLink key="gameplay-definition" to="gameplay-definition">Gameplay State（实时游戏状态）</TopicLink>, <><code>play_sessions.state_json</code> 提供实际值。名称、默认值和说明来自发布版的 <code>stateSchema</code>。</>],
                ["Lorebook（本轮命中的世界书）", <><code>work_versions.document_json</code> 中的 <code>lorebook[]</code>。代码按本轮输入和当前状态判定，放入预算的是命中条目的 <code>title</code> 与 <code>content</code>。</>],
                [<TopicLink key="summary-prompt" to="summary-prompt">Rolling Summary（滚动摘要）</TopicLink>, <><code>session_memories.summary</code>。</>],
                ["History Recall（历史消息召回）", <><code>session_messages.content</code> 与 <code>sender</code>。按本轮输入找相关的旧消息并截取片段。</>],
                ["Recent Messages（近期消息、场景事件）", <><code>session_messages.content</code> 与 <code>sender</code>。由代码选择近期消息，并给系统事件加上场景事件标记。</>],
                ["User Input（本轮输入）", <>前端输入。消息接口收到的 <code>content</code> 追加在消息数组末尾。</>],
              ]} />
              <p><strong>实际模型输入结构</strong></p>
              <Code>{`LLM Input
├── System Prompt
│   ├── Role
│   ├── Character Persona
│   ├── Gameplay State
│   ├── Constraints
│   ├── Lorebook
│   ├── Rolling Summary
│   └── History Recall
│
└── Messages
    ├── Recent Messages
    └── User Input`}</Code>
              <p><strong>模型调用</strong> <code>generateText()</code></p>
              <p><strong>输出</strong> AI 角色的自然语言回复。</p>
              <p><strong>源码</strong> <code>src/lib/engine/runtime.ts</code> 负责组装，试玩消息接口负责调用模型。</p>
              <p><TopicLink to="prompt-tables">查看提供玩家 Prompt 数据的四张表</TopicLink></p>
              <h3 id="summary-prompt" className={styles.topicTarget}>3.3 历史摘要 Prompt</h3>
              <p><strong>触发时机</strong> 玩家发送消息时，检测到至少 8 条尚未摘要的消息离开近期上下文窗口。</p>
              <ReferenceTable label="3.3 历史摘要 Prompt" columns={["组成部分", "数据来源"]} rows={[
                ["System Instruction（摘要规则）", "代码预定义。规定要保留的事实、事件、关系与承诺。"],
                ["Previous Summary（旧摘要）", <><code>session_memories.summary</code>。</>],
                ["Expired Messages（待压缩的旧消息）", <><code>session_messages.content</code> 与 <code>sender</code>。摘要进度保存在 <code>session_memories.last_message_at</code> 和 <code>last_message_id</code>。</>],
              ]} />
              <p><strong>模型调用</strong> <code>generateText()</code></p>
              <p><strong>输出</strong> 新的滚动摘要，供本轮及后续 <TopicLink to="player-prompt">玩家角色 Prompt</TopicLink> 使用。</p>
              <p><strong>源码</strong> <code>src/lib/llm/conversation-summary.ts</code></p>
              <h3>三套 Prompt 汇总</h3>
              <ReferenceTable label="三套 Prompt 汇总" columns={["Prompt", "触发时机", "输出"]} rows={[
                ["创作 Agent", "用户要求修改作品", "Patch 提案"],
                ["玩家角色", "玩家发送聊天消息", "角色回复"],
                ["历史摘要", "未摘要的过期消息达到阈值", "新的历史摘要"],
              ]} />
              <p>三套 Prompt 均在后端组装。创作 Agent 每次请求生成一份提案，等待作者确认后应用。</p>
            </Section>

            <Section id="database">
              <p>按照业务职责划分为两类：<strong>作品定义与创作数据、玩家运行时数据。</strong></p>
              <h3>4.1 作品定义与创作数据（5 张）</h3>
              <ReferenceTable label="4.1 作品定义与创作数据（5 张）" columns={["数据库表", "职责"]} rows={[
                [<><code>works</code></>, "作品基本信息"],
                [<><code>work_owners</code></>, "作品所有权"],
                [<><code>work_drafts</code></>, "当前可编辑的作品定义"],
                [<><code>work_versions</code></>, "已发布的不可变作品快照"],
                [<><code>agent_proposals</code></>, "Agent 生成的 Patch、校验结果、提案状态"],
              ]} />
              <h3>4.2 玩家运行时数据（4 张）</h3>
              <ReferenceTable label="4.2 玩家运行时数据（4 张）" columns={["数据库表", "职责"]} rows={[
                [<><code>play_sessions</code></>, <>玩家会话、当前页面和 <TopicLink to="gameplay-definition">Gameplay State</TopicLink>。</>],
                [<><code>session_messages</code></>, "完整聊天记录及场景事件"],
                [<><code>session_memories</code></>, "滚动摘要及摘要进度"],
                [<><code>session_turn_traces</code></>, "每轮 Prompt、模型调用、世界书匹配等审计信息"],
              ]} />
              <h3 id="database-relations" className={styles.topicTarget}>4.3 数据库表关系</h3>
              <DatabaseDiagram />
              <h3 id="prompt-tables" className={styles.topicTarget}>4.4 最终汇入玩家 Prompt 的四张表</h3>
              <ReferenceTable label="4.4 最终汇入玩家 Prompt 的四张表" columns={["表", "提取内容"]} rows={[
                [<><code>work_versions</code></>, "作品设定、角色人设、世界书"],
                [<><code>play_sessions</code></>, "Gameplay State"],
                [<><code>session_messages</code></>, "近期历史、旧消息召回"],
                [<><code>session_memories</code></>, "滚动摘要"],
              ]} />
              <p>这四张表构成玩家 AI 对话的核心持久化数据源。</p>
            </Section>

            <Section id="summary">
              <p>整个项目可以归纳为以下四个机制：</p>
              <ul className={styles.summaryList}>
                <li><strong>Agent 机制：</strong> 自然语言 → Patch → 校验 → 修改作品定义。</li>
                <li><strong>Runtime 机制：</strong> UI 交互 → <TopicLink to="action-effects-definition">Action 和 Effect</TopicLink> → 修改游戏状态。</li>
                <li><strong>Context 机制：</strong> 作品定义 + 实时状态 + 历史记忆 + 用户输入 → <TopicLink to="player-prompt">玩家角色 Prompt</TopicLink>。</li>
                <li><strong>Persistence 机制：</strong> 草稿与版本隔离、会话状态持久化、多表事务。<TopicLink to="database-relations">查看数据库关系</TopicLink></li>
              </ul>
              <p>以上根据此前读取的项目源码整理，数据示例有所简化，数据库表的两类划分是按照业务职责进行的逻辑归类。</p>
            </Section>
          </div>
        </div>
      </main>
    </>
  );
}
