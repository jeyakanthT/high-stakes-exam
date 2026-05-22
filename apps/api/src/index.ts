import { serve } from "@hono/node-server";
import { createHash } from "node:crypto";
import { Hono } from "hono";
import { config } from "./config.js";
import { requireAuth, requireRole, type AuthUser } from "./auth.js";
import { getQuestions, findQuestion } from "./questions.js";
import { findRecentAttempt, listAttemptsByStudent, persistAttempt } from "./attempts.js";
import { generateWrongAnswerExplanation } from "./ai/explanation-service.js";
import { getWeakAreasByStudent } from "./weak-areas.js";
import { getDailyOperationsAggregates } from "./daily-dashboard.js";
import {
  createCoachSession,
  deleteCoachSession,
  getCoachSessionById,
  isValidCoachSessionStatus,
  listCoachSessions,
  updateCoachSession,
} from "./coach-sessions.js";
import { createPartnerStudent, listPartnerStudents } from "./partner-students.js";
import { listAuditLogs, recordAuditLog } from "./audit-logs.js";
import { isValidAnalyticsEventName, recordAnalyticsEvent } from "./analytics-events.js";
import {
  applyWebhookTransition,
  createPaymentCheckout,
  findPaymentByIdempotencyKey,
  findPaymentByOrderId,
  recordWebhookEventIfNew,
  type PaymentStatus,
} from "./payments.js";
import {
  createRazorpayOrder,
  getWebhookPaymentEntity,
  isRazorpayCheckoutConfigured,
  parseRazorpayWebhook,
  verifyRazorpayWebhookSignature,
} from "./razorpay.js";

type AppEnv = {
  Variables: {
    authUser: AuthUser;
  };
};

function sanitizeIdempotencyKey(value: string | undefined): string | null {
  if (!value) {
    return null;
  }

  const trimmed = value.trim();
  if (!trimmed) {
    return null;
  }

  if (trimmed.length > 128) {
    return null;
  }

  if (!/^[A-Za-z0-9._:-]+$/.test(trimmed)) {
    return null;
  }

  return trimmed;
}

const app = new Hono<AppEnv>();

app.get("/health", (c) => {
  return c.json({
    status: "ok",
    service: "high-stakes-exam-api",
    timestamp: new Date().toISOString(),
  });
});

app.post("/v1/payments/webhook", async (c) => {
  const signature = c.req.header("x-razorpay-signature") ?? "";
  const eventHeader = (c.req.header("x-razorpay-event-id") ?? "").trim();
  if (!signature) {
    return c.json({ error: "Missing x-razorpay-signature header" }, 400);
  }

  if (!config.payments.razorpayWebhookSecret) {
    return c.json({ error: "Webhook secret not configured" }, 503);
  }

  const rawBody = await c.req.text();
  if (!verifyRazorpayWebhookSignature(rawBody, signature)) {
    return c.json({ error: "Invalid webhook signature" }, 401);
  }

  const webhook = parseRazorpayWebhook(rawBody);
  if (!webhook) {
    return c.json({ error: "Invalid webhook payload" }, 400);
  }

  const paymentEntity = getWebhookPaymentEntity(webhook);
  if (!paymentEntity) {
    return c.json({ ok: true, ignored: true, reason: "payment_entity_missing" });
  }

  const eventId = eventHeader || createHash("sha256").update(rawBody).digest("hex");

  const replayCheck = recordWebhookEventIfNew({
    eventId,
    eventName: webhook.event,
    orderId: paymentEntity.order_id,
    paymentId: paymentEntity.id,
    rawEvent: webhook,
  });

  if (replayCheck.isDuplicate) {
    return c.json({
      ok: true,
      ignored: true,
      reason: "duplicate_webhook_event",
      event_id: eventId,
    });
  }

  let nextStatus: PaymentStatus;
  if (paymentEntity.status === "captured") {
    nextStatus = "captured";
  } else if (paymentEntity.status === "authorized") {
    nextStatus = "authorized";
  } else if (paymentEntity.status === "failed") {
    nextStatus = "failed";
  } else {
    return c.json({ ok: true, ignored: true, reason: "unsupported_payment_status" });
  }

  const transition = applyWebhookTransition({
    orderId: paymentEntity.order_id,
    paymentId: paymentEntity.id,
    nextStatus,
    rawEvent: webhook,
  });

  if (!transition) {
    return c.json({ ok: true, ignored: true, reason: "order_not_found" });
  }

  if (transition.becameCaptured) {
    try {
      recordAnalyticsEvent({
        instituteCode: transition.payment.institute_code,
        actorUserId: transition.payment.actor_user_id,
        actorRole: transition.payment.actor_role,
        eventName: "payment_success",
        metadata: {
          source: "razorpay_webhook",
          order_id: transition.payment.order_id,
          payment_id: transition.payment.payment_id,
          amount: transition.payment.amount,
          currency: transition.payment.currency,
          event: webhook.event,
        },
      });
    } catch (error) {
      console.error("payment_success analytics failed", error);
    }
  }

  return c.json({
    ok: true,
    order_id: transition.payment.order_id,
    status: transition.payment.status,
    status_changed: transition.statusChanged,
    ignored_stale_transition: transition.ignoredStaleTransition,
  });
});

