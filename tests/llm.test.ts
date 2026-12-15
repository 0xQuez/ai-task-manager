import { createCompleter, readLlmConfig } from "../supabase/functions/_shared/llm";
import { LlmError } from "../supabase/functions/_shared/handler";

const env = (vars: Record<string, string>) => (n: string) => vars[n];

describe("readLlmConfig", () => {
  it("defaults to DeepSeek's API and deepseek-chat", () => {
    expect(readLlmConfig(env({ LLM_API_KEY: "k" }))).toEqual({ apiKey: "k", baseUrl: "https://api.deepseek.com", model: "deepseek-chat" });
  });
  it("uses the configured gateway and model, trimming a trailing slash", () => {
    const c = readLlmConfig(env({ LLM_API_KEY: "k", LLM_BASE_URL: "https://inference-api.nousresearch.com/v1/", LLM_MODEL: "deepseek/deepseek-v4.1-flash-1017" }));
    expect(c).toEqual({ apiKey: "k", baseUrl: "https://inference-api.nousresearch.com/v1", model: "deepseek/deepseek-v4.1-flash-1017" });
  });
  it("falls back to the legacy DEEPSEEK_API_KEY", () => {
    expect(readLlmConfig(env({ DEEPSEEK_API_KEY: "legacy" })).apiKey).toBe("legacy");
  });
  it("throws when no key is set", () => {
    expect(() => readLlmConfig(env({}))).toThrow(/LLM_API_KEY/);
  });
});

describe("createCompleter", () => {
  const cfg = { apiKey: "secret", baseUrl: "https://gw.example/v1", model: "m" };

  it("POSTs to {base}/chat/completions in JSON mode and returns the content", async () => {
    const fetchFn = jest.fn(async () => new Response(JSON.stringify({ choices: [{ message: { content: '{"tasks":[]}' } }] })));
    const out = await createCompleter(cfg, 5000, fetchFn as unknown as typeof fetch)([{ role: "user", content: "hi" }]);
    expect(out).toBe('{"tasks":[]}');
    const [url, init] = fetchFn.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://gw.example/v1/chat/completions");
    expect((init.headers as Record<string, string>).Authorization).toBe("Bearer secret");
    const body = JSON.parse(init.body as string);
    expect(body).toMatchObject({ model: "m", response_format: { type: "json_object" } });
  });

  it("joins content parts when the gateway returns an array", async () => {
    const fetchFn = jest.fn(async () => new Response(JSON.stringify({ choices: [{ message: { content: [{ type: "text", text: '{"tasks":' }, { type: "text", text: "[]}" }] } }] })));
    expect(await createCompleter(cfg, 5000, fetchFn as unknown as typeof fetch)([])).toBe('{"tasks":[]}');
  });

  it("maps provider status codes and timeouts to LlmError", async () => {
    const busy = jest.fn(async () => new Response("slow down", { status: 429 }));
    await expect(createCompleter(cfg, 5000, busy as unknown as typeof fetch)([])).rejects.toMatchObject({ kind: "provider", status: 429 });
    const timeout = jest.fn(async () => { throw new DOMException("t", "TimeoutError"); });
    await expect(createCompleter(cfg, 5000, timeout as unknown as typeof fetch)([])).rejects.toBeInstanceOf(LlmError);
    await expect(createCompleter(cfg, 5000, timeout as unknown as typeof fetch)([])).rejects.toMatchObject({ kind: "timeout" });
  });
});
