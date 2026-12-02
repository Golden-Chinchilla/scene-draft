# SceneDraft · Agentic 互动作品编辑器

基于 **Next.js (App Router) + TypeScript + Zod + SQLite (Drizzle / libSQL) + Vercel AI SDK** 实现的「Agentic 作品编辑器 + 玩家运行时」全栈原型。内置演示作品 **《我的合租室友是主播》** 的三个完整版本（初始版 / 界面修改版 / 最终版）。

## 快速启动

```bash
# 1. 安装依赖
pnpm install

# 2. 配置服务端环境变量（可选，缺少 Key 时使用本地演示回复和预设提案）
cp .env.example .env.local
# 在 .env.local 中填入 LLM_API_KEY、LLM_BASE_URL、LLM_MODEL

# 3. 运行核心引擎单元测试（校验 / 世界书 / 状态流转）
pnpm test

# 4. 启动开发服务器（首次访问会自动建表并初始化 v1 / v2 / v3 演示数据）
pnpm dev
```

打开浏览器访问 `http://localhost:3000`（手机端全屏试玩，桌面端居中展示故事）。

## 模型配置方式

访客打开公开 Demo 即可试玩。故事对话与 AI 修改提案统一使用项目的服务端模型配置，验收视图也沿用这套配置。

本地通过 `.env.local` 设置 `LLM_API_KEY`、`LLM_BASE_URL`、`LLM_MODEL`，修改提案可用 `AGENT_MODEL` 单独指定模型。现有 Vercel AI Gateway 接入也支持通过服务端的 `AI_GATEWAY_API_KEY` 读取密钥。

## 验收与试玩步骤

默认页面展示创作和试玩功能。用 `?review=1` 打开验收视图可以看到测试指令、故障演示和模型上下文。该参数仅切换界面显示。

### 1. 直接试玩三个预置版本
在首页展开「发布历史」可试玩三个预置版本：
- **初始版 (`v1`)**：`/play/ver_v1_initial` — 纯私信对话，与林小满聊天。
- **界面修改版 (`v2`)**：`/play/ver_v2_ui_living_room` — 私信页出现「去客厅看看」入口，进入 375px 手机宽度的客厅场景，点击茶几热区完成「放下夜宵」，回到私信后林小满感知到最新游玩状态。
- **最终版 (`v3`)**：`/play/ver_v3_final_lorebook?review=1` — 同时体验客厅交互 + 独立条件世界书条目「直播间隐藏福利：室友专属免单券」。
  - 在左侧点击 **世界书【未命中】测试** 与 **世界书【命中】测试**，在右侧 **本轮上下文与世界书命中验证** 面板中可展开查看每条世界书的命中原因及实际送入模型的完整 `System Prompt` 与 `Messages`。

### 2. 在编辑器中重跑 Agentic 修改与失败恢复流程
进入 `/editor/work_roommate_streamer?review=1`：
1. 在左侧「发布历史」中点击 `v1 · 初始版` 的 **载入草稿**（历史版本保持不可变）。
2. 在右侧 **AI 修改助手** 依次点击：
   - **1. 新增客厅界面** → 审阅 Diff 与校验结果 → **应用并发布新版本**。
   - **2. 局部改为桌面热区** → 观察提案中标注「复用已有动作 `action_put_midnight_snack`」→ 应用并发布。
   - **3. 新增条件世界书** → 应用并发布。
3. **失败拦截与恢复演示**：
   - 点击 **模拟失败：缺失动作引用** 或 **模拟失败：草稿版本冲突** → 点击 **尝试应用（演示拦截）**，观察后端返回 `409 Conflict`、具体错误码与恢复建议，且草稿与历史可玩版本完好无损 → 点击 **重新生成提案** 恢复合法提案。
4. **继续编辑作品**：点击左侧的页面、互动动作、角色或世界书条目，用中间的表单修改并保存草稿。切换到「手机预览」可以检查修改后的互动。

## 部署到 Cloudflare Workers

使用已登录 Cloudflare 的 Wrangler 运行 `pnpm deploy:cloudflare`。也可以先运行 `pnpm preview:cloudflare`，在本地的 Workers 运行时中验证。

线上作品、草稿和试玩会话保存在 Cloudflare 的 SQLite Durable Object 中。首次访问会初始化三个演示版本。部署使用独立构建目录，线上会从内置演示数据开始。线上使用 [Cloudflare Worker Secret](https://developers.cloudflare.com/workers/configuration/secrets/) 保存项目已有的 `LLM_API_KEY`。可在 Cloudflare 控制台配置，或运行 `pnpm exec wrangler secret put LLM_API_KEY` 后输入密钥。自定义模型和接口地址通过 Worker 的服务端变量配置。

## 架构文档

详见 [docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md)。
