import { NextRequest, NextResponse } from "next/server";
import { writeFile, mkdir } from "node:fs/promises";
import path from "node:path";
import { identity, localRequest } from "../../../lib/session";
import { demoDir } from "../../../lib/db";
import { ADMIN_ACCOUNT_ID } from "../../../lib/admin-auth";
import { createClient } from "@supabase/supabase-js";
export async function POST(r: NextRequest) {
  const user = await identity(r);
  if (!user)
    return NextResponse.json({ error: "Sign in first." }, { status: 401 });
  const f = await r.formData(),
    file = f.get("file"),
    privateFile = f.get("private") === "true";
  const ext: Record<string, string> = {
    "image/jpeg": "jpg",
    "image/png": "png",
    ...(privateFile
      ? { "application/pdf": "pdf" }
      : { "image/webp": "webp" }),
  };
  if (!(file instanceof File) || !ext[file.type] || file.size > 5242880)
    return NextResponse.json(
      { error: "Choose a supported file under 5 MB." },
      { status: 400 },
    );
  const key = crypto.randomUUID() + "." + ext[file.type];
  const bytes = Buffer.from(await file.arrayBuffer());
  if (localRequest(r)) {
    const dir = path.join(
      demoDir(),
      privateFile ? path.join("private", user.id) : "photos",
    );
    await mkdir(dir, { recursive: true });
    await writeFile(path.join(dir, key), bytes);
    return NextResponse.json({
      url: privateFile ? user.id + "/" + key : "/api/media/" + key,
    });
  }
  const authHeader = r.headers.get("authorization");
  // The admin cookie decides who this is, even when the browser also has a member session.
  const isAdminConsole = user.id === ADMIN_ACCOUNT_ID;
  const supa = isAdminConsole
    ? createClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.SUPABASE_SERVICE_ROLE_KEY!,
      )
    : createClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
        { global: { headers: { Authorization: authHeader! } } },
      );
  const bucket = supa.storage.from(
    privateFile ? "adoption-private" : "pet-photos",
  );
  const dest = user.id + "/" + key;
  const { error } = await bucket.upload(dest, bytes, {
    contentType: file.type,
  });
  return error
    ? NextResponse.json({ error: "Upload failed." }, { status: 400 })
    : NextResponse.json({
        url: privateFile ? dest : bucket.getPublicUrl(dest).data.publicUrl,
      });
}
