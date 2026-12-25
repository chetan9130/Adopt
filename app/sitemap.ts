import type { MetadataRoute } from "next";
import { customPages, pages } from "../lib/content";
import { publicCatalog, siteUrl } from "../lib/public-catalog";
export const dynamic = "force-dynamic";
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const data = await publicCatalog();
  return [
    "/",
    ...Object.keys(customPages),
    ...Object.keys(pages),
    ...(data?.pets || []).filter((p) => p.status === "available").map((p) => "/pets/" + p.id),
    ...(data?.organizations || []).map((o) => "/shelters/" + o.id),
    ...(data?.articles || []).map((a) => "/resources/" + a.slug),
  ].map((path) => ({ url: siteUrl + path }));
}
