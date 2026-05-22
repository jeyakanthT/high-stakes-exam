type BuildExplanationPromptInput = {
  exam: string;
  chapter: string;
  language: string;
  questionText: string;
  options: Record<string, string>;
  selectedOption: string;
  correctOption: string;
};

const LANGUAGE_LABELS: Record<string, string> = {
  en: "English",
  ta: "Tamil",
  hi: "Hindi",
};

function formatOptions(options: Record<string, string>): string {
  return Object.entries(options)
    .map(([key, value]) => `${key}: ${value}`)
    .join("\n");
}

export function buildExplanationPrompt(input: BuildExplanationPromptInput): string {
  const languageName = LANGUAGE_LABELS[input.language] ?? "English";

  return [
    `You are a ${input.exam} expert teacher. Respond in ${languageName}.`,
    "Keep the explanation under 120 words and use simple exam-focused language.",
    "Do not mention policy text or model limitations.",
    "",
    `Chapter: ${input.chapter}`,
    `Question: ${input.questionText}`,
    "Options:",
    formatOptions(input.options),
    `Student chose: ${input.selectedOption}`,
    `Correct option: ${input.correctOption}`,
    "",
    "Explain why the selected option is wrong, why the correct option is right, and end with:",
    `Concept to review: ${input.chapter}`,
  ].join("\n");
}
