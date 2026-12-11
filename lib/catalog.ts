import { DB, one } from "./db";
export async function catalog(db: DB, user: string | null, demo: boolean) {
  return {
    stories: (
      await db.query(
        "select id,names,quote,photo,demo from stories order by names desc",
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
        "select p.id,p.org,p.name,p.species,p.breed,p.city,p.postal,p.lat,p.lon,p.months,p.sex,p.size,p.compat,p.needs,p.health,p.story,p.photos,p.status,p.deadline,p.demo,o.name as caregiver from pets p left join organizations o on o.id=p.org where p.status in ('available','hold','adopted') order by p.created",
      )
    ).rows,
    organizations: (
      await db.query(
        "select id,name,description from organizations where status='approved'",
      )
    ).rows,
    favorites: (await db.query("select pet from favorites")).rows.map(
      (x) => x.pet,
    ),
    user: user || null,
    unread: user
      ? (
          await one(
            db,
            "select count(*) count from notifications where not seen",
          )
        ).count
      : 0,
    demo: demo,
  };
}
