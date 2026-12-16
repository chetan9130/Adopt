import crypto from "node:crypto";

export const ADMIN_ACCOUNT_ID = "a0000000-0000-4000-8000-000000000001";
export const ADMIN_COOKIE_NAME = "adopt-admin-session";

export function adminAuthConfigured(): boolean {
  const isLocalDev =
    process.env.NODE_ENV !== "production" ||
    process.env.ALLOW_LOCAL_DEMO === "true";
  if (isLocalDev) return true;
  return Boolean(
    process.env.ADMIN_EMAIL &&
      process.env.ADMIN_PASSWORD &&
      (process.env.ADMIN_SESSION_SECRET || process.env.CRON_SECRET),
  );
}

export function adminConfig() {
  const isLocalDev =
    process.env.NODE_ENV !== "production" ||
    process.env.ALLOW_LOCAL_DEMO === "true";
  return {
    email: (
      process.env.ADMIN_EMAIL ||
      (isLocalDev ? "admin@adoptdontshop.com" : "")
    )
      .trim()
      .toLowerCase(),
    password:
      process.env.ADMIN_PASSWORD || (isLocalDev ? "Admin@Adopt2026!" : ""),
    secret:
      process.env.ADMIN_SESSION_SECRET ||
      process.env.CRON_SECRET ||
      (isLocalDev ? "adopt-admin-console-signing-key" : ""),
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
  if (!token) return null;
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
