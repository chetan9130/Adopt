import { catalog } from "../../../lib/catalog";
import { NextRequest, NextResponse } from "next/server";
import { transaction, scoped, one, hosted } from "../../../lib/db";
import { identity, localRequest } from "../../../lib/session";
import { act, dashboard, requireValue, Problem } from "../../../lib/platform";
export const dynamic = "force-dynamic";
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
        localRequest(r) && [0, 1, 2, 3, 4].includes(b.role),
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
          e instanceof Problem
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
