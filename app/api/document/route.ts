import { NextRequest } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { localRequest, identity } from "../../../lib/session";
import { transaction, scoped, one, demoDir } from "../../../lib/db";

export const dynamic = "force-dynamic";

export async function GET(r: NextRequest) {
  const user = await identity(r),
    key = r.nextUrl.searchParams.get("key") || "";
  if (!user || !/^[-a-f0-9]{36}\/[-a-f0-9]{36}\.(pdf|jpg|png)$/.test(key))
    return new Response(null, { status: 403 });

  const allowed = await transaction(async (db) => {
    await scoped(db, user.id);
    const active = (await one(db, "select is_active() ok"))?.ok;
    if (!active) return false;
    return (
      key.startsWith(user.id + "/") ||
      Boolean(
        await one(
          db,
          `select id from applications where agreement=$1 and (person=actor() or manages(pet) or is_moderator())
           union all
           select id from organizations where verification=$1 and (member(id) or is_moderator())`,
          [key],
        ),
      )
    );
  });

  if (!allowed) return new Response(null, { status: 403 });

  const securityHeaders = {
    "Content-Disposition": "attachment",
    "Cache-Control": "private, no-store",
    "X-Content-Type-Options": "nosniff",
  };

  if (localRequest(r)) {
    try {
      return new Response(
        new Uint8Array(await readFile(path.join(demoDir(), "private", key))),
        {
          headers: {
            ...securityHeaders,
            "Content-Type": "application/octet-stream",
          },
        },
      );
    } catch {
      return new Response(null, { status: 404 });
    }
  }

  const client = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
  );
  const { data: signed, error } = await client.storage
    .from("adoption-private")
    .createSignedUrl(key, 60);
  if (error || !signed?.signedUrl) {
    return new Response(null, { status: 404 });
  }
  const upstream = await fetch(signed.signedUrl, { cache: "no-store" });
  if (!upstream.ok) return new Response(null, { status: 404 });
  return new Response(upstream.body, {
    status: 200,
    headers: {
      ...securityHeaders,
      "Content-Type":
        upstream.headers.get("content-type") || "application/octet-stream",
    },
  });
}
