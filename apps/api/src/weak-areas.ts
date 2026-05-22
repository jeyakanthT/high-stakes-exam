import db from "./db.js";

type WeakAreaRow = {
  subject: string;
  chapter: string;
  wrong_count: number;
  attempts_count: number;
  wrong_7d: number;
  attempts_7d: number;
  wrong_prev_7d: number;
  attempts_prev_7d: number;
  last_attempt_score: number;
  last_attempt_at: string;
};

export type WeakArea = {
  subject: string;
  chapter: string;
  wrong_count: number;
  attempts_count: number;
  wrong_rate: number;
  weakness_score: number;
  confidence: "low" | "medium" | "high";
  trend_7d: number;
  trend_label: "improving" | "worsening" | "stable" | "baseline_low";
  last_attempt_score: number;
  last_attempt_at: string;
};

const MIN_SAMPLE_SIZE = 8;
const TREND_MIN_BASELINE_ATTEMPTS = 5;

const weakAreasStmt = db.prepare<[string], WeakAreaRow>(`
  SELECT
    q.subject AS subject,
    q.chapter AS chapter,
    SUM(CASE WHEN a.is_correct = 0 THEN 1 ELSE 0 END) AS wrong_count,
    COUNT(*) AS attempts_count,
    SUM(CASE WHEN a.is_correct = 0 AND a.created_at >= datetime('now', '-7 day') THEN 1 ELSE 0 END) AS wrong_7d,
    SUM(CASE WHEN a.created_at >= datetime('now', '-7 day') THEN 1 ELSE 0 END) AS attempts_7d,
    SUM(
      CASE
        WHEN a.is_correct = 0
         AND a.created_at < datetime('now', '-7 day')
         AND a.created_at >= datetime('now', '-14 day')
        THEN 1
        ELSE 0
      END
    ) AS wrong_prev_7d,
    SUM(
      CASE
        WHEN a.created_at < datetime('now', '-7 day')
         AND a.created_at >= datetime('now', '-14 day')
        THEN 1
        ELSE 0
      END
    ) AS attempts_prev_7d,
    (
      SELECT CASE WHEN a2.is_correct = 1 THEN 100 ELSE 0 END
      FROM attempts a2
      INNER JOIN questions q2 ON q2.id = a2.question_id
      WHERE a2.student_id = a.student_id
        AND q2.subject = q.subject
        AND q2.chapter = q.chapter
      ORDER BY a2.created_at DESC, a2.id DESC
      LIMIT 1
    ) AS last_attempt_score,
    (
      SELECT a2.created_at
      FROM attempts a2
      INNER JOIN questions q2 ON q2.id = a2.question_id
      WHERE a2.student_id = a.student_id
        AND q2.subject = q.subject
        AND q2.chapter = q.chapter
      ORDER BY a2.created_at DESC, a2.id DESC
      LIMIT 1
    ) AS last_attempt_at
  FROM attempts a
  INNER JOIN questions q ON q.id = a.question_id
  WHERE a.student_id = ?
  GROUP BY q.subject, a.chapter
  HAVING attempts_count > 0
`);

function round2(value: number): number {
  return Number(value.toFixed(2));
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function computeRatePercent(wrong: number, attempts: number): number {
  if (attempts <= 0) {
    return 0;
  }

  return round2((wrong / attempts) * 100);
}

function computeConfidence(attemptsCount: number): "low" | "medium" | "high" {
  if (attemptsCount >= 16) {
    return "high";
  }

  if (attemptsCount >= MIN_SAMPLE_SIZE) {
    return "medium";
  }

  return "low";
}

function computeWeaknessScore(wrongRate: number, attemptsCount: number): number {
  const confidenceFactor = Math.min(1, attemptsCount / MIN_SAMPLE_SIZE);
  return round2(wrongRate * confidenceFactor);
}

function computeTrend(
  currentWrong: number,
  currentAttempts: number,
  previousWrong: number,
  previousAttempts: number,
): { trend_7d: number; trend_label: WeakArea["trend_label"] } {
  if (currentAttempts < TREND_MIN_BASELINE_ATTEMPTS || previousAttempts < TREND_MIN_BASELINE_ATTEMPTS) {
    return {
      trend_7d: 0,
      trend_label: "baseline_low",
    };
  }

  const currentRate = computeRatePercent(currentWrong, currentAttempts);
  const previousRate = computeRatePercent(previousWrong, previousAttempts);
  const delta = round2(clamp(currentRate - previousRate, -100, 100));

  if (delta > 1) {
    return { trend_7d: delta, trend_label: "worsening" };
  }

  if (delta < -1) {
    return { trend_7d: delta, trend_label: "improving" };
  }

  return { trend_7d: delta, trend_label: "stable" };
}

export function getWeakAreasByStudent(studentId: string, limit: number): WeakArea[] {
  const safeLimit = Math.min(Math.max(limit, 1), 20);
  const rows = weakAreasStmt.all(studentId);

  const ranked = rows
    .filter((row) => row.wrong_count > 0)
    .map((row) => {
      const wrongRate = computeRatePercent(row.wrong_count, row.attempts_count);
      const weaknessScore = computeWeaknessScore(wrongRate, row.attempts_count);
      const trend = computeTrend(
        row.wrong_7d,
        row.attempts_7d,
        row.wrong_prev_7d,
        row.attempts_prev_7d,
      );

      return {
        subject: row.subject,
        chapter: row.chapter,
        wrong_count: row.wrong_count,
        attempts_count: row.attempts_count,
        wrong_rate: wrongRate,
        weakness_score: weaknessScore,
        confidence: computeConfidence(row.attempts_count),
        trend_7d: trend.trend_7d,
        trend_label: trend.trend_label,
        last_attempt_score: row.last_attempt_score,
        last_attempt_at: row.last_attempt_at,
      } as WeakArea;
    })
    .sort((a, b) => {
      if (b.weakness_score !== a.weakness_score) {
        return b.weakness_score - a.weakness_score;
      }

      if (b.wrong_count !== a.wrong_count) {
        return b.wrong_count - a.wrong_count;
      }

      return a.chapter.localeCompare(b.chapter);
    });

  return ranked.slice(0, safeLimit);
}
