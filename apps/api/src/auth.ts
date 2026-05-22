import { createMiddleware } from "hono/factory";
import type { Context } from "hono";
import { jwtVerify, type JWTPayload } from "jose";
import { config } from "./config.js";

type UserRole = "student" | "admin" | "superadmin" | "coach";

type AuthUser = {
  userId: string;
  role: UserRole;
  instituteCode: string;
  email: string;
  memberSequence: string;
};

type AppEnv = {
  Variables: {
    authUser: AuthUser;
  };
};

interface SupabaseJwtPayload extends JWTPayload {
  email?: string;
  app_metadata?: {
    role?: string;
    institute_code?: string;
    member_sequence?: string;
  };
}

const ALLOWED_ROLES: UserRole[] = ["student", "admin", "superadmin", "coach"];

function sanitizeInstituteCode(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]/g, "");
}

function sanitizeMemberSequence(value: string): string {
  return value.replace(/\D/g, "").padStart(4, "0").slice(-4);
}

function toRolePrefix(role: UserRole): string {
  if (role === "admin") {
    return "admin";
  }

  if (role === "superadmin") {
    return "superadmin";
  }

  return role;
}

function getBearerToken(c: Context): string | null {
  const authHeader = c.req.header("authorization");
  if (!authHeader) return null;

  const [scheme, token] = authHeader.split(" ");
  if (scheme?.toLowerCase() !== "bearer" || !token) return null;
  return token;
}

function parseDevToken(token: string): AuthUser | null {
  const parts = token.split(":");

  // Backward compatible format: dev:<role>:<userId>
  if (parts.length === 3) {
    const [prefix, role, userId] = parts;
    if (prefix !== "dev" || !role || !userId) return null;
    if (!ALLOWED_ROLES.includes(role as UserRole)) return null;

    return {
      userId,
      role: role as UserRole,
      instituteCode: "default",
      email: `${userId}@cdefault`,
      memberSequence: "0001",
    };
  }

  // Institute scoped format: dev:<instituteCode>:<role>:<memberSequence>
  if (parts.length !== 4) {
    return null;
  }

  const [prefix, rawInstituteCode, role, rawMemberSequence] = parts;
  if (prefix !== "dev" || !rawInstituteCode || !role || !rawMemberSequence) return null;
  if (!ALLOWED_ROLES.includes(role as UserRole)) return null;

  const instituteCode = sanitizeInstituteCode(rawInstituteCode);
  const memberSequence = sanitizeMemberSequence(rawMemberSequence);
  if (!instituteCode || !memberSequence) return null;

  const rolePrefix = toRolePrefix(role as UserRole);
  const userId = `${rolePrefix}${memberSequence}`;

  return {
    userId,
    role: role as UserRole,
    instituteCode,
    email: `${userId}@c${instituteCode}`,
    memberSequence,
  };
}

// ── Supabase JWT verification ─────────────────────────────────────────────────

async function verifySupabaseJwt(token: string): Promise<AuthUser | null> {
  const secret = config.supabase.jwtSecret;
  if (!secret) return null;

  try {
    const secretBytes = new TextEncoder().encode(secret);
    const { payload } = await jwtVerify<SupabaseJwtPayload>(token, secretBytes, {
      algorithms: ["HS256"],
      clockTolerance: 30,
    });

    const userId = payload.sub;
    const email = payload.email ?? "";
    const appMeta = payload.app_metadata;
    const role = appMeta?.role as UserRole | undefined;
    const instituteCode = appMeta?.institute_code ?? "";
    const memberSequence = appMeta?.member_sequence ?? "0001";

    if (!userId || !role || !ALLOWED_ROLES.includes(role) || !instituteCode) {
      return null;
    }

    return { userId, role, instituteCode, email, memberSequence };
  } catch {
    // Swallow all jose errors (expired, bad sig, malformed) — generic 401
    return null;
  }
}

// ── Middleware ────────────────────────────────────────────────────────────────

export const requireAuth = createMiddleware<AppEnv>(async (c, next) => {
  const token = getBearerToken(c);
  if (!token) {
    return c.json({ error: "Unauthorized" }, 401);
  }

  // Branch 1: dev token (always accepted for local dev)
  if (token.startsWith("dev:")) {
    const user = parseDevToken(token);
    if (!user) {
      return c.json(
        {
          error:
            "Invalid token format. Use Bearer dev:<instituteCode>:<role>:<memberSequence> (or legacy dev:<role>:<userId>).",
        },
        401,
      );
    }
    c.set("authUser", user);
    await next();
    return;
  }

  // Branch 2: Supabase JWT (active when SUPABASE_JWT_SECRET is configured)
  if (config.supabase.jwtSecret) {
    const user = await verifySupabaseJwt(token);
    if (!user) {
      return c.json({ error: "Invalid or expired token." }, 401);
    }
    c.set("authUser", user);
    await next();
    return;
  }

  // Branch 3: JWT secret not configured and not a dev token
  return c.json(
    {
      error:
        "Invalid token format. Use Bearer dev:<instituteCode>:<role>:<memberSequence> (or legacy dev:<role>:<userId>).",
    },
    401,
  );
});

export function requireRole(roles: UserRole[]) {
  return createMiddleware<AppEnv>(async (c, next) => {
    const user = c.get("authUser") as AuthUser | undefined;

    if (!user) {
      return c.json({ error: "Unauthorized" }, 401);
    }

    if (!roles.includes(user.role)) {
      return c.json({ error: "Forbidden" }, 403);
    }

    await next();
  });
}

export type { AuthUser, UserRole };
