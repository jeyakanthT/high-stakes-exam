import db from "./db.js";

export type DailyOperationsAggregate = {
  date: string;
  attempts_count: number;
  active_students: number;
  ai_error_rate: number;
  payment_success_count: number;
};

export type DailyOperationsAlert = {
  level: "warning" | "critical";
  metric: "ai_error_rate";
  threshold: number;
  observed: number;
  date: string;
  note: string;
};

const dailyAggregateStmt = db.prepare(
  `WITH RECURSIVE days(day) AS (
      SELECT date('now', ?)
      UNION ALL
      SELECT date(day, '+1 day')
      FROM days
      WHERE day < date('now')
    ),
    attempts_daily AS (
      SELECT
        date(created_at) AS day,
        COUNT(*) AS attempts_count,
        COUNT(DISTINCT actor_user_id) AS active_students,
        SUM(CASE WHEN json_extract(metadata_json, '$.explanation_source') IN ('gemini', 'cache', 'fallback') THEN 1 ELSE 0 END) AS ai_total_count,
        SUM(CASE WHEN json_extract(metadata_json, '$.explanation_source') = 'fallback' THEN 1 ELSE 0 END) AS ai_error_count
      FROM analytics_events
      WHERE institute_code = ?
        AND event_name = 'attempt_submit'
        AND created_at >= datetime('now', ?)
      GROUP BY date(created_at)
    ),
    payments_daily AS (
      SELECT
        date(created_at) AS day,
        COUNT(*) AS payment_success_count
      FROM analytics_events
      WHERE institute_code = ?
        AND event_name = 'payment_success'
        AND created_at >= datetime('now', ?)
      GROUP BY date(created_at)
    )
    SELECT
      days.day AS date,
      COALESCE(attempts_daily.attempts_count, 0) AS attempts_count,
      COALESCE(attempts_daily.active_students, 0) AS active_students,
      CASE
        WHEN COALESCE(attempts_daily.ai_total_count, 0) = 0 THEN 0
        ELSE ROUND((attempts_daily.ai_error_count * 100.0) / attempts_daily.ai_total_count, 2)
      END AS ai_error_rate,
      COALESCE(payments_daily.payment_success_count, 0) AS payment_success_count
    FROM days
    LEFT JOIN attempts_daily ON attempts_daily.day = days.day
    LEFT JOIN payments_daily ON payments_daily.day = days.day
    ORDER BY days.day ASC`,
);

export function getDailyOperationsAggregates(params: {
  instituteCode: string;
  days: number;
  aiErrorRateThresholdPct: number;
}): {
  rows: DailyOperationsAggregate[];
  alerts: DailyOperationsAlert[];
} {
  const safeDays = Math.min(Math.max(params.days, 1), 30);
  const startOffset = `-${safeDays - 1} days`;

  const rows = dailyAggregateStmt.all(
    startOffset,
    params.instituteCode,
    startOffset,
    params.instituteCode,
    startOffset,
  ) as DailyOperationsAggregate[];

  const alerts: DailyOperationsAlert[] = rows.flatMap((row) => {
    if (row.ai_error_rate <= params.aiErrorRateThresholdPct) {
      return [];
    }

    const level: "warning" | "critical" =
      row.ai_error_rate >= params.aiErrorRateThresholdPct * 2 ? "critical" : "warning";

    return [
      {
        level,
        metric: "ai_error_rate",
        threshold: params.aiErrorRateThresholdPct,
        observed: row.ai_error_rate,
        date: row.date,
        note:
          level === "critical"
            ? "Fallback-heavy AI behavior detected. Check Gemini upstream reliability and retry budget settings."
            : "AI fallback rate is above warning threshold. Monitor provider latency and transient failure spikes.",
      },
    ];
  });

  return { rows, alerts };
}
