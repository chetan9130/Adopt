import { createClient } from "@supabase/supabase-js";
import { NextRequest } from "next/server";
import { hosted } from "./db";
export const demoAccount = (n: number) =>
  "00000000-0000-4000-8000-00000000000" + n;
export const localRequest = (r: NextRequest) =>
  !hosted &&
  (Boolean(process.env.VERCEL) ||
    (["localhost", "127.0.0.1", "[::1]"].includes(r.nextUrl.hostname) &&
      (process.env.NODE_ENV !== "production" ||
        process.env.ALLOW_LOCAL_DEMO === "true")));
export async function identity(r: NextRequest) {
  if (localRequest(r)) {
    const n = r.cookies.get("demo-account")?.value;
    return /^[1-5]$/.test(n || "")
      ? { id: demoAccount(Number(n)), email: "" }
      : null;
  }
  const token = r.headers.get("authorization")?.replace(/^Bearer /, "");
  if (!token || !hosted) return null;
  const auth = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
  );
  const { data, error } = await auth.auth.getUser(token);
  return error || !data.user
    ? null
    : { id: data.user.id, email: data.user.email || "" };
}
