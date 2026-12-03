"use client";

import Image from "next/image";
import { useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { Minus, Move, Plus } from "lucide-react";
import { useReducedMotion } from "motion/react";
import { EnterMotion } from "@/components/InteractionMotion";
import {
  CANVAS_HEIGHT,
  CANVAS_WIDTH,
  DEFAULT_SCENARIO_ID,
  SYSTEM_EDGES,
  SYSTEM_LANES,
  SYSTEM_NODES,
  SYSTEM_NODES_BY_ID,
  TRACE_SCENARIOS,
  type EdgeId,
  type NodeId,
  type ScenarioId,
  type Tone,
  type TraceScenario,
  type TraceStep,
} from "./architecture-trace";
import styles from "./submission.module.css";

const MIN_ZOOM = 1;
const MAX_ZOOM = 2.2;
const ZOOM_STEP = 0.3;

function getToneStroke(tone: Tone | undefined): string {
  if (tone === "error") return "#b91c1c";
  if (tone === "success") return "#0f766e";
  return "#a23311";
}

function getMarkerId(active: boolean, tone: Tone | undefined): string {
  if (!active) return "url(#arrow-dim)";
  if (tone === "error") return "url(#arrow-error)";
  if (tone === "success") return "url(#arrow-success)";
  return "url(#arrow-active)";
}

function getPhaseGraph(scenario: TraceScenario, phaseIndex: number) {
  const phaseSteps = scenario.steps.filter((step) => step.phaseIndex === phaseIndex);
  const activeEdges = new Map<EdgeId, { order: number; tone: Tone }>();
  const activeNodes = new Map<NodeId, { order: number; primary: boolean; tone: Tone }>();
  const protectedNodes = new Set<NodeId>();

  let edgeSeq = 0;
  let nodeSeq = 0;

  for (const step of phaseSteps) {
    const tone: Tone = step.tone ?? "default";

    for (const edgeId of step.activeEdges) {
      if (!activeEdges.has(edgeId)) {
        activeEdges.set(edgeId, { order: edgeSeq, tone });
        edgeSeq += 1;
      } else if (step.tone) {
        activeEdges.set(edgeId, { order: activeEdges.get(edgeId)!.order, tone });
      }
    }

    if (!activeNodes.has(step.nodeId)) {
      nodeSeq += 1;
      activeNodes.set(step.nodeId, { order: nodeSeq, primary: true, tone });
    } else if (step.tone) {
      const existing = activeNodes.get(step.nodeId)!;
      activeNodes.set(step.nodeId, { ...existing, primary: true, tone });
    }

    for (const sec of step.secondaryNodes ?? []) {
      if (!activeNodes.has(sec)) {
        nodeSeq += 1;
        activeNodes.set(sec, { order: nodeSeq, primary: false, tone });
      }
    }

    for (const prot of step.protectedNodes ?? []) {
      protectedNodes.add(prot);
    }
  }

  let editorBadge: TraceStep["uiBadge"] | null = null;
  let playerBadge: TraceStep["uiBadge"] | null = null;
  let playerPreview: TraceStep["playerPreview"] | null = null;

  for (const step of phaseSteps) {
    if (step.uiBadge?.target === "ui_editor") editorBadge = step.uiBadge;
    if (step.uiBadge?.target === "ui_player") playerBadge = step.uiBadge;
    if (step.playerPreview) playerPreview = step.playerPreview;
  }

  return {
    phaseSteps,
    activeEdges,
    activeNodes,
    protectedNodes,
    totalEdgeSeq: Math.max(edgeSeq, 1),
    editorBadge,
    playerBadge,
    playerPreview,
  };
}

export function ArchitectureFlow() {
  const [scenarioId, setScenarioId] = useState<ScenarioId>(DEFAULT_SCENARIO_ID);
  const [phaseIndex, setPhaseIndex] = useState(0);
  const [selectedNodeId, setSelectedNodeId] = useState<NodeId | null>(null);

  // Pan & zoom state for narrow screens or detailed inspection
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const dragRef = useRef<{
    active: boolean;
    pointerId: number;
    startX: number;
    startY: number;
    originX: number;
    originY: number;
  } | null>(null);

  const reduceMotion = useReducedMotion();

  const scenario = useMemo(
    () => TRACE_SCENARIOS.find((item) => item.id === scenarioId) ?? TRACE_SCENARIOS[2],
    [scenarioId]
  );

  const safePhaseIndex = Math.min(phaseIndex, scenario.phases.length - 1);
  const currentPhase = scenario.phases[safePhaseIndex] ?? scenario.phases[0];

  const {
    phaseSteps,
    activeEdges,
    activeNodes,
    protectedNodes,
    totalEdgeSeq,
    editorBadge,
    playerBadge,
    playerPreview,
  } = useMemo(() => getPhaseGraph(scenario, safePhaseIndex), [scenario, safePhaseIndex]);

  function selectScenario(nextId: ScenarioId) {
    setScenarioId(nextId);
    setPhaseIndex(0);
    setSelectedNodeId(null);
  }

  function selectPhase(nextPhaseIndex: number) {
    setPhaseIndex(nextPhaseIndex);
    setSelectedNodeId(null);
  }

  function handleNodeSelect(nodeId: NodeId) {
    setSelectedNodeId(nodeId);
  }

  function adjustZoom(delta: number) {
    setZoom((current) => {
      const next = Math.round(Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, current + delta)) * 10) / 10;
      if (next <= 1) setPan({ x: 0, y: 0 });
      return next;
    });
  }

  function resetView() {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  }

  function handlePointerDown(event: ReactPointerEvent<HTMLDivElement>) {
    if (zoom <= 1) return;
    if ((event.target as HTMLElement).closest("[data-interactive='true']")) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    dragRef.current = {
      active: true,
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      originX: pan.x,
      originY: pan.y,
    };
  }

  function handlePointerMove(event: ReactPointerEvent<HTMLDivElement>) {
    const drag = dragRef.current;
    if (!drag || !drag.active) return;
    const dx = event.clientX - drag.startX;
    const dy = event.clientY - drag.startY;
    const maxOffset = (zoom - 1) * 380;
    setPan({
      x: Math.max(-maxOffset, Math.min(maxOffset, drag.originX + dx)),
      y: Math.max(-maxOffset * 0.65, Math.min(maxOffset * 0.65, drag.originY + dy)),
    });
  }

  function handlePointerUp(event: ReactPointerEvent<HTMLDivElement>) {
    if (dragRef.current?.pointerId === event.pointerId) {
      dragRef.current = null;
    }
  }

  // Inspector resolution
  const activeStep =
    (selectedNodeId
      ? phaseSteps.find((s) => s.nodeId === selectedNodeId) ??
        phaseSteps.find((s) => s.secondaryNodes?.includes(selectedNodeId))
      : null) ?? phaseSteps[0];

  const inspectedNodeId = selectedNodeId ?? activeStep?.nodeId ?? "ui_player";
  const inspectedNode = SYSTEM_NODES_BY_ID[inspectedNodeId];
  const isNodeInPhase = activeNodes.has(inspectedNodeId);
  const isProtectedInspected = protectedNodes.has(inspectedNodeId);

  const matchedStep =
    selectedNodeId && !isNodeInPhase
      ? null
      : activeStep && (activeStep.nodeId === inspectedNodeId || activeStep.secondaryNodes?.includes(inspectedNodeId))
        ? activeStep
        : phaseSteps.find((s) => s.nodeId === inspectedNodeId || s.secondaryNodes?.includes(inspectedNodeId)) ?? null;

  const inspectorBadgeText = isProtectedInspected
    ? "本段未改动"
    : isNodeInPhase
      ? "当前高亮链路"
      : "非当前路径";

  const inspectorTone: Tone = isProtectedInspected
    ? "success"
    : matchedStep?.tone ?? activeNodes.get(inspectedNodeId)?.tone ?? "default";

  const inspectorInfo = matchedStep
    ? {
        code: inspectedNodeId === matchedStep.nodeId ? matchedStep.code : inspectedNode.code,
        input: matchedStep.input,
        work: matchedStep.work,
        output: matchedStep.output,
      }
    : {
        code: inspectedNode.code,
        input: inspectedNode.defaultInfo.input,
        work: inspectedNode.defaultInfo.work,
        output: inspectedNode.defaultInfo.output,
      };

  const loopDuration = Math.max(2.1, Math.min(3.4, totalEdgeSeq * 0.55));
  const showContextCompare = scenario.id === "play-context";

  return (
    <div className={styles.panorama} id="system-demo" role="region" aria-label="系统全景数据流图">
      {/* 1. Light Header: Scenario Tabs + Phase Pills */}
      <div className={styles.panoramaControlsHead}>
        <div className={styles.panoramaTabs} role="tablist" aria-label="选择系统流程场景">
          {TRACE_SCENARIOS.map((item) => {
            const active = item.id === scenario.id;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={active}
                className={styles.panoramaTab}
                onClick={() => selectScenario(item.id)}
              >
                <span className={styles.panoramaTabNum}>{item.order}</span>
                <span>{item.title}</span>
              </button>
            );
          })}
        </div>

        <div className={styles.panoramaPhaseRow}>
          <div className={styles.phasePills} role="group" aria-label="选择要高亮循环的链路">
            {scenario.phases.map((phase, idx) => (
              <button
                key={phase.id}
                type="button"
                aria-pressed={safePhaseIndex === idx}
                className={styles.phasePill}
                onClick={() => selectPhase(idx)}
              >
                {phase.label}
              </button>
            ))}
          </div>
          <p className={styles.panoramaSummary}>{scenario.summary}</p>
        </div>
      </div>

      {/* 2. Unified Interactive SVG Panorama with Floating Zoom */}
      <div
        className={styles.canvasViewport}
        data-zoomed={zoom > 1}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
      >
        <div className={styles.floatingCanvasControls} data-interactive="true">
          {zoom > 1 && (
            <span className={styles.panHintInline}>
              <Move size={11} aria-hidden="true" />
              拖动查看
            </span>
          )}
          <div className={styles.zoomControls} role="group" aria-label="画布缩放">
            <button
              type="button"
              disabled={zoom <= MIN_ZOOM}
              aria-label="缩小画布"
              onClick={() => adjustZoom(-ZOOM_STEP)}
            >
              <Minus size={13} aria-hidden="true" />
            </button>
            <span className={styles.zoomValue}>{Math.round(zoom * 100)}%</span>
            <button
              type="button"
              disabled={zoom >= MAX_ZOOM}
              aria-label="放大画布"
              onClick={() => adjustZoom(ZOOM_STEP)}
            >
              <Plus size={13} aria-hidden="true" />
            </button>
            {zoom > 1 && (
              <button
                type="button"
                aria-label="重置视图"
                className={styles.zoomReset}
                onClick={resetView}
              >
                重置
              </button>
            )}
          </div>
        </div>

        <div
          className={styles.canvasTransform}
          style={{
            transform: `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${zoom})`,
          }}
        >
          <svg
            className={styles.panoramaSvg}
            viewBox={`0 0 ${CANVAS_WIDTH} ${CANVAS_HEIGHT}`}
            role="img"
            aria-label={`SceneDraft 系统全景图：${scenario.title} · ${currentPhase.label}`}
          >
            <defs>
              <marker id="arrow-dim" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                <path d="M 1 1.5 L 8.5 5 L 1 8.5 z" fill="#c5bcb0" />
              </marker>
              <marker id="arrow-active" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
                <path d="M 1 1.5 L 8.5 5 L 1 8.5 z" fill="#a23311" />
              </marker>
              <marker id="arrow-error" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
                <path d="M 1 1.5 L 8.5 5 L 1 8.5 z" fill="#b91c1c" />
              </marker>
              <marker id="arrow-success" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
                <path d="M 1 1.5 L 8.5 5 L 1 8.5 z" fill="#0f766e" />
              </marker>
              <filter id="node-glow" x="-15%" y="-15%" width="130%" height="130%">
                <feDropShadow dx="0" dy="3" stdDeviation="4" floodColor="#a23311" floodOpacity="0.14" />
              </filter>
            </defs>

            {/* Swimlanes */}
            {SYSTEM_LANES.map((lane) => (
              <g key={lane.id}>
                <rect
                  x={lane.x}
                  y={12}
                  width={lane.w}
                  height={CANVAS_HEIGHT - 24}
                  rx={12}
                  className={styles.laneBg}
                />
                <text x={lane.x + 14} y={33} className={styles.laneTitle}>
                  {lane.title}
                </text>
              </g>
            ))}

            {/* Inactive Edges first, then Active Looping Edges on top */}
            {SYSTEM_EDGES.map((edge) => {
              if (activeEdges.has(edge.id)) return null;
              return (
                <path
                  key={edge.id}
                  d={edge.d}
                  fill="none"
                  stroke="#cec5b9"
                  strokeWidth={1.15}
                  strokeOpacity={0.18}
                  strokeDasharray={edge.direction === "read" ? "3 3" : undefined}
                  strokeLinecap="round"
                  markerEnd={getMarkerId(false, undefined)}
                />
              );
            })}

            {SYSTEM_EDGES.map((edge) => {
              const meta = activeEdges.get(edge.id);
              if (!meta) return null;
              const stroke = getToneStroke(meta.tone);
              const beginSec = ((meta.order / totalEdgeSeq) * loopDuration).toFixed(2);
              return (
                <g key={`${scenario.id}-${safePhaseIndex}-${edge.id}`}>
                  <path
                    d={edge.d}
                    fill="none"
                    stroke={stroke}
                    strokeWidth={2.5}
                    strokeOpacity={0.94}
                    strokeLinecap="round"
                    markerEnd={getMarkerId(true, meta.tone)}
                  />
                  {!reduceMotion && (
                    <circle r={4.2} fill={stroke} stroke="#fff" strokeWidth={1.5}>
                      <animateMotion
                        dur={`${loopDuration.toFixed(2)}s`}
                        begin={`${beginSec}s`}
                        repeatCount="indefinite"
                        path={edge.d}
                      />
                    </circle>
                  )}
                </g>
              );
            })}

            {/* Nodes */}
            {SYSTEM_NODES.map((node) => {
              const activeMeta = activeNodes.get(node.id);
              const isActive = Boolean(activeMeta);
              const isSelected = inspectedNodeId === node.id;
              const isProtected = protectedNodes.has(node.id);
              const tone = activeMeta?.tone;
              const accent = getToneStroke(tone);

              const fill = isActive
                ? tone === "error"
                  ? "#fef2f2"
                  : tone === "success"
                    ? "#f0fdfa"
                    : "#fff6ef"
                : isProtected
                  ? "#f0fdfa"
                  : "#fdfcf9";

              const stroke = isProtected
                ? "#0f766e"
                : isActive
                  ? accent
                  : "#dfd8cd";

              const strokeWidth = isSelected ? 2.2 : isActive ? 1.9 : isProtected ? 1.8 : 1;
              const opacity = isActive || isProtected ? 1 : 0.24;

              const uiBadge =
                node.id === "ui_editor"
                  ? editorBadge
                  : node.id === "ui_player"
                    ? playerBadge
                    : null;

              return (
                <g
                  key={node.id}
                  data-interactive="true"
                  role="button"
                  tabIndex={0}
                  aria-label={`${node.title}，${node.subtitle}`}
                  aria-pressed={isSelected}
                  className={styles.nodeGroup}
                  style={{ opacity }}
                  onClick={() => handleNodeSelect(node.id)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      handleNodeSelect(node.id);
                    }
                  }}
                >
                  {isSelected && (
                    <rect
                      x={node.x - 4}
                      y={node.y - 4}
                      width={node.w + 8}
                      height={node.h + 8}
                      rx={13}
                      fill="none"
                      stroke="#211d19"
                      strokeWidth={1.6}
                      strokeDasharray="4 3"
                    />
                  )}
                  <rect
                    x={node.x}
                    y={node.y}
                    width={node.w}
                    height={node.h}
                    rx={10}
                    fill={fill}
                    stroke={stroke}
                    strokeWidth={strokeWidth}
                    strokeDasharray={isProtected && !isActive ? "5 3" : undefined}
                    filter={isActive ? "url(#node-glow)" : undefined}
                  />
                  {isActive && (
                    <rect
                      x={node.x + 1}
                      y={node.y + 1}
                      width={node.w - 2}
                      height={4}
                      rx={2}
                      fill={accent}
                    />
                  )}

                  <text x={node.x + 13} y={node.y + 27} className={styles.nodeTitle}>
                    {node.title}
                  </text>
                  <text x={node.x + 13} y={node.y + 45} className={styles.nodeSub}>
                    {node.subtitle}
                  </text>

                  {isProtected && (
                    <g>
                      <rect
                        x={node.x + node.w - 58}
                        y={node.y + 10}
                        width={48}
                        height={18}
                        rx={9}
                        fill="#0f766e"
                      />
                      <text
                        x={node.x + node.w - 34}
                        y={node.y + 22.5}
                        textAnchor="middle"
                        className={styles.nodeTagText}
                      >
                        未改动
                      </text>
                    </g>
                  )}

                  {isActive && !isProtected && activeMeta && (
                    <g>
                      <circle cx={node.x + node.w - 17} cy={node.y + 21} r={9.5} fill={accent} />
                      <text
                        x={node.x + node.w - 17}
                        y={node.y + 24.5}
                        textAnchor="middle"
                        className={styles.nodeTagText}
                      >
                        {activeMeta.order}
                      </text>
                    </g>
                  )}

                  {uiBadge && (
                    <g>
                      <rect
                        x={node.x + 12}
                        y={node.y + 60}
                        width={node.w - 24}
                        height={24}
                        rx={6}
                        fill={
                          uiBadge.tone === "error"
                            ? "#fee2e2"
                            : uiBadge.tone === "success"
                              ? "#ccfbf1"
                              : "#f3ece2"
                        }
                      />
                      <text
                        x={node.x + 20}
                        y={node.y + 76}
                        className={styles.nodeBadgeText}
                        fill={
                          uiBadge.tone === "error"
                            ? "#991b1b"
                            : uiBadge.tone === "success"
                              ? "#115e59"
                              : "#4f463d"
                        }
                      >
                        {uiBadge.text}
                      </text>
                    </g>
                  )}
                </g>
              );
            })}
          </svg>
        </div>
      </div>

      {/* 3. Streamlined Bottom Area: Node Inspector (+ Context Compare only on Play-Context) */}
      <div className={styles.panoramaBottom} data-single={!showContextCompare}>
        <div className={styles.inspectorPanel}>
          <div className={styles.inspectorHead}>
            <div className={styles.inspectorTitleRow}>
              <h5>{inspectedNode.title}</h5>
              <code className={styles.inspectorCode}>{inspectorInfo.code}</code>
            </div>
            <span
              className={styles.inspectorStatePill}
              data-tone={inspectorTone}
              data-active={isNodeInPhase}
            >
              {inspectorBadgeText}
            </span>
          </div>
          <EnterMotion key={`${scenario.id}-${safePhaseIndex}-${inspectedNodeId}`} animateOnMount={false}>
            <dl className={styles.inspectorList}>
              <div>
                <dt>输入</dt>
                <dd>{inspectorInfo.input}</dd>
              </div>
              <div>
                <dt>处理</dt>
                <dd>{inspectorInfo.work}</dd>
              </div>
              <div>
                <dt>输出</dt>
                <dd>{inspectorInfo.output}</dd>
              </div>
            </dl>
          </EnterMotion>
          {!showContextCompare && (
            <p className={styles.inspectorHint}>
              点击画布任意节点可查看对应代码与表读写 · <a href="#recording">观看真实操作录屏</a>
            </p>
          )}
        </div>

        {showContextCompare && (
          <div className={styles.contextPanel}>
            <div className={styles.contextPreviewRow}>
              <div className={styles.miniPhone} data-screen={playerPreview?.screen ?? "scene"}>
                {playerPreview?.screen !== "dm" && playerPreview?.snackPlaced && (
                  <div className={styles.miniSnackOverlay}>
                    <Image
                      src="/assets/scene-midnight-snack.webp"
                      width={160}
                      height={93}
                      alt="茶几上的夜宵"
                    />
                  </div>
                )}
                <div className={styles.miniPhoneHead}>
                  <span>{playerPreview?.screen === "dm" ? "林小满 · 私信" : "深夜客厅"}</span>
                  <strong>好感 {playerPreview?.affinity ?? 43}</strong>
                </div>
                <div className={styles.miniPhoneBody}>
                  {playerPreview?.playerMessage && (
                    <p className={styles.miniUserMsg}>{playerPreview.playerMessage}</p>
                  )}
                  {playerPreview?.replyText ? (
                    <p className={styles.miniCharMsg}>{playerPreview.replyText}</p>
                  ) : (
                    <p className={styles.miniStatusMsg}>
                      {playerPreview?.statusText ?? "茶几已放夜宵 · 好感 43"}
                    </p>
                  )}
                </div>
              </div>

              <div className={styles.compareBox}>
                <span className={styles.inspectorLabel}>私信两轮世界书对照</span>
                <button
                  type="button"
                  className={styles.compareItem}
                  aria-pressed={safePhaseIndex === 1}
                  onClick={() => selectPhase(1)}
                >
                  <strong>第 1 轮 · 普通私信</strong>
                  <span>好感 43 与夜宵事件入上下文；免单券 <em>未命中</em></span>
                </button>
                <button
                  type="button"
                  className={styles.compareItem}
                  data-hit="true"
                  aria-pressed={safePhaseIndex === 2}
                  onClick={() => selectPhase(2)}
                >
                  <strong>第 2 轮 · 满崽请客</strong>
                  <span>命中关键词，<em>lore_secret_coupon 已注入</em></span>
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
