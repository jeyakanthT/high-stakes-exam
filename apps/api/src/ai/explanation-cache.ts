import { createHash } from "node:crypto";

type CacheEntry = {
  value: string;
  expiresAtMs: number;
};

export type ExplanationCacheKeyInput = {
  exam: string;
  chapter: string;
  language: string;
  questionId: string;
  selectedOption: string;
  correctOption: string;
};

export class ExplanationCache {
  private readonly store = new Map<string, CacheEntry>();

  constructor(private readonly ttlMs: number) {}

  get(key: string): string | null {
    const existing = this.store.get(key);
    if (!existing) return null;

    if (Date.now() >= existing.expiresAtMs) {
      this.store.delete(key);
      return null;
    }

    return existing.value;
  }

  set(key: string, value: string): void {
    this.store.set(key, {
      value,
      expiresAtMs: Date.now() + this.ttlMs,
    });
  }
}

export function buildExplanationCacheKey(input: ExplanationCacheKeyInput): string {
  const raw = [
    input.exam,
    input.chapter,
    input.language,
    input.questionId,
    input.selectedOption,
    input.correctOption,
  ].join("|");

  return createHash("sha256").update(raw).digest("hex");
}
