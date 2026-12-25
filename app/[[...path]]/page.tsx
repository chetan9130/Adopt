import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Site from "../../lib/site";
import { adminSections, customPages, pages, privatePages } from "../../lib/content";
import { publicCatalog, siteUrl } from "../../lib/public-catalog";

export const dynamic = "force-dynamic";
type Props = { params: Promise<{ path?: string[] }> };

const absolute = (url: string) =>
  url.startsWith("/") ? siteUrl + url : url;

async function resolve(params: Props["params"]) {
  const path = "/" + ((await params).path || []).join("/");
  const [, section, key, extra] = path.split("/");
  // The admin panel loads its own data, so it does not wait for the public catalog.
  const data = section === "admin" ? undefined : await publicCatalog();
  const name = data?.settings?.site_name || "Adopt Don’t Shop";
  const base = { path, data, name, exists: true, index: true, image: "/media/hero.webp", schema: undefined as any };
  if (path === "/")
    return { ...base, title: `${name} | Find your pet`, description: "Meet adoptable pets and connect with their caregivers." };
  if (pages[path] || customPages[path]) {
    const [title, description] = pages[path] || customPages[path];
    return { ...base, title: `${title} | ${name}`, description };
  }
  if (privatePages[path] || (section === "agreement" && key && !extra))
    return { ...base, index: false, title: `${privatePages[path] || "Agreement"} | ${name}`, description: "" };
  if (section === "admin" && adminSections[key] && !extra)
    return { ...base, index: false, title: `${adminSections[key]} | Admin | ${name}`, description: "" };
  if (key && !extra) {
    if (section === "pets") {
      const p = data?.pets.find((x) => x.id === key);
      if (p)
        return { ...base, title: `Meet ${p.name}, ${p.breed} in ${p.city} | ${name}`, description: String(p.story || "").slice(0, 160), image: p.photos[0] || base.image };
      return { ...base, exists: !data, index: false, title: name, description: "" };
    }
    if (section === "shelters") {
      const o = data?.organizations.find((x) => x.id === key);
      if (o) return { ...base, title: `${o.name} | ${name}`, description: String(o.description || "").slice(0, 160) };
      return { ...base, exists: !data, index: false, title: name, description: "" };
    }
    if (section === "resources") {
      const a = data?.articles.find((x) => x.slug === key);
      if (a)
        return {
          ...base,
          title: `${a.title} | ${name}`,
          description: a.excerpt,
          image: a.photo || base.image,
          schema: {
            "@context": "https://schema.org",
            "@type": "Article",
            headline: a.title,
            description: a.excerpt,
            datePublished: a.publish_at,
            dateModified: a.updated,
            ...(a.photo ? { image: absolute(a.photo) } : {}),
          },
        };
      return { ...base, exists: !data, index: false, title: name, description: "" };
    }
  }
  return { ...base, exists: false, index: false, title: `Page not found | ${name}`, description: "" };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const r = await resolve(params);
  return {
    metadataBase: new URL(siteUrl),
    title: r.title,
    description: r.description || undefined,
    alternates: { canonical: r.path },
    robots: r.index
      ? undefined
      : { index: false, follow: false, nocache: true },
    openGraph: { title: r.title, description: r.description, url: r.path, siteName: r.name, images: [r.image] },
    twitter: { card: "summary_large_image" },
  };
}

export default async function Page({ params }: Props) {
  const r = await resolve(params);
  if (!r.exists) notFound();
  return (
    <>
      {r.schema && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(r.schema).replace(/</g, "\\u003c") }}
        />
      )}
      <Site initial={r.data} />
    </>
  );
}
