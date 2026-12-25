import crypto from "node:crypto";

export const ADMIN_ACCOUNT_ID = "a0000000-0000-4000-8000-000000000001";
export const ADMIN_COOKIE_NAME = "adopt-admin-session";

export function adminAuthConfigured(): boolean {
  const isDev = process.env.NODE_ENV !== "production";
  if (isDev) return true;
  const secret = process.env.ADMIN_SESSION_SECRET || "";
  return Boolean(
    process.env.ADMIN_EMAIL &&
      process.env.ADMIN_PASSWORD &&
      secret.length >= 32,
  );
}

export function adminConfig() {
  const isDev = process.env.NODE_ENV !== "production";
  return {
    email: (
      process.env.ADMIN_EMAIL || (isDev ? "admin@adoptdontshop.com" : "")
    )
      .trim()
      .toLowerCase(),
    password:
      process.env.ADMIN_PASSWORD || (isDev ? "Admin@Adopt2026!" : ""),
    secret:
      process.env.ADMIN_SESSION_SECRET ||
      (isDev ? "adopt-admin-console-dev-signing-key-32ch" : ""),
  };
}

function safeEqual(a: string, b: string): boolean {
  const ha = crypto.createHash("sha256").update(a).digest();
  const hb = crypto.createHash("sha256").update(b).digest();
  return crypto.timingSafeEqual(ha, hb);
}

export function verifyAdminCredentials(email: string, password: string): boolean {
  if (!adminAuthConfigured()) return false;
  const cfg = adminConfig();
  if (!cfg.email || !cfg.password) return false;
  return (
    safeEqual(email.trim().toLowerCase(), cfg.email) &&
    safeEqual(password, cfg.password)
  );
}

export function signAdminToken(email: string): string {
  const cfg = adminConfig();
  const exp = Date.now() + 1000 * 60 * 60 * 12; // 12 hours
  const payload = Buffer.from(
    JSON.stringify({ id: ADMIN_ACCOUNT_ID, email, exp }),
  ).toString("base64url");
  const sig = crypto
    .createHmac("sha256", cfg.secret)
    .update(payload)
    .digest("base64url");
  return `${payload}.${sig}`;
}

export function verifyAdminToken(
  token: string | undefined,
): { id: string; email: string } | null {
  // Without a configured secret the signature would be checked against an empty key.
  if (!token || !adminAuthConfigured()) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  const cfg = adminConfig();
  const expected = crypto
    .createHmac("sha256", cfg.secret)
    .update(payload)
    .digest("base64url");
  if (!safeEqual(sig, expected)) return null;
  try {
    const parsed = JSON.parse(
      Buffer.from(payload, "base64url").toString("utf8"),
    );
    if (!parsed?.id || !parsed?.email || typeof parsed.exp !== "number")
      return null;
    if (Date.now() > parsed.exp) return null;
    return { id: String(parsed.id), email: String(parsed.email) };
  } catch {
    return null;
  }
}
