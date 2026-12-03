"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowDownToLine, Play } from "lucide-react";
import styles from "./submission.module.css";

const videoPath = "/submission/scenedraft-demo.mp4";
const subtitlePath = "/submission/scenedraft-demo.vtt";
const chapters = [
  { at: 1.78, time: "00:02", title: "新增客厅" },
  { at: 16.74, time: "00:17", title: "试玩客厅按钮并回私信" },
  { at: 27.02, time: "00:27", title: "失败拦截与旧版验证" },
  { at: 38.64, time: "00:39", title: "局部调整与复用动作" },
  { at: 51.51, time: "00:52", title: "新增条件世界书" },
  { at: 56.69, time: "00:57", title: "在线模型与上下文验证" },
];

export function Recording() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [active, setActive] = useState(-1);
  const [started, setStarted] = useState(false);
  const [rate, setRate] = useState<0.75 | 1>(1);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    // Ensure default WebVTT subtitle track is enabled across browsers
    const tracks = video.textTracks;
    if (tracks && tracks.length > 0) {
      tracks[0].mode = "showing";
    }
  }, []);

  function playFrom(at?: number) {
    const video = videoRef.current;
    if (!video) return;
    if (at !== undefined) video.currentTime = at;
    video.playbackRate = rate;
    void video.play().catch(() => {});
  }

  function changeRate(nextRate: 0.75 | 1) {
    setRate(nextRate);
    const video = videoRef.current;
    if (video) video.playbackRate = nextRate;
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
          aria-label="SceneDraft 创作与试玩操作录屏，含中文字幕轨和光标提示"
          onLoadedMetadata={(event) => {
            const tracks = event.currentTarget.textTracks;
            if (tracks && tracks.length > 0) tracks[0].mode = "showing";
          }}
          onPlay={(event) => {
            event.currentTarget.playbackRate = rate;
            setStarted(true);
          }}
          onTimeUpdate={(event) => {
            const currentTime = event.currentTarget.currentTime;
            setActive(chapters.findLastIndex((chapter) => currentTime >= chapter.at));
          }}
        >
          <track
            kind="subtitles"
            src={subtitlePath}
            srcLang="zh-CN"
            label="中文字幕"
            default
          />
        </video>
        {!started && (
          <button className={styles.posterPlay} type="button" onClick={() => playFrom()} aria-label="播放演示录屏">
            <Play aria-hidden="true" size={23} fill="currentColor" />
          </button>
        )}
      </div>

      <div className={styles.chapters}>
        <div className={styles.chapterHeading}>
          <h3>录屏章节</h3>
          <div className={styles.chapterTools}>
            <div className={styles.speedSwitch} role="group" aria-label="播放倍速">
              {([0.75, 1] as const).map((val) => (
                <button
                  key={val}
                  type="button"
                  aria-pressed={rate === val}
                  onClick={() => changeRate(val)}
                >
                  {val}x
                </button>
              ))}
            </div>
            <a className={styles.download} href={videoPath} download="SceneDraft-创作与试玩.mp4">
              <ArrowDownToLine aria-hidden="true" size={14} /> MP4
            </a>
          </div>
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
