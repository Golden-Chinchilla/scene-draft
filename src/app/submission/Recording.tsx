"use client";

import { useRef, useState } from "react";
import { ArrowDownToLine, Play } from "lucide-react";
import styles from "./submission.module.css";

const videoPath = "/submission/scenedraft-demo.mp4";
const chapters = [
  { at: 3.803, time: "00:04", title: "新增客厅", detail: "从纯私信草稿生成并发布修改" },
  { at: 12.556, time: "00:13", title: "试玩第一版", detail: "点底部按钮放下夜宵" },
  { at: 24.357, time: "00:24", title: "失败恢复", detail: "拦截缺失动作的提案并重新生成" },
  { at: 30.375, time: "00:30", title: "局部调整", detail: "复用动作，把入口移到茶几" },
  { at: 51.289, time: "00:51", title: "新增条件世界书", detail: "发布免单券的触发规则" },
  { at: 62.897, time: "01:03", title: "真实模型试玩", detail: "对照未命中、命中和实际上下文" },
];

export function Recording() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [active, setActive] = useState(-1);
  const [started, setStarted] = useState(false);

  function playFrom(at?: number) {
    const video = videoRef.current;
    if (!video) return;
    if (at !== undefined) video.currentTime = at;
    void video.play().catch(() => {});
  }

  return (
    <div className={styles.recording}>
      <div className={styles.videoPane}>
        <video
          ref={videoRef}
          src={videoPath}
          poster="/submission/demo-poster.jpg"
          width={1600}
          height={1000}
          controls
          playsInline
          preload="metadata"
          aria-label="SceneDraft 创作与试玩操作录屏，含画面字幕和光标提示"
          onPlay={() => setStarted(true)}
          onTimeUpdate={(event) => {
            const currentTime = event.currentTarget.currentTime;
            setActive(chapters.findLastIndex((chapter) => currentTime >= chapter.at));
          }}
        />
        {!started && (
          <button className={styles.posterPlay} type="button" onClick={() => playFrom()} aria-label="播放演示录屏">
            <Play aria-hidden="true" size={23} fill="currentColor" />
          </button>
        )}
      </div>

      <div className={styles.chapters}>
        <div className={styles.chapterHeading}>
          <h3>录屏章节</h3>
          <a className={styles.download} href={videoPath} download="SceneDraft-创作与试玩.mp4">
            <ArrowDownToLine aria-hidden="true" size={15} /> 下载 MP4
          </a>
        </div>
        <ol>
          {chapters.map((chapter, index) => (
            <li key={chapter.at}>
              <button
                type="button"
                aria-pressed={index === active}
                onClick={() => playFrom(chapter.at)}
              >
                <span className={styles.time}>{chapter.time}</span>
                <span>
                  <strong>{chapter.title}</strong>
                  <small>{chapter.detail}</small>
                </span>
              </button>
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}
