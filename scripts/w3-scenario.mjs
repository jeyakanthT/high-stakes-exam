const mode = process.argv[2] ?? "fallback";

if (mode === "success") {
  process.env.GEMINI_TEST_MODE = "success";
  process.env.GEMINI_API_KEY = process.env.GEMINI_API_KEY ?? "mock-key";
} else if (mode === "fail") {
  process.env.GEMINI_TEST_MODE = "fail";
  process.env.GEMINI_API_KEY = process.env.GEMINI_API_KEY ?? "mock-key";
} else {
  process.env.GEMINI_TEST_MODE = "off";
  process.env.GEMINI_API_KEY = "";
}

const { generateWrongAnswerExplanation } = await import("../apps/api/dist/ai/explanation-service.js");

const question = {
  id: "w3-test-question-001",
  exam: "NEET",
  subject: "physics",
  chapter: "Laws of Motion",
  difficulty: 2,
  language_code: "en",
  prompt: "If force is 20N and mass is 5kg, what is acceleration?",
  options: {
    A: "2 m/s2",
    B: "4 m/s2",
    C: "10 m/s2",
    D: "20 m/s2",
  },
  correct_option: "B",
  explanation: "Use F=ma, so a=F/m=20/5=4 m/s2.",
};

const first = await generateWrongAnswerExplanation({
  question,
  selectedOption: "A",
  language: "en",
});

const second = await generateWrongAnswerExplanation({
  question,
  selectedOption: "A",
  language: "en",
});

console.log(
  JSON.stringify({
    mode,
    first,
    second,
  }),
);
