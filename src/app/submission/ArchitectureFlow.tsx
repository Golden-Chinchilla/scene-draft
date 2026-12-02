import Image from "next/image";
import { ArrowDownToLine, ChevronDown } from "lucide-react";
import styles from "./submission.module.css";

const steps = [
  {
    actor: "创作者",
    title: "描述修改",
    detail: "创作者输入「把放下夜宵移到茶几」。编辑器把这条指令和当前草稿交给 AI 助手，记下提案基于哪个草稿修订号。",
    evidence: "创作者指令 + 草稿 revision",
  },
  {
    actor: "AI 修改助手",
    title: "生成提案",
    detail: "Vercel AI SDK 调用模型生成结构化变更。此例移除底部按钮、新增茶几热区，两处都关联同一个「放下夜宵」动作。创作者先查看变更，再决定是否应用。",
    evidence: "PatchOperation[] + 变更预览",
  },
  {
    actor: "校验与发布",
    title: "确认并发布",
    detail: "服务端核对草稿修订号、数据结构和动作引用。通过后在同一事务更新草稿并保存新的可玩版本，返回一个可独立打开的版本链接。",
    evidence: "草稿更新 + 新 versionId",
  },
  {
    actor: "玩家运行时",
    title: "打开版本试玩",
    detail: "试玩按 versionId 读取发布版本，为玩家创建独立会话。点击茶几更新好感和场景事件。回到私信后，模型结合当时的游戏状态、对话记忆与命中的世界书回复。",
    evidence: "版本 → 会话状态 → 模型上下文",
  },
];

const failedStep = {
  detail: "当热区引用不存在的动作，或草稿在审核期间已更新，服务端返回 409。草稿和已发布版本保留。创作者可根据错误提示，从最新草稿重新生成提案并审核。",
  evidence: "409 Conflict → 重新生成 → 再次审核",
};

export function ArchitectureFlow() {
  return (
    <div>
      <figure className={styles.diagram}>
        <figcaption className={styles.diagramCaption}>
          <div>
            <h3>AI 修改与试玩时序图</h3>
            <p>Mermaid · 窄屏可横向滑动查看</p>
          </div>
          <a href="/submission/architecture-sequence.mmd" download>
            <ArrowDownToLine aria-hidden="true" size={15} /> Mermaid 源码
          </a>
        </figcaption>
        <div className={styles.diagramViewport} role="region" tabIndex={0} aria-label="可横向滚动的 AI 修改与试玩时序图">
          <Image
            src="/submission/architecture-sequence.svg"
            width={1307}
            height={1236}
            alt="创作者提交修改，编辑器生成提案并校验。通过后发布可玩版本，失败时按建议重新生成。试玩运行时加载版本，记录动作并将上下文交给模型。"
            unoptimized
          />
        </div>
      </figure>

      <div className={styles.flowNotes} role="group" aria-label="时序图步骤说明">
        {steps.map(({ title, actor, detail, evidence }) => (
          <details name="architecture-detail" key={actor}>
            <summary>{title}<ChevronDown aria-hidden="true" size={15} /></summary>
            <p>{detail}</p>
            <code>{evidence}</code>
          </details>
        ))}
        <details name="architecture-detail">
          <summary>校验失败会怎样？<ChevronDown aria-hidden="true" size={15} /></summary>
          <p>{failedStep.detail}</p>
          <code>{failedStep.evidence}</code>
        </details>
      </div>
    </div>
  );
}
