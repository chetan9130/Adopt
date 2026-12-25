import { urgent } from "./filter";

export type Wish = {
  species?: string;
  breed?: string;
  city?: string;
  sizes?: string[];
  age?: string;
  energy?: string;
  compat: string[];
  needs?: boolean;
};

const has = (text: string, words: string) =>
  new RegExp(`\\b(?:${words})\\b`, "i").test(text);

/** Reads a plain-language description into search preferences. Rule-based, with no AI service. */
export function readWish(text: string, pets: any[]): Wish {
  const wish: Wish = { compat: [] };
  // "comfortable around cats" describes the home, so look for the wanted animal without it.
  const wanted = text.replace(
    /\b(?:good|great|ok|okay|comfortable|friendly|safe|gets? along|live)\s+(?:with|around|to|towards)\s+[^.;]*/gi,
    " ",
  ).replace(/\b(?:i|we)\s+(?:already\s+)?(?:have|own)\s+[^.;]*?(?=\band\s+(?:want|would|need|am|are)\b|[.;]|$)/gi, " ");
  if (has(wanted, "dogs?|pupp(?:y|ies)|indie")) wish.species = "Dog";
  else if (has(wanted, "cats?|kittens?")) wish.species = "Cat";
  else if (has(wanted, "rabbits?|birds?|hamsters?|guinea pigs?|parrots?|tortoises?"))
    wish.species = "Other";
  const lower = text.toLowerCase();
  wish.breed = [...new Set<string>(pets.map((p) => p.breed))].find((b) =>
    lower.includes(b.toLowerCase()),
  );
  wish.city = [...new Set<string>(pets.map((p) => p.city))].find((c) =>
    has(text, c.split(",")[0].trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&")),
  );
  if (has(text, "small dog|small cat|little|tiny")) wish.sizes = ["Small"];
  else if (has(text, "apartment|flat|studio|condo")) wish.sizes = ["Small", "Medium"];
  else if (has(text, "large dog|big dog|large breed")) wish.sizes = ["Large"];
  if (has(text, "pupp(?:y|ies)|kittens?|young")) wish.age = "Young";
  else if (has(text, "seniors?|older")) wish.age = "Senior";
  if (has(text, "low[- ]maintenance|low[- ]energy|calm|quiet|lazy|relaxed|gentle"))
    wish.energy = "Low";
  else if (has(text, "active|energetic|running|hiking|high[- ]energy|playful"))
    wish.energy = "High";
  if (has(text, "child|children|kids?|bab(?:y|ies)|toddlers?|family"))
    wish.compat.push("Children");
  const home = text.length > wanted.length ? text.replace(wanted, "") : "";
  const around = /(?:with|around|have|own)[^.;]*/gi;
  const context = (home.match(around) || []).join(" ");
  if (has(context, "dogs?")) wish.compat.push("Dogs");
  if (has(context, "cats?")) wish.compat.push("Cats");
  if (has(text, "special needs|disabled|medical needs")) wish.needs = true;
  return wish;
}

/** Scores real listings. `unknown` lists what the caregiver has not recorded. */
export function rank(wish: Wish, pets: any[]) {
  const age = (p: any) =>
    p.months < 12 ? "Young" : p.months < 84 ? "Adult" : "Senior";
  return pets
    .filter((p) => p.status === "available")
    .filter((p) => !wish.species || p.species === wish.species)
    .map((p) => {
      let score = 0;
      const reasons: string[] = [],
        unknown: string[] = [],
        differs: string[] = [];
      const check = (ok: boolean, weight: number, yes: string, no: string) => {
        if (ok) {
          score += weight;
          reasons.push(yes);
        } else differs.push(no);
      };
      if (wish.breed) check(p.breed === wish.breed, 3, p.breed, `is a ${p.breed}`);
      if (wish.city) check(p.city === wish.city, 4, `lives in ${p.city}`, `is in ${p.city}`);
      if (wish.sizes)
        check(wish.sizes.includes(p.size), 2, `${String(p.size).toLowerCase()} size`, `is ${String(p.size).toLowerCase()} sized`);
      if (wish.age) check(age(p) === wish.age, 2, `${age(p).toLowerCase()} age group`, `is in the ${age(p).toLowerCase()} age group`);
      if (wish.energy) {
        if (p.energy) check(p.energy === wish.energy, 2, `${p.energy.toLowerCase()} energy`, `has ${p.energy.toLowerCase()} energy`);
        else unknown.push("energy level");
      }
      for (const c of wish.compat) {
        if (p.compat?.includes(c)) {
          score += 3;
          reasons.push("listed as good with " + c.toLowerCase());
        } else unknown.push("how they are with " + c.toLowerCase());
      }
      if (wish.needs) check(!!p.needs, 2, "has special care needs", "has no special care needs listed");
      if (urgent(p)) score += 0.5;
      return { pet: p, score, reasons, unknown, differs };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, 6);
}

export function describe(w: Wish) {
  return [
    w.species && (w.species === "Other" ? "Other pets" : w.species + "s"),
    w.breed,
    w.city,
    w.sizes?.join(" or "),
    w.age,
    w.energy && w.energy + " energy",
    ...w.compat.map((c) => "Good with " + c.toLowerCase()),
    w.needs && "Special needs",
  ].filter(Boolean) as string[];
}
