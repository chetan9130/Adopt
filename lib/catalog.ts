import { DB } from "./db";

export async function catalog(db: DB, user: string | null, demo: boolean) {
  const rows = async (sql: string, args: any[] = []) =>
    (await db.query(sql, args)).rows;
  // Issued together so they share one round trip to the database.
  const [settingsRows, [account = null], stories, places, pets, organizations, opportunities, articles, favorites, [unread]] = await Promise.all([
    rows("select key,value from site_settings"),
    user
      ? rows(
          "select id,email,admin,role,display_name,suspended,phone,housing,own_or_rent,other_pets from accounts where id=$1",
          [user],
        )
      : [],
    rows(
      "select id,names,quote,photo,demo from stories where published and status='published' and (consent_at is not null or demo) order by created desc, names desc",
    ),
    rows(
      "select city,postal,lat,lon from places where country=$1",
      [process.env.NEXT_PUBLIC_COUNTRY || "United States"],
    ),
    rows(
      "select p.id,p.org,p.name,p.species,p.breed,p.city,p.postal,p.lat,p.lon,p.months,p.sex,p.size,p.compat,p.needs,p.health,p.story,p.photos,p.status,p.deadline,p.demo,p.featured,p.vaccinated,p.sterilized,p.house_trained,p.mixed,p.weight_kg::float,p.energy,p.rehome_reason,p.requirements,p.fee_cents,p.created,o.name as caregiver from pets p left join organizations o on o.id=p.org where p.status in ('available','hold','adopted') and (p.org is null or o.status='approved') order by p.featured desc, p.created",
    ),
    rows(
      "select id,name,description,city,website from organizations where status='approved' order by name",
    ),
    rows(
      "select v.id,v.org,v.title,v.description,v.city,v.skills,o.name org_name from volunteer_opportunities v join organizations o on o.id=v.org where v.open and o.status='approved' order by v.created desc limit 100",
    ),
    rows(
      "select slug,title,excerpt,body,category,photo,demo,publish_at,updated from articles where published and publish_at<=now() order by publish_at desc limit 100",
    ),
    rows("select pet from favorites"),
    user ? rows("select count(*) count from notifications where not seen") : [],
  ]);
  const settings = Object.fromEntries(
    settingsRows.map((r: any) => [r.key, r.value]),
  );
  return {
    stories,
    places,
    pets,
    organizations,
    opportunities,
    articles,
    favorites: favorites.map((x) => x.pet),
    user: user || null,
    account,
    settings,
    unread: Number(unread?.count || 0),
    demo,
  };
}
