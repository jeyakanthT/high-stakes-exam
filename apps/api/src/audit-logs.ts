import db from "./db.js";
import type { UserRole } from "./auth.js";

export type AuditLogRow = {
  id: number;
  actor_user_id: string;
  actor_role: string;
  institute_code: string;
  action: string;
  entity_type: string;
  entity_id: string;
  metadata_json: string;
  created_at: string;
};

export type RecordAuditLogInput = {
  actorUserId: string;
  actorRole: UserRole;
  instituteCode: string;
  action: string;
  entityType: string;
  entityId: string;
  metadata?: Record<string, unknown>;
};

const insertAuditLogStmt = db.prepare(
  `INSERT INTO audit_logs
    (actor_user_id, actor_role, institute_code, action, entity_type, entity_id, metadata_json)
   VALUES (?, ?, ?, ?, ?, ?, ?)`,
);

const listAuditLogsStmt = db.prepare<[string, number], AuditLogRow>(
  `SELECT id, actor_user_id, actor_role, institute_code, action, entity_type, entity_id, metadata_json, created_at
   FROM audit_logs
   WHERE institute_code = ?
   ORDER BY created_at DESC, id DESC
   LIMIT ?`,
);

export function recordAuditLog(input: RecordAuditLogInput): void {
  insertAuditLogStmt.run(
    input.actorUserId,
    input.actorRole,
    input.instituteCode,
    input.action,
    input.entityType,
    input.entityId,
    JSON.stringify(input.metadata ?? {}),
  );
}

export function listAuditLogs(instituteCode: string, limit: number): AuditLogRow[] {
  const safeLimit = Math.min(Math.max(limit, 1), 200);
  return listAuditLogsStmt.all(instituteCode, safeLimit);
}
