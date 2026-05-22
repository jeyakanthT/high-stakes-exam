import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execSync } from "node:child_process";
import { pathToFileURL } from "node:url";

const ROOT = process.cwd();

function assert(condition, message) {
  if (!condition) {
    throw new Error(message);
  }
}

function makeTempDbPath() {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "hsx-w6-"));
  return path.join(tmpDir, "verify-w6.db");
}

async function run() {
  console.log("Running W6 verification (idempotency + webhook replay guard)...");

  execSync("npm.cmd --prefix apps/api run build", {
    cwd: ROOT,
    stdio: "pipe",
    encoding: "utf8",
  });

  const dbPath = makeTempDbPath();
  process.env.DB_PATH = dbPath;

  const paymentsModuleUrl = pathToFileURL(path.join(ROOT, "apps/api/dist/payments.js")).href;
  const {
    applyWebhookTransition,
    createPaymentCheckout,
    findPaymentByIdempotencyKey,
    findPaymentByOrderId,
    recordWebhookEventIfNew,
  } = await import(paymentsModuleUrl);

  const idempotencyKey = "w6_verify_idemp_001";

  createPaymentCheckout({
    instituteCode: "demo",
    actorUserId: "student0001",
    actorRole: "student",
    orderId: "order_w6_001",
    amount: 49900,
    currency: "INR",
    receipt: "hsx_w6_receipt_001",
    planCode: "mvp_test_plan",
    idempotencyKey,
  });

  const first = findPaymentByIdempotencyKey("demo", "student0001", idempotencyKey);
  assert(first, "Expected first idempotent payment record to exist");
  assert(first.order_id === "order_w6_001", `Expected order_w6_001, got ${first.order_id}`);

  // Same idempotency key should not create a new payment row for the same actor scope.
  createPaymentCheckout({
    instituteCode: "demo",
    actorUserId: "student0001",
    actorRole: "student",
    orderId: "order_w6_002",
    amount: 49900,
    currency: "INR",
    receipt: "hsx_w6_receipt_002",
    planCode: "mvp_test_plan",
    idempotencyKey,
  });

  const second = findPaymentByOrderId("order_w6_002");
  assert(!second, "Expected second checkout insert to be ignored for duplicate idempotency key");

  const replay = findPaymentByIdempotencyKey("demo", "student0001", idempotencyKey);
  assert(replay, "Expected idempotency replay record to resolve");
  assert(replay.order_id === "order_w6_001", `Expected replay order order_w6_001, got ${replay.order_id}`);

  const firstEvent = recordWebhookEventIfNew({
    eventId: "evt_w6_001",
    eventName: "payment.captured",
    orderId: "order_w6_001",
    paymentId: "pay_w6_001",
    rawEvent: { event: "payment.captured" },
  });
  assert(firstEvent.isDuplicate === false, "Expected first webhook event write to be non-duplicate");

  const duplicateEvent = recordWebhookEventIfNew({
    eventId: "evt_w6_001",
    eventName: "payment.captured",
    orderId: "order_w6_001",
    paymentId: "pay_w6_001",
    rawEvent: { event: "payment.captured" },
  });
  assert(duplicateEvent.isDuplicate === true, "Expected duplicate webhook event to be detected");

  const toCaptured = applyWebhookTransition({
    orderId: "order_w6_001",
    paymentId: "pay_w6_001",
    nextStatus: "captured",
    rawEvent: { event: "payment.captured" },
  });
  assert(toCaptured, "Expected captured transition to resolve existing payment");
  assert(toCaptured.payment.status === "captured", "Expected payment status to become captured");

  const staleAuthorized = applyWebhookTransition({
    orderId: "order_w6_001",
    paymentId: "pay_w6_001",
    nextStatus: "authorized",
    rawEvent: { event: "payment.authorized" },
  });
  assert(staleAuthorized, "Expected stale authorized transition result");
  assert(staleAuthorized.ignoredStaleTransition === true, "Expected stale transition to be ignored");
  assert(staleAuthorized.payment.status === "captured", "Expected status to remain captured after stale event");

  console.log("PASS: checkout idempotency key replay guard");
  console.log("PASS: webhook event duplicate replay guard");
  console.log("PASS: out-of-order status transition guard");
}

run().catch((error) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
});