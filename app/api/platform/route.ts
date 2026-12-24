import { catalog } from "../../../lib/catalog";
import { NextRequest, NextResponse } from "next/server";
import {
  transaction,
  scoped,
  hosted,
  DatabaseConfigError,
} from "../../../lib/db";
import { identity, localRequest } from "../../../lib/session";
import {
  act,
  adminView,
  dashboard,
  requireValue,
  Problem,
} from "../../../lib/platform";
import { checkRateLimitAsync, clientIp } from "../../../lib/rate-limit";

export const dynamic = "force-dynamic";

const RATE_LIMITS: Record<string, [number, number]> = {
  newsletter: [20, 60_000],
  report: [10, 60_000],
  apply: [25, 60_000],
  submitStory: [10, 60_000],
  donate: [20, 60_000],
};

async function handle(r: NextRequest, post: boolean) {
  try {
    const b = post ? await r.json() : {},
      view = r.nextUrl.searchParams.get("view");
    if (post && r.headers.get("origin"))
      requireValue(
        new URL(r.headers.get("origin")!).host === r.headers.get("host"),
        "Origin mismatch.",
        403,
      );
    if (b.action === "demo") {
      requireValue(
        localRequest(r) && [0, 1, 2, 3, 4, 5].includes(b.role),
        "Local demo only.",
        403,
      );
      const res = NextResponse.json({ ok: true });
      res.cookies.set("demo-account", String(b.role), {
        httpOnly: true,
        sameSite: "strict",
        path: "/",
      });
      return res;
    }

    const user = await identity(r);

    if (post && b.action && RATE_LIMITS[b.action]) {
      const [limit, windowMs] = RATE_LIMITS[b.action];
      const clientKey = user?.id || clientIp(r);
      const ok = await checkRateLimitAsync(
        `${b.action}:${clientKey}`,
        limit,
        windowMs,
      );
      requireValue(
        ok,
        "Too many requests. Please wait a moment and try again.",
        429,
      );
    }

    const data = await transaction(async (db) => {
      if (hosted && user)
        await db.query(
          "insert into adoption.accounts(id,email) values($1,$2) on conflict(id) do update set email=excluded.email",
          [user.id, user.email],
        );
      await scoped(db, user?.id || "");
      if (post) {
        await act(db, user?.id || "", b);
        return { ok: true };
      }
      if (view === "dashboard") {
        requireValue(user, "Sign in to open your dashboard.", 401);
        return dashboard(db, user.id);
      }
      if (view === "admin") {
        requireValue(user, "Sign in to open the admin dashboard.", 401);
        return adminView(db, user.id);
      }
      return catalog(db, user?.id || null, localRequest(r));
    });
    return NextResponse.json(data, {
      headers: { "Cache-Control": "private, no-store" },
    });
  } catch (e: any) {
    if (!(e instanceof Problem))
      console.error("Platform request failed", e.code || e.name, e.message);
    return NextResponse.json(
      {
        error:
          e instanceof Problem || e instanceof DatabaseConfigError
            ? e.message
            : e.code === "23505"
              ? "This record already exists."
              : e.code === "42501"
                ? "You do not have permission for this action."
                : "Unable to complete the request. Please try again.",
      },
      { status: e.status || 400 },
    );
  }
}

export const GET = (r: NextRequest) => handle(r, false);
export const POST = (r: NextRequest) => handle(r, true);
