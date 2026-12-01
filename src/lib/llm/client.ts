import { createOpenAI } from "@ai-sdk/openai";

export type LlmRuntimeOverride = {
  apiKey?: string;
  baseURL?: string;
  model?: string;
};

export function resolveLlmConfig(override?: LlmRuntimeOverride, purpose: "chat" | "agent" = "chat") {
  const apiKey = (
    override?.apiKey ||
    process.env.LLM_API_KEY ||
    process.env.AI_GATEWAY_API_KEY ||
    process.env.OPENAI_API_KEY ||
    ""
  ).trim();
  const baseURL = (
    override?.baseURL ||
    process.env.LLM_BASE_URL ||
    process.env.OPENAI_BASE_URL ||
    (apiKey.startsWith("vck_") ? "https://ai-gateway.vercel.sh/v1" : "https://api.openai.com/v1")
  ).trim();
  const defaultModel =
    process.env.LLM_MODEL ||
    (baseURL.includes("ai-gateway.vercel.sh") ? "openai/gpt-4o-mini" : "gpt-4o-mini");
  const model = (
    override?.model ||
    (purpose === "agent" ? process.env.AGENT_MODEL || defaultModel : defaultModel)
  ).trim();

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
