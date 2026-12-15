/**
 * OpenAI-compatible chat-completions client, configured by secrets so the
 * provider can be swapped without a code change:
 *   LLM_API_KEY   required. Provider key (server-side only).
 *   LLM_BASE_URL  optional, default https://api.deepseek.com
 *   LLM_MODEL     optional, default deepseek-chat
 * Legacy DEEPSEEK_API_KEY is accepted as a fallback for LLM_API_KEY.
 */
import { LlmError, type ChatMessage } from "./handler.ts";

export type LlmConfig = { apiKey: string; baseUrl: string; model: string };

export const DEFAULT_BASE_URL = "https://api.deepseek.com";
export const DEFAULT_MODEL = "deepseek-chat";

export function readLlmConfig(env: (name: string) => string | undefined): LlmConfig {
  const apiKey = env("LLM_API_KEY") ?? env("DEEPSEEK_API_KEY");
  if (!apiKey) throw new Error("LLM_API_KEY is not set");
  return {
    apiKey,
    baseUrl: (env("LLM_BASE_URL") || DEFAULT_BASE_URL).replace(/\/+$/, ""),
    model: env("LLM_MODEL") || DEFAULT_MODEL,
  };
}

export function createCompleter(config: LlmConfig, timeoutMs = 20_000, fetchFn: typeof fetch = fetch) {
  return async (messages: ChatMessage[]): Promise<string> => {
    let res: Response;
    try {
      res = await fetchFn(`${config.baseUrl}/chat/completions`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${config.apiKey}` },
        body: JSON.stringify({
          model: config.model,
          messages,
          temperature: 0,
          // Reasoning models spend output tokens thinking; leave headroom for the JSON.
          max_tokens: 4000,
          response_format: { type: "json_object" },
        }),
        signal: AbortSignal.timeout(timeoutMs),
      });
    } catch (e) {
      if (e instanceof DOMException && (e.name === "TimeoutError" || e.name === "AbortError")) {
        throw new LlmError("LLM timed out", "timeout");
      }
      throw new LlmError(`LLM unreachable: ${e}`, "network");
    }
    if (!res.ok) {
      const detail = (await res.text().catch(() => "")).slice(0, 300);
      throw new LlmError(`LLM HTTP ${res.status}: ${detail}`, "provider", res.status);
    }
    const body = await res.json().catch(() => null);
    const content = body?.choices?.[0]?.message?.content;
    // Some gateways return content as an array of parts instead of a string.
    if (Array.isArray(content)) {
      return content.map((p) => (typeof p === "string" ? p : (p?.text ?? ""))).join("");
    }
    return typeof content === "string" ? content : "";
  };
}
