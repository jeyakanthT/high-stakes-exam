import db from "./db.js";

export type Question = {
  id: string;
  exam: string;
  subject: string;
  chapter: string;
  difficulty: number;
  language_code: string;
  prompt: string;
  options: Record<string, string>;
  correct_option: string;
  explanation: string | null;
};

type QuestionRow = Omit<Question, "options"> & { options: string };

export type QuestionFilters = {
  subject: string;
  chapter?: string;
  difficulty?: number;
  limit: number;
};

function rowToQuestion(row: QuestionRow): Question {
  return {
    ...row,
    options: JSON.parse(row.options) as Record<string, string>,
  };
}

const COLS =
  "id, exam, subject, chapter, difficulty, language_code, prompt, options, correct_option, explanation";

const stmtById = db.prepare<[string], QuestionRow>(
  `SELECT ${COLS} FROM questions WHERE id = ?`,
);

export function getQuestions(filters: QuestionFilters): Question[] {
  const whereParts = ["subject = ?"];
  const params: Array<string | number> = [filters.subject.toLowerCase().trim()];

  if (filters.chapter) {
    whereParts.push("lower(chapter) = ?");
    params.push(filters.chapter.toLowerCase().trim());
  }

  if (typeof filters.difficulty === "number") {
    whereParts.push("difficulty = ?");
    params.push(filters.difficulty);
  }

  params.push(filters.limit);

  const stmt = db.prepare(
    `SELECT ${COLS} FROM questions WHERE ${whereParts.join(" AND ")} ORDER BY difficulty LIMIT ?`,
  );
  const rows = stmt.all(...params) as QuestionRow[];
  return rows.map(rowToQuestion);
}

export function findQuestion(id: string): Question | undefined {
  const row = stmtById.get(id);
  return row ? rowToQuestion(row) : undefined;
}
