"use client";

import { useRef, useState } from "react";
import { ArrowDownToLine, Play } from "lucide-react";
import styles from "./submission.module.css";

const videoPath = "/submission/scenedraft-demo.mp4";
const chapters = [
  { at: 2.21, time: "00:02", title: "新增客厅" },
  { at: 8.15, time: "00:08", title: "试玩客厅按钮并回私信" },
  { at: 16.39, time: "00:16", title: "失败拦截与旧版验证" },
  { at: 27.13, time: "00:27", title: "局部调整与复用动作" },
  { at: 37.99, time: "00:38", title: "新增条件世界书" },
  { at: 42.43, time: "00:42", title: "在线模型与上下文验证" },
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
          width={1440}
          height={900}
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
                <strong>{chapter.title}</strong>
              </button>
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}
