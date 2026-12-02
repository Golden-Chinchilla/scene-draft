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
  const [selectedStepId, setSelectedStepId] = useState<string | null>(null);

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
    setSelectedStepId(null);
  }

  function selectPhase(nextPhaseIndex: number) {
    setPhaseIndex(nextPhaseIndex);
    setSelectedNodeId(null);
    setSelectedStepId(null);
  }

  function handleNodeSelect(nodeId: NodeId) {
    setSelectedNodeId(nodeId);
    const matchingStep =
      phaseSteps.find((s) => s.nodeId === nodeId) ??
      phaseSteps.find((s) => s.secondaryNodes?.includes(nodeId)) ??
      null;
    setSelectedStepId(matchingStep ? matchingStep.id : null);
  }

  function handleStepChipSelect(step: TraceStep) {
    setSelectedStepId(step.id);
    setSelectedNodeId(step.nodeId);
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
    (selectedStepId ? phaseSteps.find((s) => s.id === selectedStepId) : null) ??
    (selectedNodeId
      ? phaseSteps.find((s) => s.nodeId === selectedNodeId || s.secondaryNodes?.includes(selectedNodeId))
      : null) ??
    phaseSteps[0];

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

  return (
    <div className={styles.panorama} id="system-demo" role="region" aria-label="系统全景数据流图">
      {/* 1. Scenario Tabs */}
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

      {/* 2. Option Selector + Summary + Zoom */}
      <div className={styles.panoramaHeader}>
        <div className={styles.panoramaMeta}>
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

        <div className={styles.panoramaToolsRight}>
          <div className={styles.panoramaLegend} aria-label="图例">
            <span><i className={styles.legendPassed} />当前高亮循环</span>
            <span><i className={styles.legendProtected} />隔离未改动</span>
            <span><i className={styles.legendDim} />其余路径</span>
          </div>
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
      </div>

      {/* 3. Unified Interactive SVG Panorama */}
      <div
        className={styles.canvasViewport}
        data-zoomed={zoom > 1}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
      >
        {zoom > 1 && (
          <div className={styles.panHint}>
            <Move size={12} aria-hidden="true" />
            拖动画布查看细节
          </div>
        )}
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
                <path d="M 1 1.5 L 8.5 5 L 1 8.5 z" fill="#b7ada1" />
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
                <text x={lane.x + lane.w - 14} y={33} textAnchor="end" className={styles.laneSubtitle}>
                  {lane.subtitle}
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
                  stroke="#c7beb2"
                  strokeWidth={1.25}
                  strokeOpacity={0.22}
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
                    strokeWidth={2.45}
                    strokeOpacity={0.92}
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
                  : "#d7cfc3";

              const strokeWidth = isSelected ? 2.2 : isActive ? 1.9 : isProtected ? 1.8 : 1.1;
              const opacity = isActive || isProtected ? 1 : 0.36;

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

                  {/* Protected badge */}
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

                  {/* Sequence order badge for active nodes */}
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

                  {/* Live status badge inside UI nodes */}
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

      {/* 4. Clickable Sequence Strip for the Active Option */}
      <div className={styles.sequenceStrip} role="group" aria-label="本段数据流经节点">
        {phaseSteps.map((step, idx) => {
          const isPicked = activeStep?.id === step.id && inspectedNodeId === step.nodeId;
          return (
            <button
              key={step.id}
              type="button"
              className={styles.sequenceChip}
              aria-pressed={isPicked}
              data-tone={step.tone ?? "default"}
              onClick={() => handleStepChipSelect(step)}
            >
              <span className={styles.sequenceIndex}>{idx + 1}</span>
              <span>{step.shortLabel}</span>
            </button>
          );
        })}
      </div>

      {/* 5. Bottom Strip: Node Inspector + Context Comparison / Scenario Notes */}
      <div className={styles.panoramaBottom}>
        <div className={styles.inspectorCard}>
          <div className={styles.inspectorHead}>
            <div>
              <span className={styles.inspectorLabel}>节点详情（点击画布节点或上方环节切换）</span>
              <h5>{inspectedNode.title}</h5>
            </div>
            <span
              className={styles.inspectorStatePill}
              data-tone={inspectorTone}
              data-active={isNodeInPhase}
            >
              {inspectorBadgeText}
            </span>
          </div>
          <code className={styles.inspectorCode}>{inspectorInfo.code}</code>
          <EnterMotion key={`${scenario.id}-${safePhaseIndex}-${inspectedNodeId}-${activeStep?.id ?? ""}`} animateOnMount={false}>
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
        </div>

        {scenario.id === "play-context" ? (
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
                <span className={styles.inspectorLabel}>私信两轮世界书对照（点击切换高亮）</span>
                <button
                  type="button"
                  className={styles.compareItem}
                  aria-pressed={safePhaseIndex === 1}
                  onClick={() => selectPhase(1)}
                >
                  <strong>第 1 轮 · 普通私信</strong>
                  <span>读取好感 43 与放夜宵事件；免单券世界书 <em>未命中</em></span>
                </button>
                <button
                  type="button"
                  className={styles.compareItem}
                  data-hit="true"
                  aria-pressed={safePhaseIndex === 2}
                  onClick={() => selectPhase(2)}
                >
                  <strong>第 2 轮 · 满崽请客</strong>
                  <span>同样读取夜宵状态；命中关键词，<em>lore_secret_coupon 已注入</em></span>
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div className={styles.flowTrailCard}>
            <span className={styles.inspectorLabel}>当前选中链路说明</span>
            <p className={styles.flowLead}>{currentPhase.label}</p>
            {scenario.id === "failure-recovery" ? (
              <p className={styles.flowNote}>
                校验拦截时仅更新 <code>agent_proposals</code> 为 <code>failed</code>，<code>work_drafts</code> 与 <code>work_versions</code> 保持未改动；切换到「② 旧版本不受影响」可看到旧快照照常启动，切换到「③ 重新绑定并发布」可看到修复后写入新版本。
              </p>
            ) : (
              <p className={styles.flowNote}>
                局部修改只替换场景元素并复用原有 <code>action_put_midnight_snack</code>；切换到「② 复核并发布快照」查看同事务写草稿与版本快照，切换到「③ 按版本 ID 打开试玩」查看独立会话初始化。
              </p>
            )}
          </div>
        )}
      </div>

      <p className={styles.traceFootnote}>
        切换上方场景与阶段选项即可高亮循环对应链路 · 点击任意节点查看代码与表读写 · <a href="#recording">观看真实操作录屏</a>
      </p>
    </div>
  );
}
