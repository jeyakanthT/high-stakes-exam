import db from "./db.js";
import type { UserRole } from "./auth.js";

export type AnalyticsEventName = "signup" | "attempt_start" | "attempt_submit" | "payment_success";

export type RecordAnalyticsEventInput = {
  instituteCode: string;
  actorUserId: string;
  actorRole: UserRole;
  eventName: AnalyticsEventName;
  metadata?: Record<string, unknown>;
};

const insertAnalyticsEventStmt = db.prepare(
  `INSERT INTO analytics_events
    (institute_code, actor_user_id, actor_role, event_name, metadata_json)
   VALUES (?, ?, ?, ?, ?)`,
);

export function isValidAnalyticsEventName(value: string): value is AnalyticsEventName {
  return value === "signup" || value === "attempt_start" || value === "attempt_submit" || value === "payment_success";
}

export function recordAnalyticsEvent(input: RecordAnalyticsEventInput): void {
  insertAnalyticsEventStmt.run(
    input.instituteCode,
    input.actorUserId,
    input.actorRole,
    input.eventName,
    JSON.stringify(input.metadata ?? {}),
  );
}
