import { ChatGoogleGenerativeAI } from "@langchain/google-genai";
import { ChatOpenAI } from "@langchain/openai";
import * as dotenv from "dotenv";

dotenv.config({ override: true });

export type AgentRoleType = "chat" | "planning" | "engineering" | "budget" | "fast";

export interface LLMProviderOptions {
  temperature?: number;
  modelName?: string;
  role?: AgentRoleType;
  callbacks?: any[];
}

/**
 * Resolves the optimal OpenRouter model for a specific agent role.
 */
function resolveModelForRole(role?: AgentRoleType, explicitModel?: string): string {
  if (explicitModel) return explicitModel;

  const defaultModel = process.env.OPENROUTER_MODEL || "openai/gpt-4o-mini";

  switch (role) {
    case "planning":
      return process.env.OPENROUTER_PLANNING_MODEL || "anthropic/claude-3.5-sonnet";
    case "chat":
      return process.env.OPENROUTER_CHAT_MODEL || defaultModel;
    case "engineering":
      return process.env.OPENROUTER_ENGINEERING_MODEL || defaultModel;
    case "budget":
      return process.env.OPENROUTER_BUDGET_MODEL || defaultModel;
    case "fast":
      return process.env.OPENROUTER_FAST_MODEL || "google/gemini-2.0-flash-001";
    default:
      return defaultModel;
  }
}

/**
 * Resolves the Gemini fallback model for a specific agent role.
 */
function resolveGeminiModelForRole(role?: AgentRoleType, explicitModel?: string): string {
  if (explicitModel && !explicitModel.includes("/")) {
    return explicitModel;
  }
  switch (role) {
    case "planning":
      return process.env.GEMINI_PLANNING_MODEL || process.env.GEMINI_MODEL || "gemini-1.5-pro";
    case "fast":
      return process.env.GEMINI_FAST_MODEL || process.env.GEMINI_MODEL || "gemini-1.5-flash";
    default:
      return process.env.GEMINI_MODEL || "gemini-1.5-flash";
  }
}

function isRetryableProviderError(err: any): boolean {
  const status =
    err?.status ??
    err?.statusCode ??
    err?.response?.status ??
    err?.cause?.status;
  if (typeof status === "number" && (status === 429 || (status >= 500 && status < 600))) {
    return true;
  }
  const msg = String(err?.message ?? err ?? "").toLowerCase();
  return (
    msg.includes("429") ||
    msg.includes("rate limit") ||
    msg.includes("quota") ||
    msg.includes("too many requests") ||
    msg.includes("500") ||
    msg.includes("502") ||
    msg.includes("503") ||
    msg.includes("504") ||
    msg.includes("service unavailable") ||
    msg.includes("bad gateway") ||
    msg.includes("gateway timeout") ||
    msg.includes("overloaded")
  );
}

/**
 * Wraps a primary ChatOpenAI (OpenRouter) runnable with a Gemini fallback runnable
 * on 429/5xx errors while preserving LangChain's bindTools / withStructuredOutput interface.
 */
function wrapWithGeminiFallback(
  primary: any,
  createFallback: () => any
): any {
  const wrapRunnable = (runnable: any, buildFallbackRunnable: () => any): any => {
    return new Proxy(runnable, {
      get(target, prop, receiver) {
        if (prop === "invoke") {
          return async (input: any, config?: any) => {
            try {
              return await target.invoke(input, config);
            } catch (err: any) {
              if (isRetryableProviderError(err)) {
                console.warn(
                  `[LLMProvider] OpenRouter failed (${err?.status ?? err?.message ?? "unknown"}), falling back to Gemini.`
                );
                const fb = buildFallbackRunnable();
                return await fb.invoke(input, config);
              }
              throw err;
            }
          };
        }
        if (prop === "stream") {
          return async (input: any, config?: any) => {
            try {
              return await target.stream(input, config);
            } catch (err: any) {
              if (isRetryableProviderError(err)) {
                console.warn(
                  `[LLMProvider] OpenRouter stream failed (${err?.status ?? err?.message ?? "unknown"}), falling back to Gemini.`
                );
                const fb = buildFallbackRunnable();
                return await fb.stream(input, config);
              }
              throw err;
            }
          };
        }
        if (prop === "bindTools") {
          return (tools: any, kwargs?: any) => {
            const boundPrimary = target.bindTools(tools, kwargs);
            return wrapRunnable(boundPrimary, () => buildFallbackRunnable().bindTools(tools, kwargs));
          };
        }
        if (prop === "withStructuredOutput") {
          return (schema: any, kwargs?: any) => {
            const structuredPrimary = target.withStructuredOutput(schema, kwargs);
            return wrapRunnable(structuredPrimary, () =>
              buildFallbackRunnable().withStructuredOutput(schema, kwargs)
            );
          };
        }
        const value = Reflect.get(target, prop, receiver);
        return typeof value === "function" ? value.bind(target) : value;
      },
    });
  };

  return wrapRunnable(primary, createFallback);
}

export function getLLMProvider(options?: LLMProviderOptions) {
  const temperature = options?.temperature ?? 0.0;

  const openRouterApiKey = (process.env.OPENROUTER_API_KEY || "").trim();
  const geminiApiKey = (process.env.GEMINI_API_KEY || "").trim();

  const createGeminiProvider = () =>
    new ChatGoogleGenerativeAI({
      model: resolveGeminiModelForRole(options?.role, options?.modelName),
      temperature,
      apiKey: geminiApiKey,
      maxRetries: 0,
      callbacks: options?.callbacks,
    });

  // If OpenRouter API key is available, use it as the primary provider
  if (openRouterApiKey) {
    const modelName = resolveModelForRole(options?.role, options?.modelName);
    const primary = new ChatOpenAI({
      modelName,
      temperature,
      apiKey: openRouterApiKey,
      callbacks: options?.callbacks,
      configuration: {
        baseURL: "https://openrouter.ai/api/v1",
        defaultHeaders: {
          "HTTP-Referer": process.env.EVENTOLOGY_WEB_URL || "https://eventalogy.com",
          "X-Title": "Eventalogy AI Agent Runtime",
        },
      },
    });

    if (geminiApiKey) {
      return wrapWithGeminiFallback(primary, createGeminiProvider);
    }

    return primary;
  }

  // Fallback to Gemini if OpenRouter is not configured
  return createGeminiProvider();
}
