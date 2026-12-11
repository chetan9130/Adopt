import { readFile } from "node:fs/promises";
import path from "node:path";
import { NextRequest } from "next/server";
import { localRequest } from "../../../../lib/session";
export async function GET(
  r: NextRequest,
  { params }: { params: Promise<{ key: string }> },
) {
  const { key } = await params;
  if (!localRequest(r) || !/^[-a-f0-9]+\.(jpg|png|webp)$/.test(key))
    return new Response(null, { status: 404 });
  try {
    return new Response(
      new Uint8Array(
        await readFile(
          path.resolve(process.env.DEMO_DIR || ".adopt-demo", "photos", key),
        ),
      ),
      {
        headers: {
          "Content-Type":
            "image/" + (key.endsWith(".jpg") ? "jpeg" : key.split(".").pop()),
          "X-Content-Type-Options": "nosniff",
        },
      },
    );
  } catch {
    return new Response(null, { status: 404 });
  }
}
