import { NextRequest, NextResponse } from "next/server";
import { writeFile, mkdir } from "node:fs/promises";
import path from "node:path";
import { identity, localRequest } from "../../../lib/session";
import { demoDir } from "../../../lib/db";
import { checkRateLimitAsync } from "../../../lib/rate-limit";
import { isSameOrigin, verifyMagicBytes } from "../../../lib/security";
import { createClient } from "@supabase/supabase-js";

export async function POST(r: NextRequest) {
  if (!isSameOrigin(r))
    return NextResponse.json({ error: "Origin mismatch." }, { status: 403 });

  const user = await identity(r);
  if (!user)
    return NextResponse.json({ error: "Sign in first." }, { status: 401 });

  const ok = await checkRateLimitAsync(`upload:${user.id}`, 20, 60_000);
  if (!ok)
    return NextResponse.json(
      { error: "Too many uploads. Please wait a moment and try again." },
      { status: 429 },
    );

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

  const bytes = Buffer.from(await file.arrayBuffer());
  if (!verifyMagicBytes(bytes, file.type))
    return NextResponse.json(
      { error: "File contents do not match the declared file type." },
      { status: 400 },
    );

  const key = crypto.randomUUID() + "." + ext[file.type];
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

  // User identity is already verified by identity(r); scope upload strictly under user.id/.
  const supa = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
  );
  const bucket = supa.storage.from(
    privateFile ? "adoption-private" : "pet-photos",
  );
  const dest = user.id + "/" + key;
  const { error } = await bucket.upload(dest, bytes, {
    contentType: file.type,
    cacheControl: "31536000",
  });
  return error
    ? NextResponse.json({ error: "Upload failed." }, { status: 400 })
    : NextResponse.json({
        url: privateFile ? dest : bucket.getPublicUrl(dest).data.publicUrl,
      });
}
