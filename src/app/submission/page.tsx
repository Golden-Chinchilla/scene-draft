import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, ArrowUpRight, ChevronDown, GitFork } from "lucide-react";
import { DEFAULT_WORK_ID, VERSION_V1_ID, VERSION_V2_ID, VERSION_V3_ID } from "@/db/seed-data";
import { ArchitectureFlow } from "./ArchitectureFlow";
import { ExtensionExample } from "./ExtensionExample";
import { Recording } from "./Recording";
import styles from "./submission.module.css";

export const metadata: Metadata = {
  title: "项目交付 · SceneDraft",
  description: "查看 SceneDraft 的创作与试玩录屏、互动架构图和场景扩展示例。",
};

const boundaries = [
  { title: "作品草稿", data: "works / work_drafts", responsibility: "角色、页面、动作和世界书。编辑器与已确认的提案更新草稿。", boundary: "通过修订号检查并发编辑。" },
  { title: "修改提案", data: "agent_proposals", responsibility: "保存作者指令、结构化变更和校验结果。", boundary: "审核和再次校验通过后才写入作品。" },
  { title: "发布版本", data: "work_versions", responsibility: "每次发布保存一份完整作品，分配独立版本 ID。", boundary: "只追加。游玩按版本 ID 读取。" },
  { title: "游玩会话", data: "play_sessions / session_messages", responsibility: "独立保存页面位置、游戏状态、对话、摘要和上下文追踪。", boundary: "动作只更新所在会话。" },
];

const versions = [
  { id: VERSION_V1_ID, name: "初始版", detail: "私信与基础设定" },
  { id: VERSION_V2_ID, name: "界面修改版", detail: "客厅与茶几热区" },
  { id: VERSION_V3_ID, name: "最终版", detail: "客厅加条件世界书" },
];

export default function SubmissionPage() {
  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <div className={styles.headerInner}>
          <Link href="/" className={styles.brand}>SceneDraft</Link>
          <nav className={styles.navigation} aria-label="交付页导航">
            <a href="#recording">录屏</a>
            <a href="#architecture">架构</a>
            <a href="#extension">扩展示例</a>
            <a href="#project">源码与试玩</a>
          </nav>
          <Link href="/" className={styles.back}><ArrowLeft aria-hidden="true" size={15} /> 工作台</Link>
        </div>
      </header>

      <main className={styles.container}>
        <div className={styles.intro}>
          <h1>SceneDraft 项目交付</h1>
          <p>《我的合租室友是主播》的创作过程、试玩结果与实现说明。</p>
        </div>

        <section className={styles.section} id="recording" aria-labelledby="recording-title">
          <div className={styles.sectionHead}>
            <h2 id="recording-title">创作与试玩记录</h2>
            <p>点击章节可跳到对应操作。录屏含画面字幕和光标轨迹。</p>
          </div>
          <Recording />
        </section>

        <section className={styles.section} id="architecture" aria-labelledby="architecture-title">
          <div className={styles.sectionHead}>
            <h2 id="architecture-title">一次 AI 修改如何进入试玩</h2>
            <p>点选流程节点，查看每一步处理的数据和校验结果。</p>
          </div>
          <ArchitectureFlow />

          <h3 className={styles.subheading}>核心数据与读写边界</h3>
          <div className={styles.boundaries}>
            {boundaries.map(({ title, data, responsibility, boundary }) => (
              <article key={title}>
                <h4>{title}</h4>
                <code>{data}</code>
                <p>{responsibility}</p>
                <strong>{boundary}</strong>
              </article>
            ))}
          </div>

          <h3 className={styles.subheading}>两个设计取舍</h3>
          <div className={styles.tradeoffs}>
            <article>
              <h4>结构化提案</h4>
              <p>AI 的修改范围限于支持的操作类型，因此服务端能够逐项校验，创作者能审阅明细，局部交互也可以复用已有动作。</p>
            </article>
            <article>
              <h4>草稿与发布版本分开保存</h4>
              <p>每次发布都多存一份作品。这个存储成本换来稳定的试玩链接，进行中的编辑和失败提案都不会影响已发布的版本。</p>
            </article>
          </div>
        </section>

        <section className={styles.section} id="extension" aria-labelledby="extension-title">
          <div className={styles.sectionHead}>
            <h2 id="extension-title">扩展示例：新增深夜阳台</h2>
            <p>比较复用布局和新增布局的改动范围，再点右侧示例验证状态变化。</p>
          </div>
          <ExtensionExample />
        </section>

        <section className={styles.section} id="project" aria-labelledby="project-title">
          <div className={styles.sectionHead}>
            <h2 id="project-title">源码、运行与试玩</h2>
            <a className={styles.source} href="https://github.com/Golden-Chinchilla/scene-draft">
              <GitFork aria-hidden="true" size={16} /> 查看源码 <ArrowUpRight aria-hidden="true" size={16} />
            </a>
          </div>
          <div className={styles.versionLinks}>
            {versions.map(({ id, name, detail }) => (
              <Link href={`/play/${id}`} key={id}>
                <span><strong>{name}</strong><small>{detail}</small></span>
                <ArrowUpRight aria-hidden="true" size={18} />
              </Link>
            ))}
          </div>
          <details className={styles.runInstructions}>
            <summary>本地运行与验证 <ChevronDown aria-hidden="true" size={16} /></summary>
            <div>
              <ol>
                <li>克隆源码后执行 <code>pnpm install</code> 和 <code>pnpm dev</code>。</li>
                <li>真实模型通过服务端的 <code>LLM_API_KEY</code> 配置。将项目密钥写入本地 <code>.env.local</code>。</li>
                <li>进入<a href={`/editor/${DEFAULT_WORK_ID}?review=1`}>编辑器验收视图</a>验证提案与失败恢复。打开<a href={`/play/${VERSION_V3_ID}?review=1`}>最终版验收视图</a>，对照「免单券」命中及实际模型上下文。</li>
                <li>执行 <code>pnpm test</code> 运行引擎测试。</li>
              </ol>
            </div>
          </details>
        </section>
      </main>
    </div>
  );
}
