"use client";

import { useState } from "react";
import type {
  ActionDefinition, ActionEffect, Character, LorebookEntry, PageDefinition, WorkDocument,
} from "@/lib/schema/work";
import {
  type Choice, ConditionFields, fieldGrid, getStateChoices, initialValue, NumberField,
  secondaryButtonClass, Section, SelectField, StateValueField, TextField, Toggle,
} from "./EditorFields";
import { PageEditorFields } from "./PageEditorFields";

export type EditableObject =
  | { kind: "character"; value: Character }
  | { kind: "page"; value: PageDefinition }
  | { kind: "action"; value: ActionDefinition }
  | { kind: "lorebook"; value: LorebookEntry };

const objectLabels = { page: "页面", action: "互动动作", character: "角色", lorebook: "世界书条目" };

export const lorebookModes: Choice<LorebookEntry["trigger"]["mode"]>[] = [
  { value: "keywords_any", label: "包含任一关键词" },
  { value: "keywords_all", label: "包含全部关键词" },
  { value: "state_match", label: "满足游玩状态" },
  { value: "always", label: "始终生效" },
];

const effectTypes: Choice<ActionEffect["type"]>[] = [
  { value: "set_state", label: "设置游玩状态" },
  { value: "increment_state", label: "调整数值" },
  { value: "navigate", label: "跳转到页面" },
  { value: "append_system_event", label: "记录场景事件" },
  { value: "toast", label: "显示提示" },
];

export function ObjectEditor({ initial, work, busy, saving, error, onSave }: {
  initial: EditableObject;
  work: WorkDocument;
  busy: boolean;
  saving: boolean;
  error: string | null;
  onSave: (object: EditableObject) => void;
}) {
  const [draft, setDraft] = useState(initial);
  const name = "name" in initial.value ? initial.value.name : initial.value.title;

  return (
    <form className="mx-auto max-w-2xl" onSubmit={(event) => {
      event.preventDefault();
      if (!busy) onSave(draft);
    }}>
      <div className="mb-5 flex items-end justify-between gap-3">
        <div className="min-w-0">
          <p className="mb-1 text-xs font-medium text-[#8c887e]">{objectLabels[draft.kind]}</p>
          <h2 className="break-words text-xl font-semibold tracking-tight text-[#171614]">{name}</h2>
        </div>
        <button type="submit" disabled={busy || draft === initial}
          className="shrink-0 rounded-md bg-[#c2410c] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#9a3412] disabled:opacity-40">
          {saving ? "保存中…" : "保存草稿"}
        </button>
      </div>

      {error && (
        <p role="alert" className="mb-4 rounded-md border border-[#fecaca] bg-[#fef2f2] p-3 text-sm text-[#b91c1c]">
          {error}
        </p>
      )}

      <fieldset disabled={busy} className="min-w-0 space-y-4">
        {draft.kind === "action" && <ActionFields action={draft.value} work={work}
          onChange={(value) => setDraft({ ...draft, value })} />}
        {draft.kind === "page" && <PageEditorFields page={draft.value} work={work}
          onChange={(value) => setDraft({ ...draft, value })} />}
        {draft.kind === "character" && <CharacterFields character={draft.value}
          onChange={(value) => setDraft({ ...draft, value })} />}
        {draft.kind === "lorebook" && <LorebookFields entry={draft.value} work={work}
          onChange={(value) => setDraft({ ...draft, value })} />}
      </fieldset>
    </form>
  );
}

