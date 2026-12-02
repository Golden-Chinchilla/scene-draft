"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, X } from "lucide-react";
import * as m from "motion/react-m";
import { PressButton, useEnterMotion } from "@/components/InteractionMotion";

export function CreateWorkButton() {
  const router = useRouter();
  const modalMotion = useEnterMotion(true, 8);
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [characterName, setCharacterName] = useState("");
  const [description, setDescription] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || submitting) return;
    setSubmitting(true);
    setError("");
    try {
      const res = await fetch("/api/works", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
          characterName: characterName.trim() || undefined,
          description: description.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (res.ok && data.work?.id) {
        router.push(`/editor/${data.work.id}`);
        return;
      }
      setError(data.error || "新建作品失败，请重试。");
    } catch {
      setError("新建作品失败，请重试。");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <PressButton
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex items-center gap-1.5 rounded-md bg-[#c2410c] px-3.5 py-1.5 text-xs font-medium text-white transition-colors duration-150 hover:bg-[#9a3412]"
      >
        <Plus className="h-3.5 w-3.5" />
        <span>新建作品</span>
      </PressButton>

      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#171614]/35 p-4 backdrop-blur-[2px]">
          <m.form {...modalMotion} onSubmit={handleCreate} className="w-full max-w-md rounded-xl border border-[#e5e2da] bg-white p-6 shadow-sm">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-[#171614]">新建互动作品</h3>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-md p-1 text-[#8c887e] transition-colors duration-150 hover:bg-[#f2f0eb] hover:text-[#171614]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-4">
              <div>
                <label htmlFor="work-name" className="mb-1.5 block text-xs font-medium text-[#5c5952]">
                  作品名称
                </label>
                <input
                  type="text"
                  required
                  maxLength={60}
                  id="work-name"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="例如：深夜便利店奇遇"
                  className="w-full rounded-md border border-[#e5e2da] bg-white px-3 py-2 text-xs text-[#171614] placeholder:text-[#8c887e] outline-none transition-colors duration-150 focus:border-[#171614]"
                />
              </div>
              <div>
                <label htmlFor="character-name" className="mb-1.5 block text-xs font-medium text-[#5c5952]">
                  主角名
                </label>
                <input
                  type="text"
                  maxLength={30}
                  id="character-name"
                  value={characterName}
                  onChange={(e) => setCharacterName(e.target.value)}
                  placeholder="默认：主角"
                  className="w-full rounded-md border border-[#e5e2da] bg-white px-3 py-2 text-xs text-[#171614] placeholder:text-[#8c887e] outline-none transition-colors duration-150 focus:border-[#171614]"
                />
              </div>
              <div>
                <label htmlFor="work-description" className="mb-1.5 block text-xs font-medium text-[#5c5952]">
                  简介
                </label>
                <textarea
                  rows={2}
                  maxLength={300}
                  id="work-description"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="填写故事背景，这段文字会作为开场旁白。"
                  className="w-full resize-none rounded-md border border-[#e5e2da] bg-white px-3 py-2 text-xs text-[#171614] placeholder:text-[#8c887e] outline-none transition-colors duration-150 focus:border-[#171614]"
                />
              </div>
            </div>
            {error && <p role="alert" className="mt-3 text-xs text-[#b91c1c]">{error}</p>}
            <div className="mt-6 flex justify-end gap-2 border-t border-[#e5e2da] pt-4">
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-md border border-[#e5e2da] bg-white px-3 py-1.5 text-xs font-medium text-[#5c5952] transition-colors duration-150 hover:bg-[#f2f0eb]"
              >
                取消
              </button>
              <button
                type="submit"
                disabled={submitting || !title.trim()}
                className="rounded-md bg-[#c2410c] px-4 py-1.5 text-xs font-medium text-white transition-colors duration-150 hover:bg-[#9a3412] disabled:opacity-40"
              >
                {submitting ? "创建中..." : "创建并进入编辑器"}
              </button>
            </div>
          </m.form>
        </div>
      )}
    </>
  );
}
