import { config } from "../config.js";
import { type Question } from "../questions.js";
import { GeminiApiError, GeminiClient } from "./gemini-client.js";
import { buildExplanationPrompt } from "./prompt-builder.js";
import { buildExplanationCacheKey, ExplanationCache } from "./explanation-cache.js";

type GenerateExplanationInput = {
  question: Question;
  selectedOption: string;
  language?: string;
};

type GenerateExplanationResult = {
  explanation: string | null;
  source: "cache" | "gemini" | "fallback";
};

const cache = new ExplanationCache(config.ai.cacheTtlMs);
const GEMINI_MAX_RETRIES = 3;
const GEMINI_BACKOFF_BASE_MS = 250;
const GEMINI_BACKOFF_MAX_MS = 2000;

const geminiClient = config.ai.geminiApiKey
  ? new GeminiClient({
      apiKey: config.ai.geminiApiKey,
      model: config.ai.geminiModel,
      timeoutMs: config.ai.timeoutMs,
    })
  : null;

function getFallbackExplanation(question: Question): string | null {
  return question.explanation;
}

function isTransientGeminiFailure(error: unknown): boolean {
  if (error instanceof GeminiApiError) {
    return error.transient;
  }

  if (error instanceof Error && error.name === "AbortError") {
    return true;
  }

  return false;
}

function computeBackoffMs(retryIndex: number): number {
  const expo = Math.min(GEMINI_BACKOFF_BASE_MS * Math.pow(2, retryIndex), GEMINI_BACKOFF_MAX_MS);
  const jitter = Math.floor(Math.random() * 120);
  return expo + jitter;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function generateWrongAnswerExplanation(
  input: GenerateExplanationInput,
): Promise<GenerateExplanationResult> {
  const language = input.language ?? input.question.language_code ?? "en";

  const cacheKey = buildExplanationCacheKey({
    exam: input.question.exam,
    chapter: input.question.chapter,
    language,
    questionId: input.question.id,
    selectedOption: input.selectedOption,
    correctOption: input.question.correct_option,
  });

  const cached = cache.get(cacheKey);
  if (cached) {
    return { explanation: cached, source: "cache" };
  }

  if (config.ai.testMode === "success") {
    const mocked = `Mock Gemini explanation (${input.question.chapter}) for option ${input.selectedOption}.`;
    cache.set(cacheKey, mocked);
    return { explanation: mocked, source: "gemini" };
  }

  if (config.ai.testMode === "fail") {
    return { explanation: getFallbackExplanation(input.question), source: "fallback" };
  }

  const forceTransientBurst = config.ai.testMode === "transient-burst";

  if (!geminiClient && !forceTransientBurst) {
    return { explanation: getFallbackExplanation(input.question), source: "fallback" };
  }

  const prompt = buildExplanationPrompt({
    exam: input.question.exam,
    chapter: input.question.chapter,
    language,
    questionText: input.question.prompt,
    options: input.question.options,
    selectedOption: input.selectedOption,
    correctOption: input.question.correct_option,
  });

  for (let attempt = 0; attempt <= GEMINI_MAX_RETRIES; attempt += 1) {
    try {
      if (forceTransientBurst) {
        throw new GeminiApiError("Simulated transient burst", 503, true);
      }

      const generated = await geminiClient!.generateText({ prompt });
      cache.set(cacheKey, generated);
      return { explanation: generated, source: "gemini" };
    } catch (error) {
      const hasRetriesLeft = attempt < GEMINI_MAX_RETRIES;
      const shouldRetry = hasRetriesLeft && isTransientGeminiFailure(error);

      if (!shouldRetry) {
        return { explanation: getFallbackExplanation(input.question), source: "fallback" };
      }

      await sleep(computeBackoffMs(attempt));
    }
  }

  return { explanation: getFallbackExplanation(input.question), source: "fallback" };
}
