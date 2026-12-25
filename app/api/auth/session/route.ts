import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { hosted, transaction } from "../../../../lib/db";
import {
  MEMBER_COOKIE_NAME,
  createSessionToken,
  hashSessionToken,
  identity,
} from "../../../../lib/session";
import { clientIp } from "../../../../lib/rate-limit";
import { isSameOrigin } from "../../../../lib/security";

export const dynamic = "force-dynamic";

export async function GET(r: NextRequest) {
  const user = await identity(r);
  if (!user) {
    return NextResponse.json({ authenticated: false, profile: null });
  }
  const profile = await transaction(async (db) => {
    const res = await db.query(
      `select id, email, display_name, phone, city, housing, own_or_rent, other_pets, role, admin
       from adoption.accounts where id = $1`,
      [user.id],
    );
    return res.rows[0] || null;
  });
  return NextResponse.json({ authenticated: Boolean(profile), profile });
}

export async function POST(r: NextRequest) {
  if (!isSameOrigin(r)) {
    return NextResponse.json({ error: "Origin mismatch." }, { status: 403 });
  }
  try {
    let user = await identity(r);
    let meta: Record<string, any> = {};

    // Also inspect Supabase JWT metadata when creating a fresh session
    const bearer = r.headers.get("authorization")?.replace(/^Bearer /, "");
    if (bearer && hosted) {
      const supa = createClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      );
      const { data, error } = await supa.auth.getUser(bearer);
      if (!error && data.user) {
        user = { id: data.user.id, email: data.user.email || "" };
        meta = data.user.user_metadata || {};
      }
    }

    if (!user) {
      return NextResponse.json(
        { error: "Sign in to start a session." },
        { status: 401 },
      );
    }

    const rawToken = createSessionToken();
    const tokenHash = hashSessionToken(rawToken);
    const ip = clientIp(r);
    const ua = (r.headers.get("user-agent") || "").slice(0, 300);
    const metaName = String(
      meta.display_name ||
        [meta.first_name, meta.last_name].filter(Boolean).join(" ") ||
        meta.full_name ||
        "",
    ).trim();
    const metaPhone = String(meta.phone || "").trim();

    const profile = await transaction(async (db) => {
      // Ensure account row exists and backfill display_name/phone from Auth metadata if empty
      const accRes = await db.query(
        `insert into adoption.accounts(id, email, display_name, phone)
         values($1, $2, $3, $4)
         on conflict(id) do update set
           email = case when excluded.email <> '' then excluded.email else adoption.accounts.email end,
           display_name = case when adoption.accounts.display_name = '' and excluded.display_name <> '' then excluded.display_name else adoption.accounts.display_name end,
           phone = case when adoption.accounts.phone = '' and excluded.phone <> '' then excluded.phone else adoption.accounts.phone end
         returning id, email, display_name, phone, city, housing, own_or_rent, other_pets`,
        [user!.id, user!.email, metaName, metaPhone],
      );
      const acc = accRes.rows[0];

      await db.query(
        `insert into adoption.user_sessions(token_hash, account_id, email, display_name, phone, city, user_agent, ip_address)
         values($1, $2, $3, $4, $5, $6, $7, $8)`,
        [
          tokenHash,
          acc.id,
          acc.email || "",
          acc.display_name || "",
          acc.phone || "",
          acc.city || "",
          ua,
          ip,
        ],
      );
      return acc;
    });

    const res = NextResponse.json({ ok: true, profile });
    res.cookies.set(MEMBER_COOKIE_NAME, rawToken, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24 * 30, // 30 days
    });
    return res;
  } catch (e: any) {
    console.error("Session creation failed", e?.message || e);
    return NextResponse.json(
      { error: "Unable to create session." },
      { status: 500 },
    );
  }
}

export async function DELETE(r: NextRequest) {
  if (!isSameOrigin(r)) {
    return NextResponse.json({ error: "Origin mismatch." }, { status: 403 });
  }
  const rawToken = r.cookies.get(MEMBER_COOKIE_NAME)?.value;
  if (rawToken) {
    try {
      const tokenHash = hashSessionToken(rawToken);
      await transaction(async (db) => {
        await db.query(
          "update adoption.user_sessions set revoked_at = now() where token_hash = $1",
          [tokenHash],
        );
      });
    } catch {
      // Ignore cleanup errors on logout
    }
  }
  const res = NextResponse.json({ ok: true });
  res.cookies.set(MEMBER_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
  return res;
}
