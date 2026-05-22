import db from "./db.js";

const ALLOWED_STATUS = ["scheduled", "completed", "cancelled"] as const;

export type CoachSessionStatus = (typeof ALLOWED_STATUS)[number];

export type CoachSessionRow = {
  id: number;
  student_id: string;
  coach_user_id: string;
  starts_at: string;
  status: CoachSessionStatus;
  notes: string | null;
  created_at: string;
  updated_at: string;
};

export type CreateCoachSessionInput = {
  studentId: string;
  coachUserId: string;
  startsAt: string;
  notes?: string;
};

export type UpdateCoachSessionInput = {
  status?: CoachSessionStatus;
  startsAt?: string;
  notes?: string;
};

const insertCoachSessionStmt = db.prepare(
  `INSERT INTO coach_sessions
    (student_id, coach_user_id, starts_at, status, notes)
   VALUES (?, ?, ?, 'scheduled', ?)`,
);

const listCoachSessionsStmt = db.prepare<
  [string | null, string | null, string | null, string | null, number],
  CoachSessionRow
>(
  `SELECT id, student_id, coach_user_id, starts_at, status, notes, created_at, updated_at
   FROM coach_sessions
   WHERE (? IS NULL OR coach_user_id = ?)
     AND (? IS NULL OR status = ?)
   ORDER BY datetime(starts_at) DESC, id DESC
   LIMIT ?`,
);

const getCoachSessionByIdStmt = db.prepare<[number], CoachSessionRow>(
  `SELECT id, student_id, coach_user_id, starts_at, status, notes, created_at, updated_at
   FROM coach_sessions
   WHERE id = ?`,
);

const updateCoachSessionStmt = db.prepare<[string, string, string | null, number]>(
  `UPDATE coach_sessions
   SET starts_at = ?,
       status = ?,
       notes = ?,
       updated_at = datetime('now')
   WHERE id = ?`,
);

const deleteCoachSessionStmt = db.prepare<[number]>(
  `DELETE FROM coach_sessions WHERE id = ?`,
);

export function isValidCoachSessionStatus(value: string): value is CoachSessionStatus {
  return ALLOWED_STATUS.includes(value as CoachSessionStatus);
}

export function createCoachSession(input: CreateCoachSessionInput): CoachSessionRow {
  const result = insertCoachSessionStmt.run(
    input.studentId,
    input.coachUserId,
    input.startsAt,
    input.notes?.trim() || null,
  );

  return getCoachSessionById(Number(result.lastInsertRowid));
}

export function listCoachSessions(params: {
  coachUserId?: string;
  status?: CoachSessionStatus;
  limit: number;
}): CoachSessionRow[] {
  const safeLimit = Math.min(Math.max(params.limit, 1), 100);
  const coachUserId = params.coachUserId ?? null;
  const status = params.status ?? null;

  return listCoachSessionsStmt.all(coachUserId, coachUserId, status, status, safeLimit);
}

export function getCoachSessionById(id: number): CoachSessionRow {
  const row = getCoachSessionByIdStmt.get(id);
  if (!row) {
    throw new Error("Coach session not found");
  }

  return row;
}

export function updateCoachSession(id: number, input: UpdateCoachSessionInput): CoachSessionRow {
  const existing = getCoachSessionById(id);

  const nextStartsAt = input.startsAt ?? existing.starts_at;
  const nextStatus = input.status ?? existing.status;
  const nextNotes = input.notes !== undefined ? input.notes.trim() || null : existing.notes;

  updateCoachSessionStmt.run(nextStartsAt, nextStatus, nextNotes, id);
  return getCoachSessionById(id);
}

export function deleteCoachSession(id: number): void {
  deleteCoachSessionStmt.run(id);
}
