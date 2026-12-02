import { createOpenAI } from "@ai-sdk/openai";

type ModelPurpose = "chat" | "agent";

export function resolveLlmConfig(purpose: ModelPurpose = "chat") {
  const apiKey = (
    process.env.LLM_API_KEY ||
    process.env.AI_GATEWAY_API_KEY ||
    process.env.OPENAI_API_KEY ||
    ""
  ).trim();
  const defaultUrl = apiKey.startsWith("vck_")
    ? "https://ai-gateway.vercel.sh/v1"
    : "https://api.openai.com/v1";
  const baseURL = (process.env.LLM_BASE_URL || process.env.OPENAI_BASE_URL || "").trim() || defaultUrl;
  const isGateway = baseURL.startsWith("https://ai-gateway.vercel.sh/");
  const defaultModel = isGateway ? "openai/gpt-4o-mini" : "gpt-4o-mini";
  const configuredModel = (purpose === "agent" && process.env.AGENT_MODEL) || process.env.LLM_MODEL || "";
  const model = configuredModel.trim() || defaultModel;

  return {
    configured: apiKey.length > 0,
    apiKey,
    baseURL,
    model,
  };
}

export function getLanguageModel(purpose: ModelPurpose = "chat") {
  const cfg = resolveLlmConfig(purpose);
  if (!cfg.configured) {
    return null;
  }
  const provider = createOpenAI({
    apiKey: cfg.apiKey,
    baseURL: cfg.baseURL,
    compatibility: "compatible",
  });
  return {
    model: provider.chat(cfg.model, purpose === "agent" ? { structuredOutputs: false } : undefined),
    config: {
      baseURL: cfg.baseURL,
      model: cfg.model,
    },
  };
}
