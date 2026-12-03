import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, ChevronDown, Github } from "lucide-react";
import { ArchitectureFlow } from "./ArchitectureFlow";
import { DatabaseTableDetails } from "./DatabaseTableDetails";
import { DataModelDiagram } from "./DataModelDiagram";
import { ExtensionExample } from "./ExtensionExample";
import { Recording } from "./Recording";
import styles from "./submission.module.css";

export const metadata: Metadata = {
  title: "项目交付 · SceneDraft",
  description: "查看 SceneDraft 的创作与试玩录屏、互动架构图和场景扩展示例。",
};

export default function SubmissionPage() {
  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <div className={styles.headerInner}>
          <Link href="/" className={styles.brand}>SceneDraft</Link>
          <nav className={styles.navigation} aria-label="交付页导航">
            <a href="#architecture">架构说明</a>
            <a href="#recording">创作与试玩记录</a>
          </nav>
          <div className={styles.headerActions}>
            <Link href="/" className={styles.back}><ArrowLeft aria-hidden="true" size={15} /> 工作台</Link>
            <a
              className={styles.repository}
              href="https://github.com/Golden-Chinchilla/scene-draft"
              aria-label="GitHub 仓库"
              title="GitHub 仓库"
            >
              <Github aria-hidden="true" size={21} />
            </a>
          </div>
        </div>
      </header>

      <main className={styles.container}>
        <div className={styles.intro}>
          <h1>SceneDraft 项目交付</h1>
        </div>

        <section className={styles.section} id="architecture" aria-labelledby="architecture-title">
          <div className={styles.sectionHead}>
            <h2 id="architecture-title">架构说明</h2>
          </div>
          <h3 className={styles.subheading}>核心数据模型与读写边界</h3>
          <DataModelDiagram />
          <DatabaseTableDetails />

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
          <h3 className={styles.subheading}>系统全景数据流</h3>
          <ArchitectureFlow />
          <details className={styles.disclosure} id="extension">
            <summary>
              <span>扩展示例：新增深夜阳台</span>
              <span className={styles.disclosureHint}>
                复用布局 vs 新增布局
                <ChevronDown aria-hidden="true" size={16} />
              </span>
            </summary>
            <div className={styles.disclosureContent}><ExtensionExample /></div>
          </details>
        </section>

        <section className={styles.section} id="recording" aria-labelledby="recording-title">
          <div className={styles.sectionHead}>
            <h2 id="recording-title">创作与试玩记录</h2>
            <p className={styles.recordingNote}>编辑步骤使用演示预设，试玩对话使用在线模型。</p>
          </div>
          <Recording />
        </section>
      </main>
    </div>
  );
}
