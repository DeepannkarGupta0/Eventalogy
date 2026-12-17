const openAiInvokes: Array<{ modelName: string; behavior: "ok" | "429" | "503" | "400" }> = [];
const geminiInvokes: Array<{ model: string }> = [];

let nextOpenAiBehavior: "ok" | "429" | "503" | "400" = "ok";

jest.mock("@langchain/openai", () => ({
  ChatOpenAI: jest.fn().mockImplementation((cfg: any) => {
    const buildRunnable = () => ({
      modelName: cfg.modelName,
      invoke: jest.fn().mockImplementation(async () => {
        openAiInvokes.push({ modelName: cfg.modelName, behavior: nextOpenAiBehavior });
        if (nextOpenAiBehavior === "429") {
          const err: any = new Error("Request failed with status code 429");
          err.status = 429;
          throw err;
        }
        if (nextOpenAiBehavior === "503") {
          const err: any = new Error("Service Unavailable 503");
          err.status = 503;
          throw err;
        }
        if (nextOpenAiBehavior === "400") {
          const err: any = new Error("Bad Request 400");
          err.status = 400;
          throw err;
        }
        return { content: `openrouter:${cfg.modelName}` };
      }),
      bindTools: () => buildRunnable(),
      withStructuredOutput: () => buildRunnable(),
    });
    return buildRunnable();
  }),
}));

jest.mock("@langchain/google-genai", () => ({
  ChatGoogleGenerativeAI: jest.fn().mockImplementation((cfg: any) => {
    const buildRunnable = () => ({
      model: cfg.model,
      invoke: jest.fn().mockImplementation(async () => {
        geminiInvokes.push({ model: cfg.model });
        return { content: `gemini:${cfg.model}` };
      }),
      bindTools: () => buildRunnable(),
      withStructuredOutput: () => buildRunnable(),
    });
    return buildRunnable();
  }),
}));

import { getLLMProvider } from "../llm/provider";

describe("LLMProvider role routing & OpenRouter -> Gemini fallback", () => {
  const origEnv = { ...process.env };

  beforeEach(() => {
    openAiInvokes.length = 0;
    geminiInvokes.length = 0;
    nextOpenAiBehavior = "ok";
    process.env.OPENROUTER_API_KEY = "test-or-key";
    process.env.GEMINI_API_KEY = "test-gem-key";
    delete process.env.OPENROUTER_MODEL;
    delete process.env.OPENROUTER_PLANNING_MODEL;
    delete process.env.OPENROUTER_FAST_MODEL;
    delete process.env.GEMINI_MODEL;
  });

  afterAll(() => {
    process.env = origEnv;
  });

  it("routes distinct models per role", async () => {
    const planningLlm = getLLMProvider({ role: "planning" });
    const fastLlm = getLLMProvider({ role: "fast" });
    const chatLlm = getLLMProvider({ role: "chat" });

    const r1: any = await planningLlm.invoke("hi");
    const r2: any = await fastLlm.invoke("hi");
    const r3: any = await chatLlm.invoke("hi");

    expect(r1.content).toBe("openrouter:anthropic/claude-3.5-sonnet");
    expect(r2.content).toBe("openrouter:google/gemini-2.0-flash-001");
    expect(r3.content).toBe("openrouter:openai/gpt-4o-mini");
  });

  it("falls back to Gemini on 429 and 5xx errors even through bindTools()", async () => {
    nextOpenAiBehavior = "429";
    const llm = getLLMProvider({ role: "budget" }).bindTools([{ name: "test_tool" }] as any);
    const res429: any = await llm.invoke("budget");
    expect(res429.content).toMatch(/^gemini:/);
    expect(openAiInvokes).toHaveLength(1);
    expect(geminiInvokes).toHaveLength(1);

    nextOpenAiBehavior = "503";
    const res503: any = await llm.invoke("budget");
    expect(res503.content).toMatch(/^gemini:/);
    expect(geminiInvokes).toHaveLength(2);
  });

  it("does not fall back on non-retryable 400 errors", async () => {
    nextOpenAiBehavior = "400";
    const llm = getLLMProvider({ role: "engineering" });
    await expect(llm.invoke("bad")).rejects.toThrow("400");
    expect(geminiInvokes).toHaveLength(0);
  });
});
