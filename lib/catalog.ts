import { DB, one } from "./db";

export async function catalog(db: DB, user: string | null, demo: boolean) {
  const settingsRows = (
    await db.query("select key,value from site_settings")
  ).rows;
  const settings = Object.fromEntries(
    settingsRows.map((r: any) => [r.key, r.value]),
  );
  const account = user
    ? await one(
        db,
        "select id,email,admin,role,display_name,suspended from accounts where id=$1",
        [user],
      )
    : null;
  return {
    stories: (
      await db.query(
        "select id,names,quote,photo,demo from stories where published and status='published' and (consent_at is not null or demo) order by created desc, names desc",
      )
    ).rows,
    places: (
      await db.query(
        "select city,postal,lat,lon from places where country=$1",
        [process.env.NEXT_PUBLIC_COUNTRY || "United States"],
      )
    ).rows,
    pets: (
      await db.query(
        "select p.id,p.org,p.name,p.species,p.breed,p.city,p.postal,p.lat,p.lon,p.months,p.sex,p.size,p.compat,p.needs,p.health,p.story,p.photos,p.status,p.deadline,p.demo,p.featured,o.name as caregiver from pets p left join organizations o on o.id=p.org where p.status in ('available','hold','adopted') and (p.org is null or o.status='approved') order by p.featured desc, p.created",
      )
    ).rows,
    organizations: (
      await db.query(
        "select id,name,description,city,website from organizations where status='approved' order by name",
      )
    ).rows,
    favorites: (await db.query("select pet from favorites")).rows.map(
      (x) => x.pet,
    ),
    user: user || null,
    account,
    settings,
    unread: user
      ? Number(
          (
            await one(
              db,
              "select count(*) count from notifications where not seen",
            )
          ).count,
        )
      : 0,
    demo,
  };
}
