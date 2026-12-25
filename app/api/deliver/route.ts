import { NextRequest, NextResponse } from "next/server";
import { Resend } from "resend";
import { hosted, transaction } from "../../../lib/db";
import { identity, localRequest } from "../../../lib/session";
import { queueReminders } from "../../../lib/community";
import { isSameOrigin, safeEqual } from "../../../lib/security";

export const dynamic = "force-dynamic";

async function processDelivery(r: NextRequest) {
  const cronSecret = process.env.CRON_SECRET || "";
  const authHeader = r.headers.get("authorization") || "";
  const hasCronAuth =
    Boolean(cronSecret) && safeEqual(authHeader, "Bearer " + cronSecret);

  // A signed-in administrator can run the queue from the admin panel. POST only, so a link
  // cannot trigger it.
  let isAdmin = false;
  if (!hasCronAuth && r.method === "POST") {
    if (!isSameOrigin(r)) return new Response(null, { status: 403 });
    const user = await identity(r);
    if (user) {
      isAdmin = await transaction(async (db) => {
        const res = await db.query(
          "select (admin or role='admin') and not suspended as ok from adoption.accounts where id=$1",
          [user.id],
        );
        return Boolean(res.rows[0]?.ok);
      });
    }
  }

  const isLocalAdmin = isAdmin && localRequest(r);
  if (!hasCronAuth && !isAdmin) {
    return new Response(null, { status: 403 });
  }

  // Without this, a live site with no email service would mark every message as sent.
  if (
    hosted &&
    process.env.EMAIL_TEST_MODE !== "true" &&
    !(process.env.RESEND_API_KEY && process.env.EMAIL_FROM)
  )
    return NextResponse.json(
      {
        error:
          "Email is not set up. Add RESEND_API_KEY and EMAIL_FROM. Queued messages are kept.",
      },
      { status: 503 },
    );

  let body: any = {};
  if (r.method === "POST") {
    try {
      body = await r.json();
    } catch {
      // Optional JSON body
    }
  }

  const testMode =
    process.env.EMAIL_TEST_MODE === "true" ||
    !process.env.RESEND_API_KEY ||
    isLocalAdmin;
  const simulateFail = Boolean(testMode && body?.simulateFail);
  const resend = !testMode ? new Resend(process.env.RESEND_API_KEY) : null;
  const siteUrl = process.env.SITE_URL || "http://127.0.0.1:3000";

  await transaction(queueReminders);

  const result = await transaction(async (db) => {
    const { rows } = await db.query(
      `select o.*, n.person, n.delivery_key
       from adoption.outbox o
       join adoption.notifications n on n.id = o.id
       where o.status = 'queued'
         and o.sent is null
         and ($1::boolean or o.next_attempt <= now())
       order by o.created asc, o.id asc
       limit 20
       for update of o skip locked`,
      [simulateFail],
    );

    let sent = 0;
    let failed = 0;
    let skipped = 0;

    for (const row of rows) {
      // Recheck user alert preferences and suspension before sending
      const isMatchAlert = String(row.delivery_key || "").startsWith("match:");
      const acct = (
        await db.query(
          "select email_alerts, search_alerts, suspended from adoption.accounts where id=$1",
          [row.person],
        )
      ).rows[0];
      const prefEnabled = isMatchAlert
        ? Boolean(acct?.search_alerts)
        : Boolean(acct?.email_alerts);
      if (!acct || acct.suspended || !prefEnabled) {
        await db.query(
          "update adoption.outbox set status='skipped', last_error='Skipped: alerts disabled or account suspended', updated=now() where id=$1",
          [row.id],
        );
        skipped++;
        continue;
      }

      // Recheck pet availability before sending saved-search match alerts
      if (isMatchAlert) {
        const petId = String(row.delivery_key).split(":")[1];
        const pet = (
          await db.query("select status from adoption.pets where id=$1", [
            petId,
          ])
        ).rows[0];
        if (!pet || pet.status !== "available") {
          await db.query(
            "update adoption.outbox set status='skipped', last_error='Skipped: pet no longer available', updated=now() where id=$1",
            [row.id],
          );
          skipped++;
          continue;
        }
      }

      try {
        if (simulateFail) {
          throw new Error("Simulated delivery failure (test mode)");
        }
        if (resend) {
          const { error } = await resend.emails.send(
            {
              from: process.env.EMAIL_FROM!,
              to: row.recipient,
              subject: row.event,
              text:
                row.event +
                "\nOpen your account: " +
                siteUrl +
                row.link +
                "\nManage alerts: " +
                siteUrl +
                "/dashboard?tab=Saved%20searches",
            },
            { idempotencyKey: row.id },
          );
          if (error) throw new Error(error.message || "Resend error");
        }
        await db.query(
          "update adoption.outbox set status='sent', sent=now(), attempts=attempts+1, last_error='', updated=now() where id=$1",
          [row.id],
        );
        sent++;
      } catch (err: any) {
        const nextAttempts = Number(row.attempts || 0) + 1;
        const exhausted = nextAttempts >= 5;
        const backoffMins = Math.pow(2, Number(row.attempts || 0));
        await db.query(
          `update adoption.outbox
           set status = $2,
               attempts = $3,
               last_error = $4,
               next_attempt = now() + ($5 * interval '1 minute'),
               updated = now()
           where id = $1`,
          [
            row.id,
            exhausted ? "failed" : "queued",
            nextAttempts,
            String(err?.message || "Delivery failed").slice(0, 500),
            backoffMins,
          ],
        );
        failed++;
      }
    }
    return { sent, failed, skipped, testMode };
  });

  return NextResponse.json(result);
}

// Vercel Cron invokes GET with Authorization: Bearer <CRON_SECRET>;
// manual / external schedulers may invoke POST with the same header.
export const GET = (r: NextRequest) => processDelivery(r);
export const POST = (r: NextRequest) => processDelivery(r);
