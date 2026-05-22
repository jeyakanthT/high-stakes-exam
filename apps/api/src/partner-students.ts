import db from "./db.js";

export type PartnerStudentRow = {
  id: number;
  institute_code: string;
  student_user_id: string;
  member_sequence: string;
  display_name: string;
  email: string;
  source: "manual" | "import";
  created_by_user_id: string;
  created_at: string;
};

export type PartnerStudentIdentity = {
  instituteCode: string;
  memberSequence: string;
  studentUserId: string;
  email: string;
};

export type CreatePartnerStudentInput = {
  instituteCode: string;
  memberSequence: string;
  displayName?: string;
  source: "manual" | "import";
  createdByUserId: string;
};

const insertPartnerStudentStmt = db.prepare(
  `INSERT INTO partner_students
    (institute_code, student_user_id, member_sequence, display_name, email, source, created_by_user_id)
   VALUES (?, ?, ?, ?, ?, ?, ?)`,
);

const getPartnerStudentByIdStmt = db.prepare<[number], PartnerStudentRow>(
  `SELECT id, institute_code, student_user_id, member_sequence, display_name, email, source, created_by_user_id, created_at
   FROM partner_students
   WHERE id = ?`,
);

const getPartnerStudentByInstituteAndMemberSequenceStmt = db.prepare<
  [string, string],
  Pick<PartnerStudentRow, "id">
>(
  `SELECT id
   FROM partner_students
   WHERE institute_code = ? AND member_sequence = ?
   LIMIT 1`,
);

const listPartnerStudentsStmt = db.prepare<
  [
    string | null,
    string | null,
    string | null,
    string | null,
    string | null,
    string | null,
    string | null,
    number,
  ],
  PartnerStudentRow
>(
  `SELECT id, institute_code, student_user_id, member_sequence, display_name, email, source, created_by_user_id, created_at
   FROM partner_students
   WHERE (? IS NULL OR institute_code = ?)
     AND (
       ? IS NULL
       OR student_user_id LIKE ?
       OR email LIKE ?
       OR display_name LIKE ?
       OR member_sequence LIKE ?
     )
   ORDER BY created_at DESC, id DESC
   LIMIT ?`,
);

function sanitizeInstituteCode(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]/g, "");
}

function sanitizeMemberSequence(value: string): string {
  return value.replace(/\D/g, "").padStart(4, "0").slice(-4);
}

export function buildStudentIdentity(instituteCode: string, memberSequence: string): PartnerStudentIdentity | null {
  const normalizedInstituteCode = sanitizeInstituteCode(instituteCode);
  const normalizedMemberSequence = sanitizeMemberSequence(memberSequence);

  if (!normalizedInstituteCode || !normalizedMemberSequence) {
    return null;
  }

  const studentUserId = `student${normalizedMemberSequence}`;
  const email = `${studentUserId}@c${normalizedInstituteCode}`;

  return {
    instituteCode: normalizedInstituteCode,
    memberSequence: normalizedMemberSequence,
    studentUserId,
    email,
  };
}

export function listPartnerStudents(params: {
  instituteCode?: string;
  query?: string;
  limit: number;
}): PartnerStudentRow[] {
  const safeLimit = Math.min(Math.max(params.limit, 1), 200);
  const instituteCode = params.instituteCode ? sanitizeInstituteCode(params.instituteCode) : null;
  const query = params.query?.trim() ? `%${params.query.trim()}%` : null;

  return listPartnerStudentsStmt.all(
    instituteCode,
    instituteCode,
    query,
    query,
    query,
    query,
    query,
    safeLimit,
  );
}

export function createPartnerStudent(input: CreatePartnerStudentInput): PartnerStudentRow {
  const identity = buildStudentIdentity(input.instituteCode, input.memberSequence);
  if (!identity) {
    throw new Error("invalid_identity");
  }

  const existing = getPartnerStudentByInstituteAndMemberSequenceStmt.get(
    identity.instituteCode,
    identity.memberSequence,
  );

  if (existing) {
    throw new Error("duplicate_member_sequence");
  }

  const result = insertPartnerStudentStmt.run(
    identity.instituteCode,
    identity.studentUserId,
    identity.memberSequence,
    input.displayName?.trim() ?? "",
    identity.email,
    input.source,
    input.createdByUserId,
  );

  const row = getPartnerStudentByIdStmt.get(Number(result.lastInsertRowid));
  if (!row) {
    throw new Error("insert_failed");
  }

  return row;
}
