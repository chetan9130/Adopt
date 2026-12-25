import { NextRequest, NextResponse } from "next/server";
import {
  ADMIN_ACCOUNT_ID,
  ADMIN_COOKIE_NAME,
  adminAuthConfigured,
  signAdminToken,
  verifyAdminCredentials,
} from "../../../../lib/admin-auth";
import { transaction } from "../../../../lib/db";
import { checkRateLimitAsync, clientIp } from "../../../../lib/rate-limit";
import { isSameOrigin } from "../../../../lib/security";

export const dynamic = "force-dynamic";

export async function POST(r: NextRequest) {
  try {
    if (!isSameOrigin(r)) {
      return NextResponse.json({ error: "Origin mismatch." }, { status: 403 });
    }
    const ip = clientIp(r);
    // Strict brute-force protection: 5 failed attempts per IP trigger a 15-minute lockout
    if (!(await checkRateLimitAsync(`admin-login:ip:${ip}`, 5, 15 * 60_000))) {
      return NextResponse.json(
        {
          error:
            "Too many login attempts. Admin sign-in is locked for 15 minutes.",
        },
        { status: 429 },
      );
    }

    if (!adminAuthConfigured()) {
      return NextResponse.json(
        {
          error:
            "Administrator credentials are not configured on this server. Set ADMIN_EMAIL, ADMIN_PASSWORD, and ADMIN_SESSION_SECRET.",
        },
        { status: 503 },
      );
    }

    const body = await r.json();
    const email = String(body?.email || "").trim().toLowerCase();
    const password = String(body?.password || "");

    if (!email || !password) {
      return NextResponse.json(
        { error: "Enter both admin email and password." },
        { status: 400 },
      );
    }

    // Also enforce per-account lockout so rotating IPs cannot brute-force ADMIN_EMAIL
    if (
      !(await checkRateLimitAsync(`admin-login:email:${email}`, 5, 15 * 60_000))
    ) {
      return NextResponse.json(
        {
          error:
            "Too many login attempts for this account. Please wait 15 minutes.",
        },
        { status: 429 },
      );
    }

    if (!verifyAdminCredentials(email, password)) {
      return NextResponse.json(
        { error: "Invalid administrator email or password." },
        { status: 401 },
      );
    }

    // Ensure the admin account record exists in adoption.accounts
    await transaction(async (db) => {
      await db.query(
        `insert into adoption.accounts(id, email, admin, role, display_name)
         values($1, $2, true, 'admin', 'Platform Administrator')
         on conflict(id) do update
         set email = excluded.email, admin = true, role = 'admin', suspended = false`,
        [ADMIN_ACCOUNT_ID, email],
      );
    });

    const token = signAdminToken(email);
    const res = NextResponse.json({
      ok: true,
      email,
      role: "admin",
    });
    res.cookies.set(ADMIN_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 12,
    });
    return res;
  } catch (e: any) {
    console.error("Admin login failed", e?.message || e);
    return NextResponse.json(
      { error: "Unable to sign in right now. Please try again." },
      { status: 500 },
    );
  }
}

export async function DELETE(r: NextRequest) {
  if (!isSameOrigin(r)) {
    return NextResponse.json({ error: "Origin mismatch." }, { status: 403 });
  }
  const res = NextResponse.json({ ok: true });
  res.cookies.set(ADMIN_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
  return res;
}
