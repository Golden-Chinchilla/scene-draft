import type { PageDefinition, QuickAction, SceneElement, WorkDocument } from "@/lib/schema/work";
import { createId } from "@/lib/utils";
import {
  ConditionFields, fieldGrid, getStateChoices, NumberField, Section, secondaryButtonClass,
  SelectField, TextField,
} from "./EditorFields";

const icons = [
  { value: "sofa", label: "沙发" },
  { value: "utensils", label: "餐具" },
  { value: "message-circle", label: "消息" },
];

function replaceAt<T>(list: T[], at: number, item: T) {
  return list.map((existing, index) => index === at ? item : existing);
}

export function PageEditorFields({ page, work, onChange }: {
  page: PageDefinition;
  work: WorkDocument;
  onChange: (value: PageDefinition) => void;
}) {
  const actions = Object.values(work.actions).map(({ id, name }) => ({ value: id, label: name }));
  const firstAction = actions[0]?.value ?? "";
  const editAction = (label: string, actionId: string, update: (id: string) => void) => (
    <SelectField label={label} value={actionId} options={actions} onChange={update}
      placeholder="选择触发的动作" required />
  );

  if (page.layout === "dm_chat") {
    return (
      <>
        <Section title="私信页面">
          <div className={fieldGrid}>
            <TextField label="页面名称" value={page.title} required onChange={(title) => onChange({ ...page, title })} />
            <TextField label="顶部副标题" value={page.headerSubtitle} onChange={(headerSubtitle) => onChange({ ...page, headerSubtitle })} />
          </div>
        </Section>
        <Section title="快捷入口">
          {page.quickActions.length === 0 && <p className="text-xs text-[#8c887e]">这个页面还没有快捷入口。</p>}
          {page.quickActions.map((entry, index) => {
            const update = (patch: Partial<QuickAction>) => onChange({
              ...page, quickActions: replaceAt(page.quickActions, index, { ...entry, ...patch }),
            });
            return (
              <div key={entry.id} className="space-y-3 rounded-md border border-[#e5e2da] bg-[#f9f8f5] p-3">
                <div className="flex items-center justify-between gap-2">
                  <h4 className="break-all text-xs font-medium">{entry.label || "新入口"}</h4>
                  <button type="button" className={secondaryButtonClass} aria-label={`移除入口 ${index + 1}`}
                    onClick={() => onChange({ ...page, quickActions: page.quickActions.filter((_, i) => i !== index) })}>移除</button>
                </div>
                <div className={fieldGrid}>
                  <TextField label="入口文字" value={entry.label} required onChange={(label) => update({ label })} />
                  {editAction("点击后执行", entry.actionId, (actionId) => update({ actionId }))}
                  <SelectField label="图标" value={entry.icon ?? ""} options={icons} placeholder="默认图标"
                    onChange={(icon) => update({ icon: icon || undefined })} />
                </div>
                <ConditionFields label="显示条件" work={work} value={entry.visibleWhen}
                  onChange={(visibleWhen) => update({ visibleWhen })} />
              </div>
            );
          })}
          <button type="button" className={secondaryButtonClass} disabled={!firstAction}
            onClick={() => onChange({
              ...page, quickActions: [...page.quickActions, { id: createId("entry"), label: "新入口", actionId: firstAction, style: "pill" }],
            })}>添加快捷入口</button>
        </Section>
      </>
    );
  }

  function addElement(kind: SceneElement["kind"]) {
    if (page.layout !== "interactive_scene") return;
    const id = createId("element");
    let element: SceneElement;
    switch (kind) {
      case "button":
        element = { kind, id, label: "新按钮", actionId: firstAction, position: "bottom_bar", style: "primary" };
        break;
      case "hotspot":
        element = { kind, id, label: "新热区", actionId: firstAction, rect: { x: 25, y: 55, width: 50, height: 20 }, pulse: true };
        break;
      case "status_badge":
        element = { kind, id, label: "新状态标记", stateKey: getStateChoices(work)[0]?.value ?? "", position: "top_left", trueText: "已完成", falseText: "未完成" };
        break;
    }
    onChange({ ...page, elements: [...page.elements, element] });
  }

  return (
    <>
      <Section title="场景页面">
        <div className={fieldGrid}>
          <TextField label="场景名称" value={page.title} required onChange={(title) => onChange({ ...page, title })} />
          <TextField label="时间与地点" value={page.ambientTag} onChange={(ambientTag) => onChange({ ...page, ambientTag })} />
        </div>
        <TextField label="场景描述" value={page.subtitle} rows={2} onChange={(subtitle) => onChange({ ...page, subtitle })} />
        <TextField label="背景图片地址" value={page.backgroundImage} required onChange={(backgroundImage) => onChange({ ...page, backgroundImage })} />
      </Section>
      <Section title="场景互动">
        {page.elements.length === 0 && <p className="text-xs text-[#8c887e]">这个场景还没有互动。</p>}
        {page.elements.map((entry, index) => (
          <div key={entry.id} className="space-y-3 rounded-md border border-[#e5e2da] bg-[#f9f8f5] p-3">
            <div className="flex items-center justify-between gap-2">
              <h4 className="break-all text-xs font-medium">
                {{ button: "按钮", hotspot: "可点击热区", status_badge: "状态标记" }[entry.kind]} · {entry.label}
              </h4>
              <button type="button" className={secondaryButtonClass} aria-label={`移除场景元素 ${index + 1}`}
                onClick={() => onChange({ ...page, elements: page.elements.filter((_, i) => i !== index) })}>移除</button>
            </div>
            <SceneFields entry={entry} work={work} actions={actions}
              onChange={(item) => onChange({ ...page, elements: replaceAt(page.elements, index, item) })} />
          </div>
        ))}
        <div className="flex flex-wrap gap-2">
          <button type="button" className={secondaryButtonClass} disabled={!firstAction} onClick={() => addElement("button")}>添加按钮</button>
          <button type="button" className={secondaryButtonClass} disabled={!firstAction} onClick={() => addElement("hotspot")}>添加热区</button>
          <button type="button" className={secondaryButtonClass} disabled={!getStateChoices(work).length} onClick={() => addElement("status_badge")}>添加状态标记</button>
        </div>
      </Section>
    </>
  );
}

