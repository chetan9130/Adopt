import { NextRequest } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { localRequest, identity } from "../../../lib/session";
import { transaction, scoped, one } from "../../../lib/db";
export async function GET(r: NextRequest) {
  const user = await identity(r),
    key = r.nextUrl.searchParams.get("key") || "";
  if (!user || !/^[-a-f0-9]{36}\/[-a-f0-9]{36}\.(pdf|jpg|png)$/.test(key))
    return new Response(null, { status: 403 });
  const allowed = await transaction(async (db) => {
    await scoped(db, user.id);
    return (
      key.startsWith(user.id + "/") ||
      (await one(
        db,
        "select id from applications where agreement=$1 union all select id from organizations where verification=$1 and (member(id) or is_admin())",
        [key],
      ))
    );
  });
  if (!allowed) return new Response(null, { status: 403 });
  if (localRequest(r)) {
    try {
      return new Response(
        new Uint8Array(
          await readFile(
            path.resolve(
              process.env.DEMO_DIR || ".adopt-demo",
              "private",
              key,
            ),
          ),
        ),
        {
          headers: {
            "Content-Disposition": "attachment",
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
  const { data } = await client.storage.from("adoption-private").download(key);
  return new Response(data, {
    status: data ? 200 : 404,
    headers: { "Content-Disposition": "attachment" },
  });
}
