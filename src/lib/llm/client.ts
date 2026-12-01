import { createOpenAI } from "@ai-sdk/openai";

export type LlmRuntimeOverride = {
  apiKey?: string;
  baseURL?: string;
  model?: string;
};

export function resolveLlmConfig(override?: LlmRuntimeOverride, purpose: "chat" | "agent" = "chat") {
  const localKey = typeof override?.apiKey === "string" ? override.apiKey.trim() : "";
  const apiKey = localKey || (
    process.env.LLM_API_KEY ||
    process.env.AI_GATEWAY_API_KEY ||
    process.env.OPENAI_API_KEY ||
    ""
  ).trim();
  const defaultUrl = apiKey.startsWith("vck_")
    ? "https://ai-gateway.vercel.sh/v1"
    : "https://api.openai.com/v1";
  // Keep a browser-supplied endpoint paired with its browser-supplied key.
  const baseURL = localKey
    ? (typeof override?.baseURL === "string" && override.baseURL.trim()) || defaultUrl
    : (process.env.LLM_BASE_URL || process.env.OPENAI_BASE_URL || "").trim() || defaultUrl;
  const isGateway = baseURL.startsWith("https://ai-gateway.vercel.sh/");
  const defaultModel =
    isGateway ? "openai/gpt-4o-mini" : "gpt-4o-mini";
  const configuredModel = localKey
    ? (typeof override?.model === "string" ? override.model : "")
    : (purpose === "agent" && process.env.AGENT_MODEL) || process.env.LLM_MODEL || "";
  const model = configuredModel.trim() || defaultModel;

  return {
    configured: apiKey.length > 0,
    apiKey,
    baseURL,
    model,
  };
}

export function getLanguageModel(override?: LlmRuntimeOverride, purpose: "chat" | "agent" = "chat") {
  const cfg = resolveLlmConfig(override, purpose);
  if (!cfg.configured) {
    return null;
  }
  const provider = createOpenAI({
    apiKey: cfg.apiKey,
    baseURL: cfg.baseURL,
    compatibility: "compatible",
  });
  return {
    model: provider.chat(cfg.model),
    config: {
      baseURL: cfg.baseURL,
      model: cfg.model,
    },
  };
}
