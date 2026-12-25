import { earthRadius } from "./region";
export const age = (months: number) =>
  months < 12
    ? months + " months"
    : Math.floor(months / 12) + (months < 24 ? " year" : " years");
export const urgent = (p: any) =>
  p.status === "available" && Date.parse(p.deadline) > Date.now();
export const daysLeft = (p: any): number | null => {
  if (!urgent(p)) return null;
  const diff = Date.parse(p.deadline) - Date.now();
  if (diff <= 0) return null;
  return Math.max(1, Math.ceil(diff / 86400000));
};
export type Filters = Record<string, string>;
export function matches(p: any, f: Filters, places: any[]) {
  if (p.status !== "available") return false;
  const words = f.q?.trim().toLowerCase();
  if (
    words &&
    !words
      .split(/\s+/)
      .every((w) =>
        [p.name, p.breed, p.species, p.city, p.story]
          .join(" ")
          .toLowerCase()
          .includes(w),
      )
  )
    return false;
  for (const key of ["vaccinated", "sterilized", "house_trained", "mixed"])
    if (f[key] === "yes" && !p[key]) return false;
  for (const key of ["species", "breed", "sex", "size"])
    if (f[key] && p[key]?.toLowerCase() !== f[key].toLowerCase()) return false;
  if (
    f.age &&
    (p.months < 12 ? "Young" : p.months < 84 ? "Adult" : "Senior") !== f.age
  )
    return false;
  if (
    (f.compat && !p.compat.includes(f.compat)) ||
    (f.needs === "yes" && !p.needs) ||
    (f.urgent === "yes" && !urgent(p))
  )
    return false;
  if (f.source && (p.org ? "Shelter" : "Private owner") !== f.source)
    return false;
  const loc = f.location?.trim().toLowerCase();
  if (!loc) return true;
  const exact = (q: any) =>
    q.city.toLowerCase().includes(loc) || q.postal.toLowerCase() === loc;
  if (exact(p)) return true;
  const origin = places.find(exact);
  if (
    !origin ||
    !Number(f.distance) ||
    [origin.lat, origin.lon, p.lat, p.lon].some((x) => x == null)
  )
    return false;
  const rad = Math.PI / 180;
  const a =
    Math.sin(((p.lat - origin.lat) * rad) / 2) ** 2 +
    Math.cos(origin.lat * rad) *
      Math.cos(p.lat * rad) *
      Math.sin(((p.lon - origin.lon) * rad) / 2) ** 2;
  return earthRadius * 2 * Math.asin(Math.sqrt(Math.min(1, a))) <= Number(f.distance);
}
