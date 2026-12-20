import { NextRequest } from "next/server";
import { hosted, transaction } from "./db";

const buckets = new Map<string, number[]>();

export function clientIp(r: NextRequest): string {
  return (
    r.headers.get("x-real-ip")?.trim() ||
    r.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    "local"
  );
}

export function checkRateLimit(
  key: string,
  limit: number,
  windowMs: number,
): boolean {
  const now = Date.now();
  const cutoff = now - windowMs;
  const recent = (buckets.get(key) || []).filter((t) => t > cutoff);
  if (recent.length >= limit) {
    buckets.set(key, recent);
    return false;
  }
  recent.push(now);
  buckets.set(key, recent);
  return true;
}

export async function checkRateLimitAsync(
  key: string,
  limit: number,
  windowMs: number,
): Promise<boolean> {
  if (!hosted) return checkRateLimit(key, limit, windowMs);
  try {
    return await transaction(async (db) => {
      const cutoff = new Date(Date.now() - windowMs).toISOString();
      const { rows } = await db.query(
        "select count(*)::int as c from adoption.rate_limits where bucket=$1 and created > $2::timestamptz",
        [key, cutoff],
      );
      if ((rows[0]?.c || 0) >= limit) return false;
      await db.query("insert into adoption.rate_limits(bucket) values($1)", [
        key,
      ]);
      return true;
    });
  } catch {
    return checkRateLimit(key, limit, windowMs);
  }
}

export function clearRateLimits() {
  buckets.clear();
}