function ActionFields({ action, work, onChange }: {
  action: ActionDefinition;
  work: WorkDocument;
  onChange: (value: ActionDefinition) => void;
}) {
  const states = getStateChoices(work);
  const counters = states.filter(({ value }) => typeof initialValue(work, value) === "number");
  const flags = states.filter(({ value }) => typeof initialValue(work, value) === "boolean");
  const availableEffects = effectTypes.filter(({ value }) =>
    (value !== "increment_state" || counters.length > 0) && (value !== "set_state" || states.length > 0)
  );

  function newEffect(type: ActionEffect["type"]): ActionEffect {
    switch (type) {
      case "set_state": {
        const key = states[0]?.value ?? "";
        return { type, key, value: initialValue(work, key) };
      }
      case "increment_state":
        return { type, key: counters[0]?.value ?? "", delta: 1 };
      case "navigate":
        return { type, targetPageId: work.opening.initialPageId };
      case "append_system_event":
        return { type, text: "" };
      case "toast":
        return { type, message: "" };
    }
  }

  return (
    <>
      <Section title="基本信息">
        <TextField label="动作名称" value={action.name} required onChange={(name) => onChange({ ...action, name })} />
        <TextField label="动作说明" value={action.description} rows={2} onChange={(description) => onChange({ ...action, description })} />
      </Section>
      <Section title="玩家触发后">
        {action.effects.map((effect, index) => {
          const update = (next: ActionEffect) => onChange({
            ...action, effects: action.effects.map((item, i) => i === index ? next : item),
          });
          return (
            <div key={index} className="space-y-3 rounded-md border border-[#e5e2da] bg-[#f9f8f5] p-3">
              <div className="flex items-center justify-between gap-2">
                <h4 className="text-xs font-medium text-[#5c5952]">{effectTypes.find((item) => item.value === effect.type)?.label}</h4>
                <button type="button" className={secondaryButtonClass} aria-label={`移除效果 ${index + 1}`}
                  disabled={action.effects.length === 1}
                  onClick={() => onChange({ ...action, effects: action.effects.filter((_, i) => i !== index) })}>移除</button>
              </div>
              <div className={fieldGrid}>
                <SelectField label="效果类型" value={effect.type} options={availableEffects}
                  onChange={(type) => update(newEffect(type))} />
                {effect.type === "set_state" && (
                  <>
                    <SelectField label="游玩状态" value={effect.key} options={states} required placeholder="选择状态"
                      onChange={(key) => update({ ...effect, key, value: initialValue(work, key) })} />
                    <StateValueField value={effect.value} onChange={(value) => update({ ...effect, value })} />
                  </>
                )}
                {effect.type === "increment_state" && (
                  <>
                    <SelectField label="调整哪项数值" value={effect.key} options={counters} required placeholder="选择数值"
                      onChange={(key) => update({ ...effect, key })} />
                    <NumberField label="增减值（负数表示减少）" value={effect.delta}
                      onChange={(delta) => update({ ...effect, delta })} />
                  </>
                )}
                {effect.type === "navigate" && (
                  <SelectField label="目标页面" value={effect.targetPageId} required placeholder="选择页面"
                    options={work.pages.map(({ id, title }) => ({ value: id, label: title }))}
                    onChange={(targetPageId) => update({ ...effect, targetPageId })} />
                )}
              </div>
              {effect.type === "append_system_event" && (
                <TextField label="事件内容" value={effect.text} rows={3} required onChange={(text) => update({ ...effect, text })} />
              )}
              {effect.type === "toast" && (
                <TextField label="提示文字" value={effect.message} required onChange={(message) => update({ ...effect, message })} />
              )}
            </div>
          );
        })}
        <button type="button" className={secondaryButtonClass}
          onClick={() => onChange({ ...action, effects: [...action.effects, newEffect("toast")] })}>添加效果</button>
      </Section>
      <Section title="触发条件">
        <ConditionFields label="只有满足此状态时才可触发" work={work} value={action.condition}
          onChange={(condition) => onChange({ ...action, condition })} />
        <SelectField label="标记完成后仅触发一次" value={action.onceStateKey ?? ""} options={flags}
          placeholder="允许重复触发" onChange={(key) => onChange({ ...action, onceStateKey: key || undefined })} />
        {action.onceStateKey && (
          <TextField label="重复点击时的提示" value={action.completedLabel}
            onChange={(completedLabel) => onChange({ ...action, completedLabel })} />
        )}
      </Section>
    </>
  );
}

const characterFields = [
  { key: "name", label: "角色姓名" }, { key: "handle", label: "账号昵称" },
  { key: "role", label: "角色身份" }, { key: "statusBadge", label: "在线状态" },
  { key: "avatar", label: "头像图片地址" }, { key: "persona", label: "角色设定", rows: 4 },
  { key: "speakingStyle", label: "说话风格", rows: 3 }, { key: "relationship", label: "和玩家的关系", rows: 3 },
] as const satisfies readonly { key: keyof Character; label: string; rows?: number }[];

function CharacterFields({ character, onChange }: {
  character: Character;
  onChange: (value: Character) => void;
}) {
  return (
    <Section title="角色信息">
      {characterFields.map((field) => (
        <TextField key={field.key} label={field.label} value={character[field.key]}
          rows={"rows" in field ? field.rows : undefined} required={field.key !== "statusBadge" && field.key !== "avatar"}
          onChange={(value) => onChange({ ...character, [field.key]: value })} />
      ))}
    </Section>
  );
}

function LorebookFields({ entry, work, onChange }: {
  entry: LorebookEntry;
  work: WorkDocument;
  onChange: (value: LorebookEntry) => void;
}) {
  const [keywordsText, setKeywordsText] = useState(entry.trigger.keywords.join("\n"));
  const updateTrigger = (patch: Partial<LorebookEntry["trigger"]>) => onChange({
    ...entry, trigger: { ...entry.trigger, ...patch },
  });
  const matchesKeywords = entry.trigger.mode === "keywords_any" || entry.trigger.mode === "keywords_all";

  return (
    <>
      <Section title="条目内容">
        <TextField label="条目名称" value={entry.title} required onChange={(title) => onChange({ ...entry, title })} />
        <TextField label="设定正文" value={entry.content} rows={5} required onChange={(content) => onChange({ ...entry, content })} />
        <TextField label="给创作者的备注" value={entry.description} rows={2} onChange={(description) => onChange({ ...entry, description })} />
      </Section>
      <Section title="何时用于对话">
        <Toggle label="启用此条目" checked={entry.enabled} onChange={(enabled) => onChange({ ...entry, enabled })} />
        <div className={fieldGrid}>
          <SelectField label="触发方式" value={entry.trigger.mode} options={lorebookModes}
            onChange={(mode) => updateTrigger({ mode })} />
          <NumberField label="优先级（1–100）" value={entry.priority} min={1} max={100} integer
            onChange={(priority) => onChange({ ...entry, priority })} />
        </div>
        {matchesKeywords && (
          <TextField label="关键词（每行一个）" value={keywordsText} rows={4} required
            onChange={(text) => {
              setKeywordsText(text);
              updateTrigger({ keywords: text.split("\n").map((word) => word.trim()).filter(Boolean) });
            }} />
        )}
        <ConditionFields label="同时满足的游玩状态" work={work} value={entry.trigger.stateCondition}
          required={entry.trigger.mode === "state_match"}
          onChange={(stateCondition) => updateTrigger({ stateCondition })} />
      </Section>
    </>
  );
}