const api = app.basePath("/v1");

api.use("*", requireAuth);

api.get("/me", (c) => {
  const user = c.get("authUser");
  return c.json({ user });
});

api.post("/analytics/events", requireRole(["student", "coach", "admin", "superadmin"]), async (c) => {
  const user = c.get("authUser");

  let body: { event_name?: string; metadata?: Record<string, unknown> };
  try {
    body = await c.req.json();
  } catch {
    return c.json({ error: "Invalid JSON body" }, 400);
  }

  const eventName = body.event_name?.trim() ?? "";
  if (!eventName || !isValidAnalyticsEventName(eventName)) {
    return c.json({ error: "event_name must be one of: signup, attempt_start, attempt_submit, payment_success" }, 400);
  }

  recordAnalyticsEvent({
    instituteCode: user.instituteCode,
    actorUserId: user.userId,
    actorRole: user.role,
    eventName,
    metadata: body.metadata,
  });

  return c.json({ ok: true }, 201);
});

api.post("/payments/checkout", requireRole(["student", "coach", "admin", "superadmin"]), async (c) => {
  const user = c.get("authUser");

  if (!isRazorpayCheckoutConfigured()) {
    return c.json({ error: "Razorpay checkout is not configured" }, 503);
  }

  let body: { amount?: number; currency?: string; plan_code?: string; idempotency_key?: string };
  try {
    body = await c.req.json();
  } catch {
    body = {};
  }

  const idempotencyKey = sanitizeIdempotencyKey(c.req.header("x-idempotency-key") ?? body.idempotency_key);
  if ((c.req.header("x-idempotency-key") ?? body.idempotency_key) && !idempotencyKey) {
    return c.json({ error: "idempotency_key must match [A-Za-z0-9._:-] and be <= 128 chars" }, 400);
  }

  const amount = Number.isInteger(body.amount) ? Number(body.amount) : config.payments.defaultAmountPaise;
  if (!Number.isInteger(amount) || amount < 100) {
    return c.json({ error: "amount must be an integer >= 100 paise" }, 400);
  }

  const currency = (body.currency?.trim() || config.payments.defaultCurrency).toUpperCase();
  const planCode = body.plan_code?.trim() || "mvp_test_plan";

  if (idempotencyKey) {
    const existing = findPaymentByIdempotencyKey(user.instituteCode, user.userId, idempotencyKey);
    if (existing) {
      return c.json(
        {
          checkout: {
            key_id: config.payments.razorpayKeyId,
            order_id: existing.order_id,
            amount: existing.amount,
            currency: existing.currency,
            receipt: existing.receipt,
            plan_code: existing.plan_code || planCode,
          },
          payment: existing,
          idempotent_replay: true,
        },
        200,
      );
    }
  }

  const receipt = `hsx_${Date.now()}_${user.memberSequence}`;

  try {
    const order = await createRazorpayOrder({
      amount,
      currency,
      receipt,
      notes: {
        institute_code: user.instituteCode,
        user_id: user.userId,
        plan_code: planCode,
      },
    });

    createPaymentCheckout({
      instituteCode: user.instituteCode,
      actorUserId: user.userId,
      actorRole: user.role,
      orderId: order.id,
      amount: order.amount,
      currency: order.currency,
      receipt: order.receipt,
      planCode,
      idempotencyKey: idempotencyKey ?? undefined,
    });

    const payment = findPaymentByOrderId(order.id);
    const replayedPayment =
      !payment && idempotencyKey
        ? findPaymentByIdempotencyKey(user.instituteCode, user.userId, idempotencyKey)
        : null;
    const responsePayment = payment ?? replayedPayment;

    if (!responsePayment) {
      throw new Error("payment_record_missing_after_checkout");
    }

    return c.json(
      {
        checkout: {
          key_id: config.payments.razorpayKeyId,
          order_id: responsePayment.order_id,
          amount: responsePayment.amount,
          currency: responsePayment.currency,
          receipt: responsePayment.receipt,
          plan_code: responsePayment.plan_code || planCode,
        },
        payment: responsePayment,
        idempotent_replay: Boolean(replayedPayment),
      },
      201,
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown Razorpay error";
    return c.json({ error: "Failed to create checkout order", details: message }, 502);
  }
});

api.get("/partner/students", requireRole(["admin", "superadmin"]), (c) => {
  const user = c.get("authUser");
  const limitParam = c.req.query("limit");
  const instituteParam = c.req.query("institute_code");
  const queryParam = c.req.query("q");
  const limit = limitParam ? Math.min(parseInt(limitParam, 10) || 50, 200) : 50;

  const instituteCode =
    user.role === "admin"
      ? user.instituteCode
      : instituteParam && instituteParam.trim().length > 0
        ? instituteParam.trim()
        : undefined;

  const students = listPartnerStudents({
    instituteCode,
    query: queryParam ?? undefined,
    limit,
  });

  return c.json({ students, total: students.length });
});

api.post("/partner/students", requireRole(["admin", "superadmin"]), async (c) => {
  const user = c.get("authUser");

  let body: { institute_code?: string; member_sequence?: string; display_name?: string };
  try {
    body = await c.req.json();
  } catch {
    return c.json({ error: "Invalid JSON body" }, 400);
  }

  const instituteCode =
    user.role === "admin"
      ? user.instituteCode
      : body.institute_code?.trim() || user.instituteCode;
  const memberSequence = body.member_sequence?.trim();

  if (!memberSequence) {
    return c.json({ error: "member_sequence is required" }, 400);
  }

  try {
    const student = createPartnerStudent({
      instituteCode,
      memberSequence,
      displayName: body.display_name,
      source: "manual",
      createdByUserId: user.userId,
    });

    recordAuditLog({
      actorUserId: user.userId,
      actorRole: user.role,
      instituteCode,
      action: "partner_student_created",
      entityType: "partner_student",
      entityId: String(student.id),
      metadata: {
        student_user_id: student.student_user_id,
        member_sequence: student.member_sequence,
        source: student.source,
      },
    });

    return c.json({ student }, 201);
  } catch (error) {
    if (error instanceof Error && error.message === "duplicate_member_sequence") {
      return c.json({ error: "Student with this member_sequence already exists for the institute" }, 409);
    }

    if (error instanceof Error && error.message === "invalid_identity") {
      return c.json({ error: "Invalid institute_code or member_sequence" }, 400);
    }

    return c.json({ error: "Failed to create student" }, 500);
  }
});

api.post("/partner/students/import", requireRole(["admin", "superadmin"]), async (c) => {
  const user = c.get("authUser");

  let body: {
    institute_code?: string;
    rows?: Array<{ member_sequence?: string; display_name?: string }>;
  };
  try {
    body = await c.req.json();
  } catch {
    return c.json({ error: "Invalid JSON body" }, 400);
  }

  const instituteCode =
    user.role === "admin"
      ? user.instituteCode
      : body.institute_code?.trim() || user.instituteCode;

  const rows = body.rows;
  if (!Array.isArray(rows) || rows.length === 0) {
    return c.json({ error: "rows is required and must be a non-empty array" }, 400);
  }

  if (rows.length > 500) {
    return c.json({ error: "rows cannot exceed 500 per import" }, 400);
  }

  const created: Array<{ id: number; student_user_id: string; member_sequence: string; email: string }> = [];
  const failed: Array<{ row_index: number; member_sequence: string; reason: string }> = [];

  rows.forEach((row, index) => {
    const memberSequence = row.member_sequence?.trim() ?? "";

    if (!memberSequence) {
      failed.push({
        row_index: index,
        member_sequence: "",
        reason: "member_sequence is required",
      });
      return;
    }

    try {
      const student = createPartnerStudent({
        instituteCode,
        memberSequence,
        displayName: row.display_name,
        source: "import",
        createdByUserId: user.userId,
      });

      created.push({
        id: student.id,
        student_user_id: student.student_user_id,
        member_sequence: student.member_sequence,
        email: student.email,
      });

      recordAuditLog({
        actorUserId: user.userId,
        actorRole: user.role,
        instituteCode,
        action: "partner_student_imported",
        entityType: "partner_student",
        entityId: String(student.id),
        metadata: {
          row_index: index,
          student_user_id: student.student_user_id,
          member_sequence: student.member_sequence,
        },
      });
    } catch (error) {
      const reason =
        error instanceof Error && error.message === "duplicate_member_sequence"
          ? "duplicate member_sequence for institute"
          : error instanceof Error && error.message === "invalid_identity"
            ? "invalid institute_code or member_sequence"
            : "unexpected insert failure";

      failed.push({
        row_index: index,
        member_sequence: memberSequence,
        reason,
      });
    }
  });

  return c.json({
    institute_code: instituteCode,
    created,
    failed,
    summary: {
      total: rows.length,
      created: created.length,
      failed: failed.length,
    },
  });
});

api.get("/partner/audit-logs", requireRole(["admin", "superadmin"]), (c) => {
  const user = c.get("authUser");
  const limitParam = c.req.query("limit");
  const limit = limitParam ? Math.min(parseInt(limitParam, 10) || 50, 200) : 50;
  const logs = listAuditLogs(user.instituteCode, limit);

  return c.json({ audit_logs: logs, total: logs.length });
});

api.get("/coach/sessions", requireRole(["coach", "admin", "superadmin"]), (c) => {
  const user = c.get("authUser");
  const limitParam = c.req.query("limit");
  const statusParam = c.req.query("status");
  const coachParam = c.req.query("coach_user_id");
  const limit = limitParam ? Math.min(parseInt(limitParam, 10) || 20, 100) : 20;

  if (statusParam && !isValidCoachSessionStatus(statusParam)) {
    return c.json({ error: "status must be one of: scheduled, completed, cancelled" }, 400);
  }

  const statusFilter = statusParam && isValidCoachSessionStatus(statusParam) ? statusParam : undefined;

  const coachUserId =
    user.role === "coach"
      ? user.userId
      : coachParam && coachParam.trim().length > 0
        ? coachParam.trim()
        : undefined;

  const sessions = listCoachSessions({
    coachUserId,
    status: statusFilter,
    limit,
  });

  return c.json({ sessions, total: sessions.length });
});

api.get("/coach/sessions/:id", requireRole(["coach", "admin", "superadmin"]), (c) => {
  const user = c.get("authUser");
  const id = parseInt(c.req.param("id"), 10);

  if (!Number.isInteger(id) || id <= 0) {
    return c.json({ error: "invalid session id" }, 400);
  }

  let session;
  try {
    session = getCoachSessionById(id);
  } catch {
    return c.json({ error: "session not found" }, 404);
  }

  if (user.role === "coach" && session.coach_user_id !== user.userId) {
    return c.json({ error: "Forbidden" }, 403);
  }

  return c.json({ session });
});

api.post("/coach/sessions", requireRole(["coach", "admin", "superadmin"]), async (c) => {
  const user = c.get("authUser");

  let body: { student_id?: string; starts_at?: string; notes?: string; coach_user_id?: string };
  try {
    body = await c.req.json();
  } catch {
    return c.json({ error: "Invalid JSON body" }, 400);
  }

  const studentId = body.student_id?.trim();
  const startsAt = body.starts_at?.trim();
  const coachUserId =
    user.role === "coach"
      ? user.userId
      : body.coach_user_id?.trim() || user.userId;

  if (!studentId || !startsAt) {
    return c.json({ error: "student_id and starts_at are required" }, 400);
  }

  const session = createCoachSession({
    studentId,
    coachUserId,
    startsAt,
    notes: body.notes,
  });

  recordAuditLog({
    actorUserId: user.userId,
    actorRole: user.role,
    instituteCode: user.instituteCode,
    action: "coach_session_created",
    entityType: "coach_session",
    entityId: String(session.id),
    metadata: {
      student_id: session.student_id,
      coach_user_id: session.coach_user_id,
      starts_at: session.starts_at,
      status: session.status,
    },
  });

  return c.json({ session }, 201);
});

api.patch("/coach/sessions/:id", requireRole(["coach", "admin", "superadmin"]), async (c) => {
  const user = c.get("authUser");
  const id = parseInt(c.req.param("id"), 10);

  if (!Number.isInteger(id) || id <= 0) {
    return c.json({ error: "invalid session id" }, 400);
  }

  let existing;
  try {
    existing = getCoachSessionById(id);
  } catch {
    return c.json({ error: "session not found" }, 404);
  }

  if (user.role === "coach" && existing.coach_user_id !== user.userId) {
    return c.json({ error: "Forbidden" }, 403);
  }

  let body: { status?: string; starts_at?: string; notes?: string };
  try {
    body = await c.req.json();
  } catch {
    return c.json({ error: "Invalid JSON body" }, 400);
  }

  if (body.status && !isValidCoachSessionStatus(body.status)) {
    return c.json({ error: "status must be one of: scheduled, completed, cancelled" }, 400);
  }

  const nextStatus = body.status && isValidCoachSessionStatus(body.status) ? body.status : undefined;

  const hasAnyUpdate = body.status !== undefined || body.starts_at !== undefined || body.notes !== undefined;
  if (!hasAnyUpdate) {
    return c.json({ error: "Provide at least one field: status, starts_at, notes" }, 400);
  }

  const session = updateCoachSession(id, {
    status: nextStatus,
    startsAt: body.starts_at,
    notes: body.notes,
  });

  recordAuditLog({
    actorUserId: user.userId,
    actorRole: user.role,
    instituteCode: user.instituteCode,
    action: "coach_session_updated",
    entityType: "coach_session",
    entityId: String(session.id),
    metadata: {
      status: session.status,
      starts_at: session.starts_at,
      notes: session.notes,
    },
  });

  return c.json({ session });
});

api.delete("/coach/sessions/:id", requireRole(["coach", "admin", "superadmin"]), (c) => {
  const user = c.get("authUser");
  const id = parseInt(c.req.param("id"), 10);

  if (!Number.isInteger(id) || id <= 0) {
    return c.json({ error: "invalid session id" }, 400);
  }

  let existing;
  try {
    existing = getCoachSessionById(id);
  } catch {
    return c.json({ error: "session not found" }, 404);
  }

  if (user.role === "coach" && existing.coach_user_id !== user.userId) {
    return c.json({ error: "Forbidden" }, 403);
  }

  recordAuditLog({
    actorUserId: user.userId,
    actorRole: user.role,
    instituteCode: user.instituteCode,
    action: "coach_session_deleted",
    entityType: "coach_session",
    entityId: String(existing.id),
    metadata: {
      student_id: existing.student_id,
      coach_user_id: existing.coach_user_id,
      status: existing.status,
    },
  });

  deleteCoachSession(id);
  return c.body(null, 204);
});

api.get("/practice/questions", (c) => {
  const subject = c.req.query("subject") ?? "";
  const chapter = c.req.query("chapter") ?? "";
  const difficultyParam = c.req.query("difficulty");
  const limitParam = c.req.query("limit");
  const limit = limitParam ? Math.min(parseInt(limitParam, 10) || 10, 50) : 10;
  const difficulty = difficultyParam ? parseInt(difficultyParam, 10) : undefined;

  if (!subject) {
    return c.json({ error: "subject query parameter is required" }, 400);
  }

  if (difficultyParam && (!difficulty || difficulty < 1 || difficulty > 5)) {
    return c.json({ error: "difficulty must be an integer between 1 and 5" }, 400);
  }

  const questions = getQuestions({
    subject,
    chapter: chapter || undefined,
    difficulty,
    limit,
  });
  return c.json({ questions, total: questions.length });
});

api.get("/practice/attempts", requireRole(["student", "coach"]), (c) => {
  const user = c.get("authUser");
  const limitParam = c.req.query("limit");
  const limit = limitParam ? Math.min(parseInt(limitParam, 10) || 20, 100) : 20;

  const attempts = listAttemptsByStudent(user.userId, limit).map((row) => ({
    id: row.id,
    student_id: row.student_id,
    question_id: row.question_id,
    selected_option: row.selected_option,
    is_correct: Boolean(row.is_correct),
    time_ms: row.time_ms,
    chapter: row.chapter,
    created_at: row.created_at,
  }));

  return c.json({ attempts, total: attempts.length });
});

api.get("/weak-areas", requireRole(["student", "coach"]), (c) => {
  const user = c.get("authUser");
  const limitParam = c.req.query("limit");
  const limit = limitParam ? Math.min(parseInt(limitParam, 10) || 3, 20) : 3;

  const weakAreas = getWeakAreasByStudent(user.userId, limit);
  return c.json({ weak_areas: weakAreas, total: weakAreas.length });
});

api.get("/dashboard/daily", requireRole(["coach", "admin", "superadmin"]), (c) => {
  const user = c.get("authUser");
  const daysParam = c.req.query("days");
  const thresholdParam = c.req.query("ai_error_threshold_pct");
  const instituteParam = c.req.query("institute_code")?.trim();

  const days = daysParam ? Math.min(Math.max(parseInt(daysParam, 10) || 7, 1), 30) : 7;
  const aiErrorRateThresholdPct = thresholdParam
    ? Math.min(Math.max(Number(thresholdParam) || 5, 0), 100)
    : 5;

  const instituteCode =
    user.role === "superadmin" && instituteParam && instituteParam.length > 0
      ? instituteParam
      : user.instituteCode;

  const result = getDailyOperationsAggregates({
    instituteCode,
    days,
    aiErrorRateThresholdPct,
  });

  return c.json({
    institute_code: instituteCode,
    days,
    ai_error_threshold_pct: aiErrorRateThresholdPct,
    rows: result.rows,
    alerts: result.alerts,
    generated_at: new Date().toISOString(),
  });
});

api.post("/practice/attempts", requireRole(["student", "coach"]), async (c) => {
  let body: { question_id?: string; selected_option?: string; time_ms?: number; language_code?: string };
  try {
    body = await c.req.json();
  } catch {
    return c.json({ error: "Invalid JSON body" }, 400);
  }

  const { question_id, selected_option, time_ms, language_code } = body;

  if (!question_id || !selected_option) {
    return c.json({ error: "question_id and selected_option are required" }, 400);
  }

  const question = findQuestion(question_id);
  if (!question) {
    return c.json({ error: "Question not found" }, 404);
  }

  const user = c.get("authUser");
  const is_correct = question.correct_option === selected_option;

  const recentAttempt = findRecentAttempt(user.userId, question_id, 5);
  if (recentAttempt && recentAttempt.selected_option === selected_option) {
    return c.json(
      {
        error: "Duplicate attempt detected. Please wait before submitting the same answer again.",
        duplicate_attempt: {
          id: recentAttempt.id,
          created_at: recentAttempt.created_at,
        },
      },
      409,
    );
  }

  let responseExplanation = question.explanation;
  let explanationSource: "seed" | "gemini" | "cache" | "fallback" = "seed";

  if (!is_correct) {
    const generated = await generateWrongAnswerExplanation({
      question,
      selectedOption: selected_option,
      language: language_code,
    });

    if (generated.explanation) {
      responseExplanation = generated.explanation;
    }

    explanationSource = generated.source;
  }

  persistAttempt({
    studentId: user.userId,
    questionId: question_id,
    selectedOption: selected_option,
    isCorrect: is_correct,
    chapter: question.chapter,
    timeMs: typeof time_ms === "number" ? time_ms : undefined,
  });

  return c.json({
    attempt: {
      question_id,
      selected_option,
      is_correct,
      correct_option: question.correct_option,
      explanation: responseExplanation,
      explanation_source: explanationSource,
    },
  });
});

serve(
  {
    fetch: app.fetch,
    port: config.port,
  },
  (info) => {
    // Startup log for quick local validation.
    console.log(`API listening on http://localhost:${info.port}`);
  },
);
