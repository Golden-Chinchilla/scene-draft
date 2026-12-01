"use client";

import { useEffect, useState } from "react";
import { X } from "lucide-react";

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
    const saved = raw ? JSON.parse(raw) : null;
    if (typeof saved?.apiKey !== "string" || !saved.apiKey.trim()) return {};
    return {
      apiKey: saved.apiKey,
      baseURL: typeof saved.baseURL === "string" ? saved.baseURL : undefined,
      model: typeof saved.model === "string" ? saved.model : undefined,
    };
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
  const [baseURL, setBaseURL] = useState("");
  const [model, setModel] = useState("");
  const [saved, setSaved] = useState<ClientLlmOverride>({});
  const [error, setError] = useState("");

  useEffect(() => {
    setSaved(loadClientLlmOverride());
  }, []);

  const hasLive = Boolean(saved.apiKey || serverConfigured);
  const activeModel = saved.apiKey ? saved.model || "本地配置" : serverModel || "服务端配置";

  const handleOpen = () => {
    const current = loadClientLlmOverride();
    setSaved(current);
    setApiKey(current.apiKey ?? "");
    setBaseURL(current.baseURL ?? "");
    setModel(current.model ?? "");
    setError("");
    setOpen(true);
  };

  const persist = (payload: ClientLlmOverride) => {
    try {
      if (payload.apiKey) {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
      } else {
        window.localStorage.removeItem(STORAGE_KEY);
      }
      setSaved(payload);
      setOpen(false);
    } catch {
      setError("浏览器无法保存模型配置。");
    }
  };

  const handleSave = () => {
    const key = apiKey.trim();
    if (!key && (baseURL.trim() || model.trim())) {
      setError("使用自定义 Base URL 或模型时，请填写对应的 API Key。");
      return;
    }
    persist({
      apiKey: key || undefined,
      baseURL: baseURL.trim() || undefined,
      model: model.trim() || undefined,
    });
  };

  return (
    <>
      <button
        type="button"
        onClick={handleOpen}
        className="inline-flex items-center gap-2 rounded-md border border-[#e5e2da] bg-white px-2.5 py-1.5 text-xs font-medium text-[#171614] transition-colors duration-150 hover:border-[#d1cdc3] hover:bg-[#f2f0eb]"
      >
        <span
          className={`h-1.5 w-1.5 rounded-full ${
            hasLive ? "bg-[#15803d]" : "bg-[#a16207]"
          }`}
        />
        <span className="font-mono text-[11px]">
          {hasLive ? activeModel : "未配置模型"}
        </span>
      </button>

      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#171614]/35 p-4 backdrop-blur-[2px]">
          <div className="w-full max-w-md rounded-xl border border-[#e5e2da] bg-white p-6 shadow-sm">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-[#171614]">
                模型运行时配置
              </h3>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-md p-1 text-[#8c887e] transition-colors duration-150 hover:bg-[#f2f0eb] hover:text-[#171614]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <p className="mb-5 text-xs leading-relaxed text-[#5c5952]">
              支持任意 OpenAI 兼容接口。此处填写的配置仅保存在当前浏览器，留空时将使用默认模型配置。
            </p>

            <div className="space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#5c5952]">
                  API Key
                </label>
                <input
                  type="password"
                  value={apiKey}
                  onChange={(e) => setApiKey(e.target.value)}
                  placeholder="留空则使用服务端环境变量"
                  className="w-full rounded-md border border-[#e5e2da] bg-white px-3 py-2 text-xs text-[#171614] placeholder:text-[#8c887e] outline-none transition-colors duration-150 focus:border-[#171614]"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#5c5952]">
                  Base URL
                </label>
                <input
                  type="text"
                  value={baseURL}
                  onChange={(e) => setBaseURL(e.target.value)}
                  placeholder="留空则根据 API Key 选择默认地址"
                  className="w-full rounded-md border border-[#e5e2da] bg-white px-3 py-2 font-mono text-xs text-[#171614] placeholder:text-[#8c887e] outline-none transition-colors duration-150 focus:border-[#171614]"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#5c5952]">
                  Model
                </label>
                <input
                  type="text"
                  value={model}
                  onChange={(e) => setModel(e.target.value)}
                  placeholder="留空则使用默认模型"
                  className="w-full rounded-md border border-[#e5e2da] bg-white px-3 py-2 font-mono text-xs text-[#171614] placeholder:text-[#8c887e] outline-none transition-colors duration-150 focus:border-[#171614]"
                />
              </div>
            </div>

            {error && <p role="alert" className="mt-3 text-xs text-[#b91c1c]">{error}</p>}
            <div className="mt-6 flex items-center justify-between border-t border-[#e5e2da] pt-4">
              <button
                type="button"
                onClick={() => persist({})}
                className="text-xs text-[#8c887e] transition-colors duration-150 hover:text-[#171614]"
              >
                清除本地覆盖
              </button>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="rounded-md border border-[#e5e2da] bg-white px-3 py-1.5 text-xs font-medium text-[#5c5952] transition-colors duration-150 hover:bg-[#f2f0eb]"
                >
                  取消
                </button>
                <button
                  type="button"
                  onClick={handleSave}
                  className="rounded-md bg-[#c2410c] px-3.5 py-1.5 text-xs font-medium text-white transition-colors duration-150 hover:bg-[#9a3412]"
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
