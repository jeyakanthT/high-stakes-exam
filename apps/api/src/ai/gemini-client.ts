type GeminiClientConfig = {
  apiKey: string;
  model: string;
  timeoutMs: number;
};

type GenerateTextInput = {
  prompt: string;
};

export class GeminiApiError extends Error {
  constructor(
    message: string,
    readonly statusCode?: number,
    readonly transient = false,
  ) {
    super(message);
    this.name = "GeminiApiError";
  }
}

export class GeminiClient {
  constructor(private readonly cfg: GeminiClientConfig) {}

  async generateText(input: GenerateTextInput): Promise<string> {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), this.cfg.timeoutMs);

    try {
      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${this.cfg.model}:generateContent?key=${encodeURIComponent(this.cfg.apiKey)}`;

      let response: Response;
      try {
        response = await fetch(endpoint, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            contents: [
              {
                role: "user",
                parts: [{ text: input.prompt }],
              },
            ],
            generationConfig: {
              temperature: 0.3,
              maxOutputTokens: 220,
            },
          }),
          signal: controller.signal,
        });
      } catch (error) {
        if (error instanceof Error && error.name === "AbortError") {
          throw new GeminiApiError("Gemini request timed out", undefined, true);
        }

        if (error instanceof Error) {
          throw new GeminiApiError(error.message, undefined, true);
        }

        throw new GeminiApiError("Gemini request failed", undefined, true);
      }

      if (!response.ok) {
        const isTransient = response.status === 408 || response.status === 429 || response.status >= 500;
        throw new GeminiApiError(`Gemini API error (${response.status})`, response.status, isTransient);
      }

      const data = (await response.json()) as {
        candidates?: Array<{
          content?: {
            parts?: Array<{ text?: string }>;
          };
        }>;
      };

      const text = data.candidates?.[0]?.content?.parts?.map((part) => part.text ?? "").join("").trim();
      if (!text) {
        throw new GeminiApiError("Gemini API returned empty content", response.status, false);
      }

      return text;
    } finally {
      clearTimeout(timeout);
    }
  }
}
