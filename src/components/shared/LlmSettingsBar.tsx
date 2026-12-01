"use client";

import { useEffect, useState } from "react";
import { KeyRound, X, CheckCircle2, AlertCircle } from "lucide-react";

export type ClientLlmOverride = {
  apiKey?: string;
  baseURL?: string;
  model?: string;
};

const STORAGE_KEY = "scenedraft_llm_override_v1";

export function loadClientLlmOverride(): ClientLlmOverride {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as ClientLlmOverride) : {};
  } catch {
    return {};
  }
}

export function LlmSettingsButton({
  serverConfigured,
  serverModel,
}: {
  serverConfigured?: boolean;
  serverModel?: string;
}) {
  const [open, setOpen] = useState(false);
  const [apiKey, setApiKey] = useState("");
  const [baseURL, setBaseURL] = useState("https://api.openai.com/v1");
  const [model, setModel] = useState("gpt-4o-mini");

  useEffect(() => {
    const saved = loadClientLlmOverride();
    if (saved.apiKey) setApiKey(saved.apiKey);
    if (saved.baseURL) setBaseURL(saved.baseURL);
    if (saved.model) setModel(saved.model);
  }, []);

  const hasLive = Boolean(apiKey.trim() || serverConfigured);

  const handleSave = () => {
    const payload: ClientLlmOverride = {
      apiKey: apiKey.trim() || undefined,
      baseURL: baseURL.trim() || undefined,
      model: model.trim() || undefined,
    };
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    setOpen(false);
  };

  const handleClear = () => {
    setApiKey("");
    setBaseURL("https://api.openai.com/v1");
    setModel("gpt-4o-mini");
    window.localStorage.removeItem(STORAGE_KEY);
    setOpen(false);
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-900/90 px-2.5 py-1.5 text-xs font-medium text-zinc-200 transition hover:border-violet-500/50 hover:bg-zinc-800"
      >
        {hasLive ? (
          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
        ) : (
          <AlertCircle className="h-3.5 w-3.5 text-amber-400" />
        )}
        <span>{hasLive ? `模型: ${model || serverModel || "已配置"}` : "配置大模型 Key"}</span>
      </button>

      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-zinc-800 bg-zinc-950 p-5 shadow-2xl">
            <div className="mb-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <KeyRound className="h-4 w-4 text-violet-400" />
                <h3 className="text-sm font-semibold text-zinc-100">
                  大模型运行时配置（OpenAI 兼容接口）
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-md p-1 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <p className="mb-4 text-xs leading-relaxed text-zinc-400">
              优先使用此处填写的配置（仅保存在浏览器 localStorage）；留空时自动读取服务端{" "}
              <code className="rounded bg-zinc-900 px-1 py-0.5 text-zinc-300">.env</code> 中的{" "}
              <code className="rounded bg-zinc-900 px-1 py-0.5 text-zinc-300">LLM_API_KEY</code>。
              未配置时将自动启用本地回退模式用于演示架构链路。
            </p>

            <div className="space-y-3">
              <div>
                <label className="mb-1 block text-xs text-zinc-400">API Key</label>
                <input
                  type="password"
                  value={apiKey}
                  onChange={(e) => setApiKey(e.target.value)}
                  placeholder="sk-..."
                  className="w-full rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs text-zinc-100 outline-none focus:border-violet-500"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-zinc-400">Base URL</label>
                <input
                  type="text"
                  value={baseURL}
                  onChange={(e) => setBaseURL(e.target.value)}
                  placeholder="https://api.openai.com/v1 或 DeepSeek / OpenRouter 端点"
                  className="w-full rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs text-zinc-100 outline-none focus:border-violet-500"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-zinc-400">Model</label>
                <input
                  type="text"
                  value={model}
                  onChange={(e) => setModel(e.target.value)}
                  placeholder="gpt-4o-mini / deepseek-chat / gemini-2.5-flash"
                  className="w-full rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs text-zinc-100 outline-none focus:border-violet-500"
                />
              </div>
            </div>

            <div className="mt-5 flex items-center justify-between">
              <button
                type="button"
                onClick={handleClear}
                className="text-xs text-zinc-400 hover:text-zinc-200"
              >
                清空本地配置
              </button>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="rounded-lg border border-zinc-800 px-3 py-1.5 text-xs text-zinc-300 hover:bg-zinc-900"
                >
                  取消
                </button>
                <button
                  type="button"
                  onClick={handleSave}
                  className="rounded-lg bg-violet-600 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-violet-500"
                >
                  保存配置
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
