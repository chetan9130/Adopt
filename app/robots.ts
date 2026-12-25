import type { MetadataRoute } from "next";
import { siteUrl } from "../lib/public-catalog";
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/api/", "/admin", "/dashboard", "/agreement/"] },
    sitemap: siteUrl + "/sitemap.xml",
  };
}
