import { cache } from "react";
import { catalog } from "./catalog";
import { hosted, scoped, transaction } from "./db";

export const siteUrl = (process.env.SITE_URL || "http://localhost:3000").replace(/\/$/, "");

/** Signed-out catalog, read once per request and shared by metadata and the page. */
export const publicCatalog = cache(() =>
  transaction(async (db) => {
    await scoped(db, "");
    return catalog(db, null, !hosted);
  }).catch((e) => {
    // The client retries through the API and offers recovery on failure.
    console.error("Catalog unavailable", e.code || e.name, e.message);
    return undefined;
  }),
);
