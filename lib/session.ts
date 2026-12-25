import crypto from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { NextRequest } from "next/server";
import { hosted, transaction } from "./db";
import { ADMIN_COOKIE_NAME, verifyAdminToken } from "./admin-auth";

export const MEMBER_COOKIE_NAME = "adopt-member-session";

export const hashSessionToken = (token: string) =>
  crypto.createHash("sha256").update(token).digest("hex");

export const createSessionToken = () =>
  crypto.randomBytes(32).toString("base64url");

export const demoAccount = (n: number) =>
  "00000000-0000-4000-8000-00000000000" + n;

export const localRequest = (r: NextRequest) =>
  !hosted &&
  ["localhost", "127.0.0.1", "[::1]"].includes(r.nextUrl.hostname) &&
  (process.env.NODE_ENV !== "production" ||
    process.env.ALLOW_LOCAL_DEMO === "true");

export async function verifyMemberCookie(
  rawToken: string | undefined,
): Promise<{ id: string; email: string } | null> {
  if (!rawToken || rawToken.length < 20) return null;
  const tokenHash = hashSessionToken(rawToken);
  try {
    return await transaction(async (db) => {
      const res = await db.query(
        `select s.id, s.account_id, a.email, a.suspended
         from adoption.user_sessions s
         join adoption.accounts a on a.id = s.account_id
         where s.token_hash = $1
           and s.revoked_at is null
           and s.expires_at > now()`,
        [tokenHash],
      );
      const row = res.rows[0];
      if (!row || row.suspended) return null;
      await db.query(
        "update adoption.user_sessions set last_seen_at = now() where id = $1",
        [row.id],
      );
      return { id: String(row.account_id), email: String(row.email || "") };
    });
  } catch {
    return null;
  }
}

export async function identity(r: NextRequest) {
  const adminSession = verifyAdminToken(
    r.cookies.get(ADMIN_COOKIE_NAME)?.value,
  );
  if (adminSession) return adminSession;

  if (localRequest(r)) {
    const n = r.cookies.get("demo-account")?.value;
    if (/^[1-5]$/.test(n || "")) {
      return { id: demoAccount(Number(n)), email: "" };
    }
  }

  // 1. Check Supabase Bearer JWT if present
  const token = r.headers.get("authorization")?.replace(/^Bearer /, "");
  if (token && hosted) {
    const auth = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    );
    const { data, error } = await auth.auth.getUser(token);
    if (!error && data.user) {
      return { id: data.user.id, email: data.user.email || "" };
    }
  }

  // 2. Fall back to database-backed member session cookie
  const memberCookie = r.cookies.get(MEMBER_COOKIE_NAME)?.value;
  if (memberCookie) {
    return verifyMemberCookie(memberCookie);
  }

  return null;
}
