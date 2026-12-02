"use client";

import { useState } from "react";
import {
  ArrowRight, CircleAlert, FilePenLine, Gamepad2, GitPullRequest, ShieldCheck,
} from "lucide-react";
import styles from "./submission.module.css";

const steps = [
  {
    actor: "创作者",
    title: "描述修改",
    icon: FilePenLine,
    detail: "创作者输入「把放下夜宵移到茶几」。编辑器把这条指令和当前草稿交给 AI 助手，记下提案基于哪个草稿修订号。",
    evidence: "创作者指令 + 草稿 revision",
  },
  {
    actor: "AI 修改助手",
    title: "生成提案",
    icon: GitPullRequest,
    detail: "Vercel AI SDK 调用模型生成结构化变更。此例移除底部按钮、新增茶几热区，两处都关联同一个「放下夜宵」动作。创作者先查看变更，再决定是否应用。",
    evidence: "PatchOperation[] + 变更预览",
  },
  {
    actor: "校验与发布",
    title: "确认并发布",
    icon: ShieldCheck,
    detail: "服务端核对草稿修订号、数据结构和动作引用。通过后在同一事务更新草稿并保存新的可玩版本，返回一个可独立打开的版本链接。",
    evidence: "草稿更新 + 新 versionId",
  },
  {
    actor: "玩家运行时",
    title: "打开版本试玩",
    icon: Gamepad2,
    detail: "试玩按 versionId 读取发布版本，为玩家创建独立会话。点击茶几更新好感和场景事件。回到私信后，模型结合当时的游戏状态、对话记忆与命中的世界书回复。",
    evidence: "版本 → 会话状态 → 模型上下文",
  },
];

const failedStep = {
  actor: "校验与恢复",
  title: "拦截无效提案",
  detail: "当热区引用不存在的动作，或草稿在审核期间已更新，服务端返回 409。草稿和已发布版本保留。创作者可根据错误提示，从最新草稿重新生成提案并审核。",
  evidence: "409 Conflict → 重新生成 → 再次审核",
};

export function ArchitectureFlow() {
  const [selected, setSelected] = useState<number | "failure">(0);
  const current = selected === "failure" ? failedStep : steps[selected];

  return (
    <div className={styles.flow}>
      <ol className={styles.flowTrack} aria-label="AI 修改进入试玩的流程">
        {steps.map((step, index) => {
          const Icon = step.icon;
          return (
            <li className={styles.flowItem} key={step.actor}>
              <button
                type="button"
                aria-pressed={selected === index}
                aria-controls="flow-detail"
                onClick={() => setSelected(index)}
              >
                <Icon aria-hidden="true" size={19} />
                <span><small>{step.actor}</small><strong>{step.title}</strong></span>
              </button>
              {index < steps.length - 1 && <ArrowRight className={styles.flowArrow} aria-hidden="true" size={16} />}
            </li>
          );
        })}
      </ol>
      <div className={styles.failureBranch}>
        <button
          type="button"
          aria-controls="flow-detail"
          aria-pressed={selected === "failure"}
          onClick={() => setSelected("failure")}
        >
          <CircleAlert aria-hidden="true" size={15} /> 校验失败会怎样？
        </button>
      </div>
      <div className={styles.flowDetail} id="flow-detail" aria-live="polite">
        <div><h3>{current.title}</h3><p>{current.detail}</p></div>
        <code>{current.evidence}</code>
      </div>
    </div>
  );
}
