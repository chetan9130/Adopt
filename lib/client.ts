"use client";
import { createClient } from "@supabase/supabase-js";
export const auth = process.env.NEXT_PUBLIC_SUPABASE_URL
  ? createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    )
  : null;
/** Value for a datetime-local field, in the visitor’s own time zone. */
export const localInput = (d?: string | null) => {
  if (!d) return "";
  const t = new Date(d);
  return new Date(t.getTime() - t.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 16);
};
/** Administrators and moderators use the admin sign-in. Everyone else is a member. */
export const isStaff = (account: any) =>
  Boolean(
    account &&
      !account.suspended &&
      (account.admin || ["admin", "moderator"].includes(account.role)),
  );
/** Ends whichever session this browser holds. */
export async function endSession(demo = false) {
  await Promise.allSettled([
    fetch("/api/admin/auth", { method: "DELETE" }),
    fetch("/api/auth/session", { method: "DELETE" }),
  ]);
  if (demo) await api({ action: "demo", role: 0 });
  else await auth?.auth.signOut({ scope: "local" });
}
/** True when this page was opened from a password reset email. */
export const recovering =
  typeof window !== "undefined" && location.hash.includes("type=recovery");
export async function headers() {
  const token = (await auth?.auth.getSession())?.data.session?.access_token;
  return token
    ? { Authorization: "Bearer " + token }
    : ({} as Record<string, string>);
}
export async function api(body?: any, view = "") {
  const r = await fetch("/api/platform" + (view ? "?view=" + view : ""), {
    cache: "no-store",
    headers: { ...(await headers()), "Content-Type": "application/json" },
    ...(body ? { method: "POST", body: JSON.stringify(body) } : {}),
  });
  const data = await r.json();
  if (!r.ok) throw Error(data.error);
  return data;
}
export async function upload(file: File, privateFile = false) {
  const f = new FormData();
  f.set("file", file);
  f.set("private", String(privateFile));
  const r = await fetch("/api/upload", {
    method: "POST",
    headers: await headers(),
    body: f,
  });
  const data = await r.json();
  if (!r.ok) throw Error(data.error);
  return data.url;
}
export async function download(key: string) {
  const r = await fetch("/api/document?key=" + encodeURIComponent(key), {
    headers: await headers(),
  });
  if (!r.ok) throw Error("Document unavailable.");
  const url = URL.createObjectURL(await r.blob());
  const a = document.createElement("a");
  a.href = url;
  a.download = key.split("/")[1];
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}
export const postal = process.env.NEXT_PUBLIC_POSTAL_LABEL || "ZIP code";
export const shop = process.env.NEXT_PUBLIC_SHOP_URL;
export const formData = (f: HTMLFormElement) =>
  Object.fromEntries(new FormData(f)) as Record<string, string>;
