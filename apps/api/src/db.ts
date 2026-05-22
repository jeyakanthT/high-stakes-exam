import Database from "better-sqlite3";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// DB_PATH env → explicit path; default to <repo>/apps/api/data/dev.db
const DB_PATH =
  process.env.DB_PATH ?? path.join(__dirname, "../data/dev.db");

fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });

const db = new Database(DB_PATH);
db.pragma("journal_mode = WAL");
db.pragma("foreign_keys = ON");

// ── Schema ────────────────────────────────────────────────────────────────────
db.exec(`
  CREATE TABLE IF NOT EXISTS questions (
    id             TEXT    PRIMARY KEY,
    exam           TEXT    NOT NULL,
    subject        TEXT    NOT NULL,
    chapter        TEXT    NOT NULL,
    difficulty     INTEGER NOT NULL CHECK(difficulty BETWEEN 1 AND 5),
    language_code  TEXT    NOT NULL DEFAULT 'en',
    prompt         TEXT    NOT NULL,
    options        TEXT    NOT NULL,
    correct_option TEXT    NOT NULL,
    explanation    TEXT,
    created_at     TEXT    NOT NULL DEFAULT (datetime('now'))
  );

  CREATE INDEX IF NOT EXISTS idx_questions_subject ON questions(subject);

  CREATE TABLE IF NOT EXISTS attempts (
    id              INTEGER PRIMARY KEY AUTOINCREMENT,
    student_id      TEXT    NOT NULL,
    question_id     TEXT    NOT NULL REFERENCES questions(id),
    selected_option TEXT    NOT NULL,
    is_correct      INTEGER NOT NULL,
    time_ms         INTEGER,
    chapter         TEXT    NOT NULL,
    created_at      TEXT    NOT NULL DEFAULT (datetime('now'))
  );

  CREATE INDEX IF NOT EXISTS idx_attempts_student_created_at ON attempts(student_id, created_at DESC);
  CREATE INDEX IF NOT EXISTS idx_attempts_question_id ON attempts(question_id);

  CREATE TABLE IF NOT EXISTS coach_sessions (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    student_id    TEXT    NOT NULL,
    coach_user_id TEXT    NOT NULL,
    starts_at     TEXT    NOT NULL,
    status        TEXT    NOT NULL DEFAULT 'scheduled' CHECK(status IN ('scheduled', 'completed', 'cancelled')),
    notes         TEXT,
    created_at    TEXT    NOT NULL DEFAULT (datetime('now')),
    updated_at    TEXT    NOT NULL DEFAULT (datetime('now'))
  );

  CREATE INDEX IF NOT EXISTS idx_coach_sessions_coach_starts_at ON coach_sessions(coach_user_id, starts_at DESC);
  CREATE INDEX IF NOT EXISTS idx_coach_sessions_student_id ON coach_sessions(student_id);

  CREATE TABLE IF NOT EXISTS partner_students (
    id                 INTEGER PRIMARY KEY AUTOINCREMENT,
    institute_code     TEXT    NOT NULL,
    student_user_id    TEXT    NOT NULL,
    member_sequence    TEXT    NOT NULL,
    display_name       TEXT    NOT NULL DEFAULT '',
    email              TEXT    NOT NULL,
    source             TEXT    NOT NULL DEFAULT 'manual' CHECK(source IN ('manual', 'import')),
    created_by_user_id TEXT    NOT NULL,
    created_at         TEXT    NOT NULL DEFAULT (datetime('now')),
    UNIQUE(institute_code, student_user_id),
    UNIQUE(institute_code, member_sequence)
  );

  CREATE INDEX IF NOT EXISTS idx_partner_students_institute_created_at ON partner_students(institute_code, created_at DESC);
  CREATE INDEX IF NOT EXISTS idx_partner_students_student_user_id ON partner_students(student_user_id);

  CREATE TABLE IF NOT EXISTS audit_logs (
    id                INTEGER PRIMARY KEY AUTOINCREMENT,
    actor_user_id     TEXT    NOT NULL,
    actor_role        TEXT    NOT NULL,
    institute_code    TEXT    NOT NULL,
    action            TEXT    NOT NULL,
    entity_type       TEXT    NOT NULL,
    entity_id         TEXT    NOT NULL,
    metadata_json     TEXT    NOT NULL DEFAULT '{}',
    created_at        TEXT    NOT NULL DEFAULT (datetime('now'))
  );

  CREATE INDEX IF NOT EXISTS idx_audit_logs_institute_created_at ON audit_logs(institute_code, created_at DESC);
  CREATE INDEX IF NOT EXISTS idx_audit_logs_action ON audit_logs(action);

  CREATE TABLE IF NOT EXISTS analytics_events (
    id             INTEGER PRIMARY KEY AUTOINCREMENT,
    institute_code TEXT    NOT NULL,
    actor_user_id  TEXT    NOT NULL,
    actor_role     TEXT    NOT NULL,
    event_name     TEXT    NOT NULL,
    metadata_json  TEXT    NOT NULL DEFAULT '{}',
    created_at     TEXT    NOT NULL DEFAULT (datetime('now'))
  );

  CREATE INDEX IF NOT EXISTS idx_analytics_events_institute_created_at ON analytics_events(institute_code, created_at DESC);
  CREATE INDEX IF NOT EXISTS idx_analytics_events_event_name ON analytics_events(event_name);

  CREATE TABLE IF NOT EXISTS payments (
    id               INTEGER PRIMARY KEY AUTOINCREMENT,
    institute_code   TEXT    NOT NULL,
    actor_user_id    TEXT    NOT NULL,
    actor_role       TEXT    NOT NULL,
    order_id         TEXT    NOT NULL UNIQUE,
    payment_id       TEXT,
    amount           INTEGER NOT NULL,
    currency         TEXT    NOT NULL,
    receipt          TEXT    NOT NULL DEFAULT '',
    plan_code        TEXT    NOT NULL DEFAULT '',
    idempotency_key  TEXT,
    status           TEXT    NOT NULL CHECK(status IN ('created', 'authorized', 'captured', 'failed')),
    raw_event_json   TEXT    NOT NULL DEFAULT '{}',
    created_at       TEXT    NOT NULL DEFAULT (datetime('now')),
    updated_at       TEXT    NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS payment_webhook_events (
    id               INTEGER PRIMARY KEY AUTOINCREMENT,
    event_id         TEXT    NOT NULL UNIQUE,
    event_name       TEXT    NOT NULL,
    order_id         TEXT    NOT NULL,
    payment_id       TEXT,
    raw_event_json   TEXT    NOT NULL DEFAULT '{}',
    processed_at     TEXT    NOT NULL DEFAULT (datetime('now'))
  );

  CREATE INDEX IF NOT EXISTS idx_payments_institute_created_at ON payments(institute_code, created_at DESC);
  CREATE INDEX IF NOT EXISTS idx_payments_status ON payments(status);
  CREATE INDEX IF NOT EXISTS idx_payment_webhook_events_order_processed_at
    ON payment_webhook_events(order_id, processed_at DESC);
`);

