import dotenv from "dotenv";

dotenv.config();

export const config = {
  port: Number(process.env.API_PORT ?? 8787),
  supabase: {
    jwtSecret: process.env.SUPABASE_JWT_SECRET ?? null,
  },
  payments: {
    razorpayKeyId: process.env.RAZORPAY_KEY_ID ?? null,
    razorpayKeySecret: process.env.RAZORPAY_KEY_SECRET ?? null,
    razorpayWebhookSecret: process.env.RAZORPAY_WEBHOOK_SECRET ?? null,
    defaultCurrency: process.env.RAZORPAY_DEFAULT_CURRENCY ?? "INR",
    defaultAmountPaise: Number(process.env.RAZORPAY_DEFAULT_AMOUNT_PAISE ?? 49900),
  },
  ai: {
    geminiApiKey: process.env.GEMINI_API_KEY ?? null,
    geminiModel: process.env.GEMINI_MODEL ?? "gemini-1.5-pro",
    timeoutMs: Number(process.env.GEMINI_TIMEOUT_MS ?? 8000),
    cacheTtlMs: Number(process.env.EXPLANATION_CACHE_TTL_MS ?? 1000 * 60 * 60 * 6),
    testMode: process.env.GEMINI_TEST_MODE ?? "off",
  },
};
