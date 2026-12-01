import Link from "next/link";
import { desc } from "drizzle-orm";
import {
  ArrowRight,
  BookOpen,
  Bot,
  Layers,
  Play,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { db, ensureDbReady } from "@/db";
import { works, workVersions } from "@/db/schema";
import { resolveLlmConfig } from "@/lib/llm/client";
import { CreateWorkButton } from "@/components/home/CreateWorkButton";
import { LlmSettingsButton } from "@/components/shared/LlmSettingsBar";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  await ensureDbReady();
  const allWorks = await db.select().from(works).orderBy(desc(works.updatedAt));
  const allVersions = await db
    .select()
    .from(workVersions)
    .orderBy(workVersions.versionNumber);

  const llmConfig = resolveLlmConfig();

  return (
    <div className="min-h-screen bg-[#0a0b10]">
      {/* Header */}
      <header className="border-b border-zinc-800/80 bg-zinc-950/80 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-violet-600/20 text-violet-400 ring-1 ring-violet-500/40">
              <Sparkles className="h-4 w-4" />
            </div>
            <div>
              <div className="text-sm font-bold tracking-tight text-zinc-100">
                SceneDraft Studio
              </div>
              <div className="text-[11px] text-zinc-400">
                Agentic 互动作品编辑器 · 玩家运行时与世界书引擎
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <LlmSettingsButton
              serverConfigured={llmConfig.configured}
              serverModel={llmConfig.model}
            />
            <CreateWorkButton />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-8 px-6 py-10">
        {/* Hero */}
        <section className="rounded-3xl border border-zinc-800/80 bg-gradient-to-br from-violet-950/35 via-zinc-950 to-zinc-950 p-7">
          <div className="max-w-3xl space-y-3">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-violet-500/30 bg-violet-500/10 px-3 py-1 text-[11px] font-medium text-violet-300">
              全栈架构实作 · 创作 → Agent 提案校验 → 不可变版本 → 移动端运行时
            </span>
            <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
              用结构化 Schema 与 Agentic 编辑链路，构建可交互的 AI 叙事作品
            </h1>
            <p className="text-sm leading-relaxed text-zinc-400">
              已内置演示作品《我的合租室友是主播》的三个完整版本（初始版 / 界面修改版 / 最终版）。您可以直接试玩对比三个版本，也可以进入编辑器体验
              AI 助手修改界面、复用动作改为茶几热区、条件世界书注入与失败恢复。
            </p>
          </div>

          <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="rounded-2xl border border-zinc-800/80 bg-zinc-900/40 p-4">
              <Layers className="mb-2 h-4 w-4 text-violet-400" />
              <div className="text-xs font-semibold text-zinc-100">
                一份数据 · 多形态渲染
              </div>
              <p className="mt-1 text-[11px] leading-relaxed text-zinc-400">
                同一份 WorkDocument 驱动私信 IM 页与 2D 客厅热区场景，UI 入口与 Action 动作完全解耦。
              </p>
            </div>
            <div className="rounded-2xl border border-zinc-800/80 bg-zinc-900/40 p-4">
              <ShieldCheck className="mb-2 h-4 w-4 text-emerald-400" />
              <div className="text-xs font-semibold text-zinc-100">
                受控 Agent Patch 与拦截恢复
              </div>
              <p className="mt-1 text-[11px] leading-relaxed text-zinc-400">
                提案先过 Zod + 引用完整性 + 乐观锁校验，审阅 Diff 后应用，历史可玩版本永久不可变。
              </p>
            </div>
            <div className="rounded-2xl border border-zinc-800/80 bg-zinc-900/40 p-4">
              <BookOpen className="mb-2 h-4 w-4 text-amber-400" />
              <div className="text-xs font-semibold text-zinc-100">
                状态流转与世界书可观测
              </div>
              <p className="mt-1 text-[11px] leading-relaxed text-zinc-400">
                客厅动作实时更新游玩状态并回流私信对话；每轮提供 Context Inspector 验证世界书命中。
              </p>
            </div>
          </div>
        </section>

        {/* Works List */}
        <section className="space-y-4">
          <h2 className="text-sm font-semibold text-zinc-200">作品列表</h2>

          <div className="grid grid-cols-1 gap-5">
            {allWorks.map((work) => {
              const versions = allVersions.filter((v) => v.workId === work.id);
              return (
                <div
                  key={work.id}
                  className="overflow-hidden rounded-2xl border border-zinc-800/80 bg-zinc-950 p-6"
                >
                  <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
                    <div className="flex items-start gap-4">
                      <img
                        src="/assets/avatar-linxiaoman.jpg"
                        alt={work.title}
                        className="h-16 w-16 rounded-2xl border border-violet-500/30 object-cover"
                      />
                      <div>
                        <div className="flex items-center gap-2">
                          <h3 className="text-lg font-bold text-white">{work.title}</h3>
                          <span className="rounded-md bg-zinc-900 px-2 py-0.5 font-mono text-[11px] text-zinc-400">
                            Draft rev #{work.activeDraftRevision}
                          </span>
                        </div>
                        <p className="mt-1 max-w-2xl text-xs leading-relaxed text-zinc-400">
                          {work.description}
                        </p>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-2">
                      <Link
                        href={`/editor/${work.id}`}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-violet-500/40 bg-violet-500/15 px-4 py-2 text-xs font-semibold text-violet-100 transition hover:bg-violet-500/25"
                      >
                        <Bot className="h-4 w-4" />
                        <span>进入 Agentic 编辑器</span>
                      </Link>
                      {work.latestVersionId && (
                        <Link
                          href={`/play/${work.latestVersionId}`}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-violet-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-violet-500"
                        >
                          <Play className="h-3.5 w-3.5" />
                          <span>试玩最终版</span>
                        </Link>
                      )}
                    </div>
                  </div>

                  {/* Version Cards */}
                  <div className="mt-5 grid grid-cols-1 gap-3 border-t border-zinc-800/80 pt-5 md:grid-cols-3">
                    {versions.map((ver) => (
                      <Link
                        key={ver.id}
                        href={`/play/${ver.id}`}
                        className="group flex flex-col justify-between rounded-xl border border-zinc-800/80 bg-zinc-900/40 p-3.5 transition hover:border-violet-500/50 hover:bg-zinc-900/80"
                      >
                        <div>
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-semibold text-zinc-100">
                              {ver.label}
                            </span>
                            <ArrowRight className="h-3.5 w-3.5 text-zinc-500 transition group-hover:translate-x-0.5 group-hover:text-violet-300" />
                          </div>
                          <p className="mt-1.5 text-[11px] leading-relaxed text-zinc-400">
                            {ver.changeSummary}
                          </p>
                        </div>
                        <div className="mt-3 font-mono text-[10px] text-zinc-500">
                          version_id: {ver.id}
                        </div>
                      </Link>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </main>
    </div>
  );
}
