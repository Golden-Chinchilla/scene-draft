"use client";

import { useRef, useState } from "react";
import { Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";

export function DeleteWorkButton({ workId, title }: { workId: string; title: string }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const router = useRouter();

  async function remove() {
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/works/${encodeURIComponent(workId)}`, { method: "DELETE" });
      if (!response.ok) {
        const data = await response.json().catch(() => null);
        throw new Error(data?.error || "删除失败，请重试。");
      }
      dialog.current?.close();
      router.refresh();
    } catch (error) {
      setError(error instanceof Error ? error.message : "删除失败，请重试。");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <button
        type="button"
        aria-label={`删除作品：${title}`}
        title="删除作品"
        className="rounded-md border bg-white p-2 text-[#777068] hover:bg-[#fff1ee] hover:text-[#a52a1e]"
        onClick={() => { setError(""); dialog.current?.showModal(); }}
      >
        <Trash2 aria-hidden="true" className="size-4" />
      </button>
      <dialog
        ref={dialog}
        aria-labelledby={`delete-title-${workId}`}
        aria-describedby={`delete-description-${workId}`}
        className="m-auto w-[calc(100%-2rem)] max-w-md rounded-xl border bg-white p-5 text-[#171614] shadow-lg backdrop:bg-black/40"
        onCancel={(event) => { if (busy) event.preventDefault(); }}
      >
        <h2 id={`delete-title-${workId}`} className="font-semibold">删除「{title}」？</h2>
        <p id={`delete-description-${workId}`} className="mt-2 text-sm text-[#5c5952]">
          草稿、发布版本和试玩记录都会删除，已分享的试玩链接也将失效。
        </p>
        {error && <p role="alert" className="mt-2 text-sm text-[#a52a1e]">{error}</p>}
        <div className="mt-5 flex justify-end gap-2">
          <button type="button" disabled={busy} onClick={() => dialog.current?.close()}
            className="rounded-md border px-3 py-2 text-sm" autoFocus>取消</button>
          <button type="button" disabled={busy} onClick={remove}
            className="rounded-md bg-[#a52a1e] px-3 py-2 text-sm font-medium text-white hover:bg-[#8c2319] disabled:opacity-60">
            {busy ? "正在删除…" : "确认删除"}
          </button>
        </div>
      </dialog>
    </>
  );
}
