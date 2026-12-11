import { DB, one, privileged } from "./db";
import { matches } from "./filter";
export class Problem extends Error {
  constructor(
    message: string,
    public status = 400,
  ) {
    super(message);
  }
}
export function requireValue(
  ok: unknown,
  message: string,
  status = 400,
): asserts ok {
  if (!ok) throw new Problem(message, status);
}
const str = (v: unknown, max = 3000) =>
  String(v ?? "")
    .trim()
    .slice(0, max);
const required = (v: unknown) => {
  const s = str(v);
  requireValue(s, "Please complete all required fields.");
  return s;
};
export async function notify(
  db: DB,
  person: string,
  event: string,
  link = "/dashboard",
  key = crypto.randomUUID() as string,
) {
  await privileged(db, () =>
    db.query(
      "insert into notifications(person,event,link,delivery_key) values($1,$2,$3,$4) on conflict(delivery_key) do nothing",
      [person, event, link, key],
    ),
  );
}
export async function dashboard(db: DB, id: string) {
  const rows = async (s: string, args: any[] = []) =>
    (await db.query(s, args)).rows;
  const user = await one(db, "select * from accounts where id=$1", [id]);
  return {
    user,
    breeds: (
      await rows(
        "select distinct breed from pets where status='available' order by breed",
      )
    ).map((p) => p.breed),
    pets: await rows(
      "select * from pets where manages(id) order by created desc",
    ),
    applications: await rows(
      "select a.*,p.name,manages(a.pet) as caregiver from applications a join pets p on p.id=a.pet order by a.created desc",
    ),
    favorites: await rows(
      "select p.* from favorites f join pets p on p.id=f.pet",
    ),
    searches: await rows("select * from searches"),
    notifications: await rows(
      "select * from notifications order by created desc",
    ),
    organizations: await rows(
      "select *,member(id) as mine from organizations where member(id) or is_admin()",
    ),
    staff: await rows("select * from staff"),
    review: user.admin
      ? await rows("select * from pets where status='pending'")
      : [],
    reports: user.admin
      ? await rows("select * from reports where not resolved")
      : [],
    audit: user.admin
      ? await rows("select * from audit order by created desc limit 100")
      : [],
  };
}
export async function act(db: DB, id: string, b: any) {
  const action = b.action;
  if (b.agreement || b.verification) {
    const key = b.agreement || b.verification;
    requireValue(
      typeof key === "string" &&
        key.startsWith(id + "/") &&
        /^[-a-f0-9]{36}\/[-a-f0-9]{36}\.(jpg|png|pdf)$/.test(key),
      "Invalid private document.",
    );
  }
  if (action === "newsletter") {
    const email = required(b.email).toLowerCase();
    requireValue(
      /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email),
      "Enter a valid email address.",
    );
    await db.query(
      "insert into newsletter(email) values($1) on conflict do nothing",
      [email],
    );
    return;
  }
  requireValue(id, "Sign in to continue.", 401);
  const admin = async () =>
    requireValue(
      (await one(db, "select is_admin() ok")).ok,
      "Administrator access required.",
      403,
    );
  const audit = async (record: string) =>
    db.query("insert into audit(actor_id,action,record) values($1,$2,$3)", [
      id,
      action,
      record,
    ]);
  if (action === "favorite") {
    if (b.on)
      await db.query(
        "insert into favorites values($1,$2) on conflict do nothing",
        [id, b.pet],
      );
    else
      await db.query("delete from favorites where person=$1 and pet=$2", [
        id,
        b.pet,
      ]);
    return;
  }
  if (["saveSearch", "editSearch"].includes(action) && b.filters != null) {
    requireValue(
      typeof b.filters === "object" &&
        !Array.isArray(b.filters) &&
        Object.values(b.filters).every(
          (v) => typeof v === "string" && v.length <= 300,
        ),
      "Each search filter must contain a short text value.",
    );
  }
  if (action === "saveSearch") {
    await db.query(
      "insert into searches(person,filters,enabled) values($1,$2,$3)",
      [id, JSON.stringify(b.filters || {}), !!b.enabled],
    );
    return;
  }
  if (action === "editSearch") {
    await db.query(
      "update searches set enabled=$2,filters=coalesce($3::jsonb,filters) where id=$1",
      [b.id, !!b.enabled, b.filters ? JSON.stringify(b.filters) : null],
    );
    return;
  }
  if (action === "deleteSearch") {
    await db.query("delete from searches where id=$1", [b.id]);
    return;
  }
  if (action === "read") {
    await db.query("update notifications set seen=true where id=$1", [b.id]);
    return;
  }
  if (action === "report") {
    await db.query("insert into reports(pet,person,reason) values($1,$2,$3)", [
      b.pet,
      id,
      required(b.reason),
    ]);
    return;
  }
  if (action === "resolve") {
    await admin();
    await db.query("update reports set resolved=true where id=$1", [b.id]);
    await audit(b.id);
    return;
  }
  if (action === "organization") {
    await db.query(
      "insert into organizations(owner,name,description,verification) values($1,$2,$3,$4)",
      [id, required(b.name), str(b.description), b.verification || null],
    );
    return;
  }
  if (action === "orgProfile") {
    await db.query(
      "update organizations set name=$2,description=$3 where id=$1 and owner=actor()",
      [b.id, required(b.name), str(b.description)],
    );
    return;
  }
  if (action === "staff") {
    const account = await privileged(db, () =>
      one(db, "select id from accounts where lower(email)=lower($1)", [
        required(b.email),
      ]),
    );
    requireValue(
      account,
      "This person must sign in once before joining a team.",
    );
    await db.query("insert into staff values($1,$2) on conflict do nothing", [
      b.org,
      account.id,
    ]);
    return;
  }
  if (action === "removeStaff") {
    await db.query("delete from staff where org=$1 and person=$2", [
      b.org,
      b.person,
    ]);
    return;
  }
  if (action === "orgDecision") {
    await admin();
    const org = await one(
      db,
      "update organizations set status=$2 where id=$1 returning owner",
      [b.id, b.approve ? "approved" : "declined"],
    );
    requireValue(org, "Organization unavailable.");
    await notify(
      db,
      org.owner,
      "Organization review completed",
      "/dashboard?tab=Organization",
    );
    await audit(b.id);
    return;
  }
  if (action === "listing") {
    const fields = [
      required(b.name),
      required(b.species),
      required(b.breed),
      required(b.city),
      required(b.postal),
      Number(b.months),
      required(b.sex),
      required(b.size),
      str(b.story),
      str(b.health),
      b.compat || [],
      !!b.needs,
      b.photos || [],
      b.submit ? "pending" : "draft",
      b.deadline || null,
      b.lat === "" || b.lat == null ? null : Number(b.lat),
      b.lon === "" || b.lon == null ? null : Number(b.lon),
    ];
    requireValue(
      Array.isArray(fields[12]) &&
        (fields[12] as string[]).every(
          (url) =>
            typeof url === "string" &&
            (/^\/media\/[\w.-]+$/.test(url) ||
              /^\/api\/media\/[\w.-]+$/.test(url) ||
              (!!process.env.NEXT_PUBLIC_SUPABASE_URL &&
                url.startsWith(
                  process.env.NEXT_PUBLIC_SUPABASE_URL +
                    "/storage/v1/object/public/pet-photos/",
                ))),
        ),
      "Invalid photo.",
    );
    if (b.submit)
      requireValue(
        (fields[12] as string[]).length,
        "Upload a pet photo before submitting.",
      );
    const cols =
      "name species breed city postal months sex size story health compat needs photos status deadline lat lon".split(
        " ",
      );
    if (b.id) {
      const updated = await one(
        db,
        "update pets set " +
          cols.map((c, i) => c + "=$" + (i + 1)).join(",") +
          " where id=$18 and manages(id) and status in ('draft','declined') returning id",
        [...fields, b.id],
      );
      requireValue(updated, "Only drafts and declined listings can be edited.");
    } else
      await db.query(
        "insert into pets(" +
          cols.join(",") +
          ",owner,org) values(" +
          Array.from({ length: 19 }, (_, i) => "$" + (i + 1)).join(",") +
          ")",
        [...fields, id, b.org || null],
      );
    return;
  }
  if (action === "listingDecision") {
    await admin();
    const p = await one(
      db,
      "update pets set status=$2 where id=$1 and status='pending' and ($2='declined' or org is null or exists(select from organizations where id=pets.org and status='approved')) returning *",
      [b.id, b.approve ? "available" : "declined"],
    );
    requireValue(
      p,
      "Approve the organization first, or refresh the review queue.",
    );
    await notify(
      db,
      p.owner,
      "Listing review completed",
      "/dashboard?tab=Listings",
    );
    await audit(p.id);
    if (b.approve) {
      const { searches, places } = await privileged(db, async () => ({
        searches: (await db.query("select * from searches where enabled")).rows,
        places: (
          await db.query(
            "select city,postal,lat,lon from places where country=$1 union all select city,postal,lat,lon from pets where status='available'",
            [process.env.NEXT_PUBLIC_COUNTRY || "United States"],
          )
        ).rows,
      }));
      for (const search of searches)
        if (matches(p, search.filters, places))
          await notify(
            db,
            search.person,
            "New pet matching your search",
            "/pets/" + p.id,
            "match:" + p.id + ":" + search.person,
          );
    }
    return;
  }
  if (action === "apply") {
    const p = await one(db, "select * from pets where id=$1", [b.pet]);
    requireValue(p, "Pet unavailable.");
    await privileged(db, () =>
      db.query("select id from pets where id=$1 for update", [p.id]),
    );
    const submitted = await one(
      db,
      "insert into applications(pet,person,message) values($1,$2,$3) returning id",
      [p.id, id, required(b.message)],
    );
    await notify(
      db,
      p.owner,
      "New adoption application",
      "/dashboard?tab=Applications#record-" + submitted.id,
    );
    return;
  }
  const app = await one(db, "select * from applications where id=$1", [b.id]);
  requireValue(app, "Application unavailable.", 404);
  await privileged(db, () =>
    db.query("select id from pets where id=$1 for update", [app.pet]),
  );
  const a = await one(
    db,
    "select a.*,manages(pet) caregiver,p.status pet_status,p.owner from applications a join pets p on p.id=a.pet where a.id=$1",
    [app.id],
  );
  const mine = a.person === id;
  const changes: Record<string, [boolean, string[], string]> = {
    requestInfo: [a.caregiver, ["submitted", "reviewing"], "info requested"],
    respond: [mine, ["info requested"], "reviewing"],
    meeting: [
      a.caregiver,
      ["submitted", "reviewing", "meeting proposed", "meeting confirmed"],
      "meeting proposed",
    ],
    confirm: [mine, ["meeting proposed"], "meeting confirmed"],
    accept: [a.caregiver, ["meeting confirmed"], "accepted"],
    handover: [a.caregiver, ["accepted"], "completed"],
    withdraw: [
      mine,
      [
        "submitted",
        "reviewing",
        "info requested",
        "meeting proposed",
        "meeting confirmed",
        "accepted",
      ],
      "withdrawn",
    ],
    reopen: [a.caregiver, ["withdrawn"], "closed"],
  };
  const change = changes[action];
  requireValue(
    change?.[0] && change[1].includes(a.status),
    "This action is unavailable.",
    409,
  );
  if (action === "meeting") {
    requireValue(
      Date.parse(b.meeting) > Date.now(),
      "Choose a future meeting time.",
    );
    await db.query(
      "update applications set meeting=$2,details=$3 where id=$1",
      [a.id, b.meeting, required(b.details)],
    );
  }
  if (action === "requestInfo" || action === "respond")
    await db.query("update applications set reply=$2 where id=$1", [
      a.id,
      required(b.reply),
    ]);
  if (action === "accept") {
    requireValue(
      a.pet_status === "available",
      "This listing is already on hold.",
      409,
    );
    await db.query("update pets set status='hold' where id=$1", [a.pet]);
  }
  if (action === "reopen") {
    requireValue(
      a.pet_status === "hold" &&
        !(await one(
          db,
          "select id from applications where pet=$1 and status='accepted'",
          [a.pet],
        )),
      "This listing cannot be reopened.",
    );
    await db.query("update pets set status='available' where id=$1", [a.pet]);
  }
  if (action === "handover") {
    await db.query("update pets set status='adopted' where id=$1", [a.pet]);
    await db.query("update applications set agreement=$2 where id=$1", [
      a.id,
      b.agreement || null,
    ]);
    const others = await db.query(
      "update applications set status='closed' where pet=$1 and id<>$2 and status not in ('closed','withdrawn') returning person,id",
      [a.pet, a.id],
    );
    for (const o of others.rows)
      await notify(
        db,
        o.person,
        "Application closed",
        "/dashboard?tab=Applications#record-" + o.id,
      );
  }
  await db.query("update applications set status=$2 where id=$1", [
    a.id,
    change[2],
  ]);
  await notify(
    db,
    mine ? a.owner : a.person,
    "Adoption update: " + change[2],
    "/dashboard?tab=Applications#record-" + a.id,
  );
  await audit(a.id);
}