function ensureColumn(tableName: string, columnName: string, definition: string): void {
  const rows = db.prepare(`PRAGMA table_info(${tableName})`).all() as Array<{ name: string }>;
  const exists = rows.some((row) => row.name === columnName);
  if (!exists) {
    db.exec(`ALTER TABLE ${tableName} ADD COLUMN ${columnName} ${definition}`);
  }
}

// Keep older local SQLite files forward-compatible without manual migrations.
ensureColumn("payments", "receipt", "TEXT NOT NULL DEFAULT ''");
ensureColumn("payments", "plan_code", "TEXT NOT NULL DEFAULT ''");
ensureColumn("payments", "idempotency_key", "TEXT");

db.exec(`
  CREATE UNIQUE INDEX IF NOT EXISTS idx_payments_idempotency_key
    ON payments(institute_code, actor_user_id, idempotency_key)
    WHERE idempotency_key IS NOT NULL;
`);

// ── Seed ──────────────────────────────────────────────────────────────────────
// INSERT OR IGNORE keeps this idempotent; no data is overwritten on restart.
// PostgreSQL equivalent: INSERT ... ON CONFLICT (id) DO NOTHING
const insertQuestion = db.prepare(`
  INSERT OR IGNORE INTO questions
    (id, exam, subject, chapter, difficulty, language_code, prompt, options, correct_option, explanation)
  VALUES
    (@id, @exam, @subject, @chapter, @difficulty, @language_code, @prompt, @options, @correct_option, @explanation)
`);

const seed = db.transaction(
  (rows: Array<Record<string, string | number | null>>) => {
    for (const row of rows) insertQuestion.run(row);
  },
);

