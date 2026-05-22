import db from "./db.js";
import type { UserRole } from "./auth.js";

export type PaymentStatus = "created" | "authorized" | "captured" | "failed";

export type PaymentRecord = {
  id: number;
  institute_code: string;
  actor_user_id: string;
  actor_role: UserRole;
  order_id: string;
  payment_id: string | null;
  amount: number;
  currency: string;
  receipt: string;
  plan_code: string;
  idempotency_key: string | null;
  status: PaymentStatus;
  raw_event_json: string;
  created_at: string;
  updated_at: string;
};

export type CreatePaymentCheckoutInput = {
  instituteCode: string;
  actorUserId: string;
  actorRole: UserRole;
  orderId: string;
  amount: number;
  currency: string;
  receipt?: string;
  planCode?: string;
  idempotencyKey?: string;
};

export type ApplyWebhookTransitionInput = {
  orderId: string;
  paymentId?: string;
  nextStatus: PaymentStatus;
  rawEvent: unknown;
};

function getStatusPriority(status: PaymentStatus): number {
  if (status === "created") return 0;
  if (status === "authorized") return 1;
  if (status === "failed") return 2;
  return 3;
}

const insertCheckoutStmt = db.prepare(
  `INSERT OR IGNORE INTO payments
    (institute_code, actor_user_id, actor_role, order_id, amount, currency, receipt, plan_code, idempotency_key, status)
   VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'created')`,
);

const findByOrderIdStmt = db.prepare(`SELECT * FROM payments WHERE order_id = ?`);
const findByIdempotencyKeyStmt = db.prepare(
  `SELECT * FROM payments
    WHERE institute_code = ?
      AND actor_user_id = ?
      AND idempotency_key = ?
    ORDER BY id DESC
    LIMIT 1`,
);

const insertWebhookEventStmt = db.prepare(
  `INSERT OR IGNORE INTO payment_webhook_events
    (event_id, event_name, order_id, payment_id, raw_event_json)
   VALUES (?, ?, ?, ?, ?)`,
);

const applyTransitionStmt = db.prepare(
  `UPDATE payments
      SET payment_id = COALESCE(?, payment_id),
          status = ?,
          raw_event_json = ?,
          updated_at = datetime('now')
    WHERE order_id = ?`,
);

export function createPaymentCheckout(input: CreatePaymentCheckoutInput): void {
  insertCheckoutStmt.run(
    input.instituteCode,
    input.actorUserId,
    input.actorRole,
    input.orderId,
    input.amount,
    input.currency,
    input.receipt ?? "",
    input.planCode ?? "",
    input.idempotencyKey ?? null,
  );
}

export function findPaymentByOrderId(orderId: string): PaymentRecord | null {
  const row = findByOrderIdStmt.get(orderId) as PaymentRecord | undefined;
  return row ?? null;
}

export function findPaymentByIdempotencyKey(
  instituteCode: string,
  actorUserId: string,
  idempotencyKey: string,
): PaymentRecord | null {
  const row = findByIdempotencyKeyStmt.get(instituteCode, actorUserId, idempotencyKey) as PaymentRecord | undefined;
  return row ?? null;
}

export function recordWebhookEventIfNew(input: {
  eventId: string;
  eventName: string;
  orderId: string;
  paymentId?: string;
  rawEvent: unknown;
}): { isDuplicate: boolean } {
  const rawEventJson = JSON.stringify(input.rawEvent ?? {});
  const result = insertWebhookEventStmt.run(
    input.eventId,
    input.eventName,
    input.orderId,
    input.paymentId ?? null,
    rawEventJson,
  );

  return { isDuplicate: result.changes === 0 };
}

export function applyWebhookTransition(input: ApplyWebhookTransitionInput): {
  payment: PaymentRecord;
  statusChanged: boolean;
  becameCaptured: boolean;
  ignoredStaleTransition: boolean;
} | null {
  const existing = findPaymentByOrderId(input.orderId);
  if (!existing) {
    return null;
  }

  const existingPriority = getStatusPriority(existing.status);
  const nextPriority = getStatusPriority(input.nextStatus);
  if (nextPriority < existingPriority) {
    return {
      payment: existing,
      statusChanged: false,
      becameCaptured: false,
      ignoredStaleTransition: true,
    };
  }

  const rawEventJson = JSON.stringify(input.rawEvent ?? {});
  applyTransitionStmt.run(input.paymentId ?? null, input.nextStatus, rawEventJson, input.orderId);

  const updated = findPaymentByOrderId(input.orderId);
  if (!updated) {
    throw new Error("payment_update_failed");
  }

  const statusChanged = existing.status !== updated.status;
  const becameCaptured = existing.status !== "captured" && updated.status === "captured";

  return {
    payment: updated,
    statusChanged,
    becameCaptured,
    ignoredStaleTransition: false,
  };
}
