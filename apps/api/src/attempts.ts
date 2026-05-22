import db from "./db.js";

export type PersistAttemptInput = {
  studentId: string;
  questionId: string;
  selectedOption: string;
  isCorrect: boolean;
  chapter: string;
  timeMs?: number;
};

export type AttemptRow = {
  id: number;
  student_id: string;
  question_id: string;
  selected_option: string;
  is_correct: number;
  time_ms: number | null;
  chapter: string;
  created_at: string;
};

export type RecentAttemptRow = {
  id: number;
  selected_option: string;
  is_correct: number;
  chapter: string;
  created_at: string;
};

const insertAttemptStmt = db.prepare(
  `INSERT INTO attempts
    (student_id, question_id, selected_option, is_correct, time_ms, chapter)
   VALUES (?, ?, ?, ?, ?, ?)`,
);

const listAttemptsByStudentStmt = db.prepare<[string, number], AttemptRow>(
  `SELECT id, student_id, question_id, selected_option, is_correct, time_ms, chapter, created_at
   FROM attempts
   WHERE student_id = ?
   ORDER BY created_at DESC, id DESC
   LIMIT ?`,
);

const findRecentAttemptStmt = db.prepare<[string, string, number], RecentAttemptRow>(
  `SELECT id, selected_option, is_correct, chapter, created_at
   FROM attempts
   WHERE student_id = ?
     AND question_id = ?
     AND created_at >= datetime('now', '-' || ? || ' seconds')
   ORDER BY created_at DESC, id DESC
   LIMIT 1`,
);

export function persistAttempt(input: PersistAttemptInput): void {
  insertAttemptStmt.run(
    input.studentId,
    input.questionId,
    input.selectedOption,
    input.isCorrect ? 1 : 0,
    input.timeMs ?? null,
    input.chapter,
  );
}

export function listAttemptsByStudent(studentId: string, limit: number): AttemptRow[] {
  const safeLimit = Math.min(Math.max(limit, 1), 100);
  return listAttemptsByStudentStmt.all(studentId, safeLimit);
}

export function findRecentAttempt(studentId: string, questionId: string, withinSeconds = 5): RecentAttemptRow | undefined {
  const safeWindowSeconds = Math.min(Math.max(withinSeconds, 1), 30);
  return findRecentAttemptStmt.get(studentId, questionId, safeWindowSeconds);
}