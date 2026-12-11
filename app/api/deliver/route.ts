import { NextRequest, NextResponse } from "next/server";
import { Resend } from "resend";
import { transaction } from "../../../lib/db";
export async function POST(r: NextRequest) {
  if (
    !process.env.CRON_SECRET ||
    r.headers.get("authorization") !== "Bearer " + process.env.CRON_SECRET
  )
    return new Response(null, { status: 403 });
  const resend = new Resend(process.env.RESEND_API_KEY);
  const sent = await transaction(async (db) => {
    const { rows } = await db.query(
      "select * from adoption.outbox where sent is null order by id limit 20 for update skip locked",
    );
    let count = 0;
    for (const row of rows) {
      const { error } = await resend.emails.send(
        {
          from: process.env.EMAIL_FROM!,
          to: row.recipient,
          subject: row.event,
          text:
            row.event +
            "\nOpen your account: " +
            process.env.SITE_URL +
            row.link +
            "\nManage alerts: " +
            process.env.SITE_URL +
            "/dashboard?tab=Saved%20searches",
        },
        { idempotencyKey: row.id },
      );
      if (!error) {
        await db.query("update adoption.outbox set sent=now() where id=$1", [
          row.id,
        ]);
        count++;
      }
    }
    return count;
  });
  return NextResponse.json({ sent });
}
