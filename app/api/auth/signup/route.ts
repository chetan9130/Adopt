import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { checkRateLimitAsync, clientIp } from "../../../../lib/rate-limit";
import { hosted, transaction } from "../../../../lib/db";
import { isSameOrigin } from "../../../../lib/security";

export const dynamic = "force-dynamic";

export async function POST(r: NextRequest) {
  try {
    if (!isSameOrigin(r)) {
      return NextResponse.json({ error: "Origin mismatch." }, { status: 403 });
    }
    const ip = clientIp(r);
    if (!(await checkRateLimitAsync(`signup:${ip}`, 10, 60_000))) {
      return NextResponse.json(
        { error: "Too many sign-up attempts. Please wait a minute and try again." },
        { status: 429 },
      );
    }

    if (
      !process.env.NEXT_PUBLIC_SUPABASE_URL ||
      !process.env.SUPABASE_SERVICE_ROLE_KEY
    ) {
      return NextResponse.json(
        { error: "Account registration is not configured on this server." },
        { status: 503 },
      );
    }

    const body = await r.json();
    const email = String(body?.email || "").trim().toLowerCase();
    const password = String(body?.password || "");
    const firstName = String(body?.firstName || "").trim();
    const lastName = String(body?.lastName || "").trim();
    const phone = String(body?.phone || "").trim();
    const displayName = [firstName, lastName].filter(Boolean).join(" ");

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json(
        { error: "Please enter a valid email address." },
        { status: 400 },
      );
    }
    if (password.length < 8) {
      return NextResponse.json(
        { error: "Password must be at least 8 characters long." },
        { status: 400 },
      );
    }

    // Prevent unverified pre-hijacking of invited rescue staff or reserved admin emails
    if (hosted && process.env.REQUIRE_EMAIL_VERIFICATION !== "true") {
      const reserved = await transaction(async (db) => {
        const res = await db.query(
          `select 1 from adoption.organization_invites where lower(email) = $1 and status = 'pending'
           union all
           select 1 from adoption.accounts where lower(email) = $1 and (admin = true or role in ('admin','moderator'))
           limit 1`,
          [email],
        );
        return res.rows.length > 0;
      });
      if (reserved) {
        return NextResponse.json(
          {
            error:
              "This email requires verification or staff sign-in. Please contact an administrator.",
          },
          { status: 403 },
        );
      }
    }

    // Requires a working email sender in Supabase Auth. Without this setting, addresses are
    // accepted unverified, so anyone can register an address they do not own.
    if (process.env.REQUIRE_EMAIL_VERIFICATION === "true") {
      const { error } = await createClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL,
        process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      ).auth.signUp({
        email,
        password,
        options: {
          data: {
            first_name: firstName,
            last_name: lastName,
            display_name: displayName,
            phone,
          },
          emailRedirectTo:
            (process.env.SITE_URL || r.nextUrl.origin) + "/signin",
        },
      });
      return error
        ? NextResponse.json({ error: error.message }, { status: 400 })
        : NextResponse.json({ ok: true, confirm: true });
    }

    const supa = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL,
      process.env.SUPABASE_SERVICE_ROLE_KEY,
    );

    const { data, error } = await supa.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: {
        first_name: firstName,
        last_name: lastName,
        display_name: displayName,
        phone,
      },
    });

    if (error) {
      const msg = error.message || "Unable to create account.";
      if (/already been registered|already exists/i.test(msg)) {
        return NextResponse.json(
          { error: "An account with this email already exists. Please sign in instead." },
          { status: 409 },
        );
      }
      return NextResponse.json({ error: msg }, { status: 400 });
    }

    if (hosted && data.user?.id) {
      await transaction(async (db) => {
        await db.query(
          "insert into adoption.accounts(id,email,display_name,phone) values($1,$2,$3,$4) on conflict(id) do update set email=excluded.email, display_name=case when excluded.display_name<>'' then excluded.display_name else adoption.accounts.display_name end, phone=case when excluded.phone<>'' then excluded.phone else adoption.accounts.phone end",
          [data.user!.id, email, displayName, phone],
        );
      });
    }

    return NextResponse.json({ ok: true, id: data.user?.id });
  } catch (e: any) {
    console.error("Signup failed", e?.message || e);
    return NextResponse.json(
      { error: "Unable to create account right now. Please try again." },
      { status: 500 },
    );
  }
}
