import { createHmac, timingSafeEqual } from "node:crypto";
import { config } from "./config.js";

export type RazorpayOrder = {
  id: string;
  amount: number;
  currency: string;
  receipt: string;
  status: string;
};

type CreateRazorpayOrderInput = {
  amount: number;
  currency: string;
  receipt: string;
  notes?: Record<string, string>;
};

type RazorpayPaymentEntity = {
  id: string;
  order_id: string;
  status: string;
  amount: number;
  currency: string;
  method?: string;
  error_description?: string;
};

type RazorpayWebhookPayload = {
  event: string;
  payload?: {
    payment?: {
      entity?: RazorpayPaymentEntity;
    };
  };
};

function buildRazorpayAuthHeader(): string {
  const keyId = config.payments.razorpayKeyId;
  const keySecret = config.payments.razorpayKeySecret;

  if (!keyId || !keySecret) {
    throw new Error("razorpay_not_configured");
  }

  const token = Buffer.from(`${keyId}:${keySecret}`).toString("base64");
  return `Basic ${token}`;
}

export function isRazorpayCheckoutConfigured(): boolean {
  return Boolean(config.payments.razorpayKeyId && config.payments.razorpayKeySecret);
}

export async function createRazorpayOrder(input: CreateRazorpayOrderInput): Promise<RazorpayOrder> {
  const authHeader = buildRazorpayAuthHeader();

  const response = await fetch("https://api.razorpay.com/v1/orders", {
    method: "POST",
    headers: {
      Authorization: authHeader,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      amount: input.amount,
      currency: input.currency,
      receipt: input.receipt,
      notes: input.notes ?? {},
    }),
  });

  if (!response.ok) {
    const details = await response.text();
    throw new Error(`razorpay_order_failed:${response.status}:${details}`);
  }

  const data = (await response.json()) as RazorpayOrder;
  return data;
}

export function verifyRazorpayWebhookSignature(rawBody: string, signature: string): boolean {
  const secret = config.payments.razorpayWebhookSecret;
  if (!secret) {
    return false;
  }

  const expected = createHmac("sha256", secret).update(rawBody).digest("hex");
  const expectedBytes = Buffer.from(expected, "utf8");
  const signatureBytes = Buffer.from(signature, "utf8");

  if (expectedBytes.length !== signatureBytes.length) {
    return false;
  }

  return timingSafeEqual(expectedBytes, signatureBytes);
}

export function parseRazorpayWebhook(rawBody: string): RazorpayWebhookPayload | null {
  try {
    return JSON.parse(rawBody) as RazorpayWebhookPayload;
  } catch {
    return null;
  }
}

export function getWebhookPaymentEntity(payload: RazorpayWebhookPayload): RazorpayPaymentEntity | null {
  const entity = payload.payload?.payment?.entity;
  if (!entity?.id || !entity.order_id || !entity.status || !entity.currency || typeof entity.amount !== "number") {
    return null;
  }

  return entity;
}
