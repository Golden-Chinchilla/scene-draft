import { ChevronDown } from "lucide-react";
import type { ReactNode } from "react";
import type { StateCondition, StateValue, WorkDocument } from "@/lib/schema/work";

export const fieldClass =
  "min-h-9 w-full rounded-md border border-[#e5e2da] bg-white px-3 py-2 text-sm text-[#171614] outline-none focus:border-[#c2410c] focus:ring-2 focus:ring-[#c2410c]/15";
export const secondaryButtonClass =
  "rounded-md border border-[#e5e2da] bg-white px-2.5 py-1.5 text-xs font-medium text-[#5c5952] hover:bg-[#f2f0eb] disabled:opacity-40";

export const fieldGrid = "grid gap-3 sm:grid-cols-2";

export function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-3 rounded-lg border border-[#e5e2da] bg-white p-4 sm:p-5">
      <h3 className="text-sm font-semibold text-[#171614]">{title}</h3>
      {children}
    </section>
  );
}

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block min-w-0 space-y-1.5">
      <span className="block text-xs font-medium text-[#5c5952]">{label}</span>
      {children}
    </label>
  );
}

export function TextField({ label, value, onChange, required, rows }: {
  label: string;
  value?: string;
  onChange: (value: string) => void;
  required?: boolean;
  rows?: number;
}) {
  return (
    <Field label={label}>
      {rows ? (
        <textarea className={fieldClass} rows={rows} value={value ?? ""} required={required}
          onChange={(event) => onChange(event.target.value)} />
      ) : (
        <input className={fieldClass} value={value ?? ""} required={required}
          onChange={(event) => onChange(event.target.value)} />
      )}
    </Field>
  );
}

export function NumberField({ label, value, onChange, min, max, integer }: {
  label: string;
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  integer?: boolean;
}) {
  return (
    <Field label={label}>
      <input type="number" className={fieldClass} required step={integer ? 1 : "any"}
        min={min} max={max} value={Number.isNaN(value) ? "" : value}
        onChange={(event) => onChange(event.target.valueAsNumber)} />
    </Field>
  );
}

export type Choice<T extends string = string> = { value: T; label: string };

export function SelectField<T extends string>({ label, value, options, onChange, placeholder, required }: {
  label: string;
  value: T | "";
  options: readonly Choice<T>[];
  onChange: (value: T) => void;
  placeholder?: string;
  required?: boolean;
}) {
  return (
    <Field label={label}>
      <span className="relative block">
        <select
          className={`editor-select ${fieldClass} cursor-pointer appearance-none pr-9 disabled:cursor-not-allowed disabled:opacity-60`}
          value={value}
          required={required}
          onChange={(event) => onChange(event.target.value as T)}
        >
          {placeholder && <option value="">{placeholder}</option>}
          {value && !options.some((option) => option.value === value) && (
            <option value={value}>当前值（{value}）</option>
          )}
          {options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
        </select>
        <ChevronDown
          aria-hidden="true"
          className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#5c5952]"
        />
      </span>
    </Field>
  );
}

export function Toggle({ label, checked, onChange }: {
  label: string;
  checked: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <label className="inline-flex items-center gap-2 text-xs font-medium text-[#5c5952]">
      <input type="checkbox" className="h-4 w-4 accent-[#c2410c]" checked={checked}
        onChange={(event) => onChange(event.target.checked)} />
      {label}
    </label>
  );
}

export function getStateChoices(work: WorkDocument): Choice[] {
  const states = new Map(Object.keys(work.opening.initialState).map((key) => [key, key]));
  for (const state of work.stateSchema) states.set(state.key, state.label);
  return Array.from(states, ([value, label]) => ({ value, label }));
}

export function initialValue(work: WorkDocument, key: string): StateValue {
  return work.opening.initialState[key] ?? work.stateSchema.find((state) => state.key === key)?.defaultValue ?? "";
}

export function StateValueField({ value, onChange }: {
  value: StateValue;
  onChange: (value: StateValue) => void;
}) {
  if (typeof value === "number") return <NumberField label="数值" value={value} onChange={onChange} />;
  if (typeof value === "boolean") {
    return (
      <SelectField label="取值" value={value ? "yes" : "no"}
        options={[{ value: "yes", label: "是 / 已完成" }, { value: "no", label: "否 / 未完成" }]}
        onChange={(choice) => onChange(choice === "yes")} />
    );
  }
  return <TextField label="文字内容" value={value} onChange={onChange} />;
}

const operatorOptions: Choice<StateCondition["operator"]>[] = [
  { value: "eq", label: "等于" }, { value: "neq", label: "不等于" },
  { value: "gt", label: "大于" }, { value: "gte", label: "大于或等于" },
  { value: "lt", label: "小于" }, { value: "lte", label: "小于或等于" },
];

export function ConditionFields({ label, work, value, onChange, required = false }: {
  label: string;
  work: WorkDocument;
  value?: StateCondition;
  onChange: (value: StateCondition | undefined) => void;
  required?: boolean;
}) {
  const choices = getStateChoices(work);
  const key = value?.key || "";
  return (
    <div className={fieldGrid}>
      <SelectField label={label} value={key} options={choices} required={required}
        placeholder={required ? "选择一个游玩状态" : "不限制"} onChange={(next) =>
          onChange(next ? { key: next, operator: "eq", value: initialValue(work, next) } : undefined)
        } />
      {value && (
        <>
          <SelectField label="判断方式" value={value.operator}
            options={typeof value.value === "number" ? operatorOptions : operatorOptions.slice(0, 2)}
            onChange={(operator) => onChange({ ...value, operator })} />
          <StateValueField value={value.value} onChange={(next) => onChange({ ...value, value: next })} />
        </>
      )}
    </div>
  );
}