function SceneFields({ entry, work, actions, onChange }: {
  entry: SceneElement;
  work: WorkDocument;
  actions: { value: string; label: string }[];
  onChange: (item: SceneElement) => void;
}) {
  const title = <TextField label="显示文字" value={entry.label} required onChange={(label) => onChange({ ...entry, label })} />;

  if (entry.kind === "status_badge") {
    return (
      <div className={fieldGrid}>
        {title}
        <SelectField label="跟踪状态" value={entry.stateKey} options={getStateChoices(work)} onChange={(stateKey) => onChange({ ...entry, stateKey })} />
        <TextField label="完成时显示" value={entry.trueText} onChange={(trueText) => onChange({ ...entry, trueText })} />
        <TextField label="未完成时显示" value={entry.falseText} onChange={(falseText) => onChange({ ...entry, falseText })} />
      </div>
    );
  }

  return (
    <>
      <div className={fieldGrid}>
        {title}
        <SelectField label="点击后执行" value={entry.actionId} options={actions} required placeholder="选择触发的动作"
          onChange={(actionId) => onChange({ ...entry, actionId })} />
        {entry.kind === "button" ? (
          <>
            <TextField label="按钮说明" value={entry.description} onChange={(description) => onChange({ ...entry, description })} />
            <SelectField label="图标" value={entry.icon ?? ""} options={icons} placeholder="默认图标"
              onChange={(icon) => onChange({ ...entry, icon: icon || undefined })} />
            <SelectField label="按钮样式" value={entry.style}
              options={[{ value: "primary", label: "主要" }, { value: "secondary", label: "次要" }, { value: "ghost", label: "次要（兼容旧版本）" }]}
              onChange={(style) => onChange({ ...entry, style })} />
          </>
        ) : (
          <TextField label="点击提示" value={entry.hint} onChange={(hint) => onChange({ ...entry, hint })} />
        )}
      </div>
      {entry.kind === "hotspot" && (
        <div className={fieldGrid}>
          {([
            ["x", "距左边 (%)", 0], ["y", "距顶部 (%)", 0],
            ["width", "宽度 (%)", 4], ["height", "高度 (%)", 4],
          ] as const).map(([key, label, min]) => (
            <NumberField key={key} label={label} min={min} max={100} value={entry.rect[key]}
              onChange={(value) => onChange({ ...entry, rect: { ...entry.rect, [key]: value } })} />
          ))}
        </div>
      )}
      <ConditionFields label="显示条件" work={work} value={entry.visibleWhen}
        onChange={(visibleWhen) => onChange({ ...entry, visibleWhen })} />
    </>
  );
}