seed([
  // ── Physics ─────────────────────────────────────────────────────────────
  {
    id: "phy-001", exam: "NEET", subject: "physics",
    chapter: "Laws of Motion", difficulty: 2, language_code: "en",
    prompt: "A body of mass 5 kg is acted upon by a net force of 20 N. What is its acceleration?",
    options: JSON.stringify({ A: "2 m/s²", B: "4 m/s²", C: "100 m/s²", D: "0.25 m/s²" }),
    correct_option: "B",
    explanation: "Newton's second law: F = ma → a = F/m = 20 / 5 = 4 m/s².",
  },
  {
    id: "phy-002", exam: "NEET", subject: "physics",
    chapter: "Work, Energy and Power", difficulty: 2, language_code: "en",
    prompt: "A 10 kg object is lifted to a height of 5 m (g = 10 m/s²). What is the work done against gravity?",
    options: JSON.stringify({ A: "500 J", B: "50 J", C: "5000 J", D: "250 J" }),
    correct_option: "A",
    explanation: "W = mgh = 10 × 10 × 5 = 500 J.",
  },
  {
    id: "phy-003", exam: "NEET", subject: "physics",
    chapter: "Ray Optics", difficulty: 2, language_code: "en",
    prompt: "A concave mirror has a focal length of 20 cm. What is its radius of curvature?",
    options: JSON.stringify({ A: "10 cm", B: "20 cm", C: "40 cm", D: "5 cm" }),
    correct_option: "C",
    explanation: "Radius of curvature R = 2f = 2 × 20 = 40 cm.",
  },
  {
    id: "phy-004", exam: "NEET", subject: "physics",
    chapter: "Electric Charges and Fields", difficulty: 3, language_code: "en",
    prompt: "Coulomb's constant (k) in SI units is approximately equal to:",
    options: JSON.stringify({
      A: "8.85 × 10⁻¹² N·m²/C²",
      B: "6.67 × 10⁻¹¹ N·m²/kg²",
      C: "9 × 10⁹ N·m²/C²",
      D: "1.6 × 10⁻¹⁹ C",
    }),
    correct_option: "C",
    explanation:
      "k = 1 / (4πε₀) ≈ 9 × 10⁹ N·m²/C². The other values are the permittivity of free space, gravitational constant, and elementary charge respectively.",
  },
  {
    id: "phy-005", exam: "NEET", subject: "physics",
    chapter: "Oscillations", difficulty: 3, language_code: "en",
    prompt: "The time period of a simple pendulum depends on which of the following?",
    options: JSON.stringify({
      A: "Mass of the bob",
      B: "Amplitude of oscillation",
      C: "Length of the pendulum",
      D: "Material of the bob",
    }),
    correct_option: "C",
    explanation:
      "T = 2π√(L/g). The time period depends only on the length L and acceleration due to gravity g, not on mass, amplitude, or material.",
  },

  // ── Chemistry ────────────────────────────────────────────────────────────
  {
    id: "che-001", exam: "NEET", subject: "chemistry",
    chapter: "Periodic Classification of Elements", difficulty: 1, language_code: "en",
    prompt: "The electronic configuration 2, 8, 8, 2 corresponds to which element?",
    options: JSON.stringify({ A: "Mg", B: "Ca", C: "Sr", D: "Ba" }),
    correct_option: "B",
    explanation: "Calcium (Ca, Z = 20) has the configuration 2, 8, 8, 2. Mg has Z = 12 (2, 8, 2).",
  },
  {
    id: "che-002", exam: "NEET", subject: "chemistry",
    chapter: "Some Basic Concepts of Chemistry", difficulty: 1, language_code: "en",
    prompt: "The number of atoms present in 1 mole of any element is:",
    options: JSON.stringify({
      A: "6.022 × 10²²",
      B: "6.022 × 10²³",
      C: "6.022 × 10²⁴",
      D: "1.66 × 10⁻²⁴",
    }),
    correct_option: "B",
    explanation:
      "Avogadro's number Nₐ = 6.022 × 10²³ mol⁻¹. One mole of any substance contains exactly Nₐ entities.",
  },
  {
    id: "che-003", exam: "NEET", subject: "chemistry",
    chapter: "Chemical Bonding and Molecular Structure", difficulty: 2, language_code: "en",
    prompt: "Which of the following elements has the highest electronegativity?",
    options: JSON.stringify({ A: "Oxygen", B: "Nitrogen", C: "Fluorine", D: "Chlorine" }),
    correct_option: "C",
    explanation:
      "Fluorine (F, χ = 3.98 on the Pauling scale) is the most electronegative element in the periodic table.",
  },
  {
    id: "che-004", exam: "NEET", subject: "chemistry",
    chapter: "Thermodynamics", difficulty: 3, language_code: "en",
    prompt:
      "For a spontaneous process at constant temperature and pressure, the Gibbs free energy change (ΔG) must be:",
    options: JSON.stringify({ A: "ΔG > 0", B: "ΔG = 0", C: "ΔG < 0", D: "ΔG ≥ 0" }),
    correct_option: "C",
    explanation:
      "A process is spontaneous when ΔG < 0 at constant T and P. ΔG = 0 indicates equilibrium; ΔG > 0 means non-spontaneous.",
  },
  {
    id: "che-005", exam: "NEET", subject: "chemistry",
    chapter: "Organic Chemistry: Basic Principles", difficulty: 1, language_code: "en",
    prompt: "Which functional group is characteristic of alcohols?",
    options: JSON.stringify({ A: "—COOH", B: "—OH", C: "—NH₂", D: "—CHO" }),
    correct_option: "B",
    explanation:
      "Alcohols contain the hydroxyl group (—OH) attached to a carbon. —COOH is carboxyl (acids), —NH₂ is amino (amines), —CHO is aldehyde.",
  },

  // ── Biology ──────────────────────────────────────────────────────────────
  {
    id: "bio-001", exam: "NEET", subject: "biology",
    chapter: "Cell: The Unit of Life", difficulty: 1, language_code: "en",
    prompt: "Which organelle is called the 'powerhouse of the cell'?",
    options: JSON.stringify({ A: "Nucleus", B: "Mitochondria", C: "Ribosome", D: "Golgi body" }),
    correct_option: "B",
    explanation:
      "Mitochondria synthesise ATP via cellular respiration, supplying most of the cell's energy — hence 'powerhouse of the cell'.",
  },
  {
    id: "bio-002", exam: "NEET", subject: "biology",
    chapter: "Molecular Basis of Inheritance", difficulty: 3, language_code: "en",
    prompt:
      "A point mutation that changes a codon but does NOT alter the amino acid incorporated is called a:",
    options: JSON.stringify({
      A: "Missense mutation",
      B: "Nonsense mutation",
      C: "Silent mutation",
      D: "Frameshift mutation",
    }),
    correct_option: "C",
    explanation:
      "Silent (synonymous) mutations change a base pair but the new codon still codes for the same amino acid due to codon degeneracy.",
  },
  {
    id: "bio-003", exam: "NEET", subject: "biology",
    chapter: "Photosynthesis in Higher Plants", difficulty: 2, language_code: "en",
    prompt:
      "Which gas is released as a by-product during the light-dependent reactions of photosynthesis?",
    options: JSON.stringify({ A: "CO₂", B: "N₂", C: "O₂", D: "H₂" }),
    correct_option: "C",
    explanation:
      "During the light reactions, water molecules are split (photolysis) to produce electrons, protons, and O₂. The oxygen is released into the atmosphere.",
  },
  {
    id: "bio-004", exam: "NEET", subject: "biology",
    chapter: "Body Fluids and Circulation", difficulty: 2, language_code: "en",
    prompt:
      "Which chamber of the human heart receives oxygenated blood directly from the lungs?",
    options: JSON.stringify({
      A: "Right atrium",
      B: "Right ventricle",
      C: "Left atrium",
      D: "Left ventricle",
    }),
    correct_option: "C",
    explanation:
      "Oxygenated blood from the lungs returns via the pulmonary veins to the left atrium, then passes to the left ventricle before being pumped to the body.",
  },
  {
    id: "bio-005", exam: "NEET", subject: "biology",
    chapter: "Ecosystem", difficulty: 2, language_code: "en",
    prompt: "In a food chain, the organisms at the first trophic level are always:",
    options: JSON.stringify({
      A: "Herbivores",
      B: "Carnivores",
      C: "Producers (autotrophs)",
      D: "Decomposers",
    }),
    correct_option: "C",
    explanation:
      "Producers (green plants and other autotrophs) form the first trophic level because they fix solar energy into organic compounds via photosynthesis.",
  },
]);

export default db;

/*
 * PostgreSQL migration guide (swap when moving to prod):
 *  1. Replace `better-sqlite3` with `postgres` or `pg` package.
 *  2. Change `options TEXT` column to `options JSONB`.
 *  3. Replace `INSERT OR IGNORE` with `INSERT ... ON CONFLICT (id) DO NOTHING`.
 *  4. Replace `datetime('now')` default with `NOW()`.
 *  5. Export an async `query(sql, params)` helper and await all DB calls in questions.ts.
 *  6. Set DB_PATH (or DATABASE_URL) in environment; remove the fs.mkdirSync call.
 */
