import { DB, elevate, one, privileged, privilegedQuery } from "./db";
import {
  Problem,
  audit,
  notify,
  required,
  requireValue,
  str,
  validPhotoUrl,
} from "./platform";

export const AGREEMENT_VERSION = "2026-12";
const DAY = 86400000;
const email = (v: unknown) => {
  const e = required(v).toLowerCase();
  requireValue(
    e.length <= 200 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e),
    "Enter a valid email address.",
  );
  return e;
};
const appLink = (id: string) => "/dashboard?tab=Applications#record-" + id;

export function agreementText(pet: any, foster: boolean) {
  const role = foster ? "foster carer" : "adopter";
  return [
    `Pet: ${pet.name}, ${pet.breed} (${pet.species}), ${pet.sex}, ${pet.city}.`,
    foster
      ? "The caregiver places this pet in temporary foster care. Ownership does not transfer, and the pet returns to the caregiver when the placement ends."
      : "The caregiver confirms they may rehome this pet, and transfers ownership and responsibility to the adopter at the recorded handover.",
    `The caregiver has shared the health and behaviour information they know about. The ${role} has read it and had the chance to ask questions.`,
    `The ${role} will provide food, water, shelter, exercise, company and veterinary care, and will not sell, abandon, breed or mistreat the pet.`,
    foster
      ? "The foster carer will contact the caregiver before arranging non-emergency treatment or moving the pet elsewhere."
      : "If the adopter can no longer care for the pet, they will contact the caregiver before rehoming the pet elsewhere.",
    "Both parties accept this record by typing their name. It is a template and has not been reviewed for legal effect in your area.",
  ].join("\n\n");
}

/** Creates the agreement for an accepted application. Reset clears earlier acceptances. */
export async function ensureAgreement(db: DB, app: any, reset = false) {
  const pet = await one(db, "select * from pets where id=$1", [app.pet]);
  await db.query(
    "insert into agreements(application,version,body) values($1,$2,$3) on conflict(application) do " +
      (reset
        ? "update set version=excluded.version,body=excluded.body,adopter_name=null,adopter_accepted_at=null,caregiver=null,caregiver_name=null,caregiver_accepted_at=null,created=now()"
        : "nothing"),
    [
      app.id,
      AGREEMENT_VERSION,
      agreementText(pet, app.applicant_details?.intent === "foster"),
    ],
  );
}

export async function scheduleFollowups(db: DB, app: any) {
  for (const days of [7, 30, 90])
    await db.query(
      "insert into followups(application,person,due) values($1,$2,$3)",
      [app.id, app.person, new Date(Date.now() + days * DAY).toISOString()],
    );
}

/** Actions that visitors can use without an account. */
export async function publicAct(db: DB, b: any) {
  if (b.action !== "contact") return false;
  const message = required(b.message);
  await db.query(
    "insert into contact_messages(kind,name,email,message) values($1,$2,$3,$4)",
    [
      b.kind === "abuse" ? "abuse" : "contact",
      required(b.name).slice(0, 120),
      email(b.email),
      message,
    ],
  );
  return true;
}

export async function communityAct(db: DB, id: string, b: any) {
  switch (b.action) {
    case "message": {
      const body = str(b.body, 2000);
      requireValue(body, "Write a message first.");
      let c: any;
      if (b.conversation) {
        c = await one(db, "select * from conversations where id=$1", [
          b.conversation,
        ]);
      } else {
        const pet = await one(
          db,
          "select id,status,manages(id) mine from pets where id=$1",
          [b.pet],
        );
        requireValue(pet, "Pet unavailable.", 404);
        requireValue(!pet.mine, "You manage this listing.", 409);
        await db.query(
          "insert into conversations(pet,person) values($1,$2) on conflict(pet,person) do nothing",
          [pet.id, id],
        );
        c = await one(
          db,
          "select * from conversations where pet=$1 and person=$2",
          [pet.id, id],
        );
      }
      requireValue(c, "Conversation unavailable.", 404);
      requireValue(!c.blocked_by, "This conversation is blocked.", 403);
      await db.query(
        "insert into messages(conversation,sender,body) values($1,$2,$3)",
        [c.id, id, body],
      );
      await db.query("update conversations set updated=now() where id=$1", [
        c.id,
      ]);
      const pet = await privileged(db, () =>
        one(db, "select name,owner from pets where id=$1", [c.pet]),
      );
      const to = c.person === id ? pet.owner : c.person;
      // One notification per conversation, recipient and hour keeps chat from flooding inboxes.
      await notify(
        db,
        to,
        "New message about " + pet.name,
        "/dashboard?tab=Messages",
        `message:${c.id}:${to}:${Math.floor(Date.now() / 3600000)}`,
      );
      return true;
    }
    case "readConversation":
      await db.query(
        `insert into conversation_reads(conversation,person) values($1,$2)
         on conflict(conversation,person) do update set read_at=now()`,
        [b.id, id],
      );
      return true;
    case "blockConversation": {
      const c = await one(db, "select * from conversations where id=$1", [
        b.id,
      ]);
      requireValue(c, "Conversation unavailable.", 404);
      if (b.on) {
        if (!c.blocked_by)
          await db.query("update conversations set blocked_by=$2 where id=$1", [
            c.id,
            id,
          ]);
      } else {
        requireValue(
          !c.blocked_by || c.blocked_by === id,
          "Only the person who blocked this conversation can unblock it.",
          403,
        );
        await db.query(
          "update conversations set blocked_by=null where id=$1",
          [c.id],
        );
      }
      return true;
    }
    case "reportConversation": {
      const c = await one(db, "select * from conversations where id=$1", [
        b.id,
      ]);
      requireValue(c, "Conversation unavailable.", 404);
      await db.query("insert into reports(pet,person,reason) values($1,$2,$3)", [
        c.pet,
        id,
        `[Conversation ${c.id}] ${required(b.reason)}`,
      ]);
      return true;
    }
    case "signAgreement": {
      const app = await one(
        db,
        "select a.*,handles(a.pet) caregiver,p.owner from applications a join pets p on p.id=a.pet where a.id=$1",
        [b.id],
      );
      requireValue(app, "Application unavailable.", 404);
      const mine = app.person === id;
      requireValue(
        mine || app.caregiver,
        "Only the applicant and caregiver can accept this agreement.",
        403,
      );
      requireValue(
        app.status === "accepted",
        "The agreement opens once the application is accepted.",
        409,
      );
      requireValue(b.consent, "Confirm that you accept the agreement.");
      const name = required(b.name).slice(0, 120);
      await ensureAgreement(db, app);
      const signed = await one(
        db,
        mine
          ? "update agreements set adopter_name=$2,adopter_accepted_at=now() where application=$1 and adopter_accepted_at is null returning *"
          : "update agreements set caregiver_name=$2,caregiver=$3,caregiver_accepted_at=now() where application=$1 and caregiver_accepted_at is null returning *",
        mine ? [app.id, name] : [app.id, name, id],
      );
      requireValue(signed, "You have already accepted this agreement.", 409);
      await db.query(
        "insert into application_events(application,actor_id,event,note) values($1,$2,$3,$4)",
        [app.id, id, "agreement accepted", mine ? "Applicant" : "Caregiver"],
      );
      await notify(
        db,
        mine ? app.owner : app.person,
        signed.adopter_accepted_at && signed.caregiver_accepted_at
          ? "Agreement complete: ready for handover"
          : "Agreement waiting for your acceptance",
        appLink(app.id),
      );
      return true;
    }
    case "endFoster": {
      if ((await one(db, "select is_admin() ok"))?.ok) await elevate(db);
      const f = await one(
        db,
        "update foster_placements set ended=now() where application=$1 and ended is null returning *",
        [b.id],
      );
      requireValue(f, "No active foster placement found.", 404);
      await db.query(
        "update pets set status='available',updated=now() where id=$1 and status='hold'",
        [f.pet],
      );
      await db.query(
        "insert into application_events(application,actor_id,event) values($1,$2,'foster ended')",
        [b.id, id],
      );
      // The completed row would otherwise block the next accepted applicant.
      await db.query(
        "update applications set status='closed',updated=now() where id=$1",
        [b.id],
      );
      await notify(db, f.person, "Foster placement ended", appLink(b.id));
      return true;
    }
    case "followup": {
      const f = await one(
        db,
        "update followups set note=$2,submitted=now() where id=$1 and person=$3 and submitted is null returning application",
        [b.id, required(b.note), id],
      );
      requireValue(f, "This update was already sent.", 409);
      const p = await one(
        db,
        "select p.owner,p.name from applications a join pets p on p.id=a.pet where a.id=$1",
        [f.application],
      );
      await notify(
        db,
        p.owner,
        "New update from " + p.name + "’s adopter",
        appLink(f.application),
      );
      return true;
    }
    case "opportunity": {
      // Administrators can run volunteering for any shelter.
      if ((await one(db, "select is_admin() ok"))?.ok) await elevate(db);
      if (b.id) {
        const o = await one(
          db,
          "update volunteer_opportunities set open=$2 where id=$1 returning id",
          [b.id, !!b.open],
        );
        requireValue(o, "Opportunity unavailable.", 404);
        return true;
      }
      const ok = await one(
        db,
        "select (can_manage_org_team($1) or is_admin()) and exists(select from organizations where id=$1 and status='approved') ok",
        [required(b.org)],
      );
      requireValue(
        ok?.ok,
        "Only managers of an approved organization can post opportunities.",
        403,
      );
      await db.query(
        "insert into volunteer_opportunities(org,title,description,city,skills) values($1,$2,$3,$4,$5)",
        [
          b.org,
          required(b.title).slice(0, 160),
          required(b.description),
          str(b.city, 120),
          str(b.skills, 300),
        ],
      );
      return true;
    }
    case "volunteer": {
      const o = await one(
        db,
        "select v.*,o.owner,o.name org_name from volunteer_opportunities v join organizations o on o.id=v.org where v.id=$1 and v.open and o.status='approved'",
        [b.opportunity],
      );
      requireValue(o, "This opportunity is closed.", 404);
      requireValue(o.owner !== id, "You manage this opportunity.", 409);
      await db.query(
        "insert into volunteer_applications(opportunity,person,message,availability) values($1,$2,$3,$4)",
        [o.id, id, required(b.message), str(b.availability, 300)],
      );
      await notify(
        db,
        o.owner,
        "New volunteer: " + o.title,
        "/dashboard?tab=Volunteering",
      );
      return true;
    }
    case "volunteerDecision": {
      if ((await one(db, "select is_admin() ok"))?.ok) await elevate(db);
      const v = await one(
        db,
        "select v.*,o.title,(can_manage_org_team(o.org) or is_admin()) manager from volunteer_applications v join volunteer_opportunities o on o.id=v.opportunity where v.id=$1",
        [b.id],
      );
      requireValue(v, "Volunteer application unavailable.", 404);
      const allowed = [
        ...(v.manager ? ["approved", "declined"] : []),
        ...(v.person === id ? ["withdrawn"] : []),
      ];
      requireValue(
        allowed.includes(b.status),
        "This action is unavailable.",
        403,
      );
      requireValue(
        v.status === "submitted" ||
          (b.status === "withdrawn" && v.status === "approved"),
        "This application was already handled.",
        409,
      );
      await db.query(
        "update volunteer_applications set status=$2 where id=$1",
        [v.id, b.status],
      );
      if (b.status !== "withdrawn")
        await notify(
          db,
          v.person,
          `Volunteering ${b.status}: ${v.title}`,
          "/dashboard?tab=Volunteering",
        );
      return true;
    }
    case "article": {
      await moderator(db);
      const title = required(b.title).slice(0, 160);
      const slug = str(b.slug || title, 160)
        .toLowerCase()
        .normalize("NFKD")
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "");
      requireValue(slug, "Add a web address using letters or numbers.");
      const photo = str(b.photo, 500);
      requireValue(!photo || validPhotoUrl(photo), "Invalid article photo.");
      const at = b.publish_at ? new Date(b.publish_at) : new Date();
      requireValue(!Number.isNaN(at.getTime()), "Choose a valid publish date.");
      const values = [
        slug,
        title,
        str(b.excerpt, 300),
        str(b.body, 40000) || required(""),
        str(b.category, 60) || "Pet care",
        photo,
        !!b.published,
        at.toISOString(),
      ];
      const row = b.id
        ? await one(
            db,
            "update articles set slug=$1,title=$2,excerpt=$3,body=$4,category=$5,photo=$6,published=$7,publish_at=$8,updated=now() where id=$9 returning id",
            [...values, b.id],
          )
        : await one(
            db,
            "insert into articles(slug,title,excerpt,body,category,photo,published,publish_at,author) values($1,$2,$3,$4,$5,$6,$7,$8,$9) returning id",
            [...values, id],
          );
      requireValue(row, "Article not found.", 404);
      await audit(db, id, "article", row.id, "article", b.published ? "published" : "draft");
      return true;
    }
    case "handleContact": {
      await moderator(db);
      const row = await one(
        db,
        "update contact_messages set handled=$2 where id=$1 returning id",
        [b.id, !!b.handled],
      );
      requireValue(row, "Message not found.", 404);
      await audit(db, id, "handleContact", row.id, "contact", String(!!b.handled));
      return true;
    }
    case "deleteAccount":
      await deleteAccount(db, id, b);
      return true;
  }
  return false;
}

async function moderator(db: DB) {
  requireValue(
    (await one(db, "select is_moderator() ok"))?.ok,
    "Moderator or administrator access required.",
    403,
  );
}

/** Removes personal data. Adoption records stay, linked to an anonymous account. */
async function deleteAccount(db: DB, id: string, b: any) {
  requireValue(
    b.confirm === "DELETE",
    "Type DELETE to confirm account deletion.",
  );
  const blockers = await privileged(db, () =>
    one(
      db,
      `select exists(select from accounts where id=$1 and (admin or role<>'user')) staff,
              exists(select from organizations where owner=$1 and status in ('approved','pending','changes_requested','suspended')) org,
              exists(select from applications a join pets p on p.id=a.pet
                     where a.status='accepted' and (a.person=$1 or p.owner=$1)) hold,
              exists(select from foster_placements f join pets p on p.id=f.pet
                     where f.ended is null and (f.person=$1 or p.owner=$1)) foster`,
      [id],
    ),
  );
  if (blockers.staff)
    throw new Problem("Ask an administrator to remove your role first.", 409);
  if (blockers.org)
    throw new Problem(
      "Contact support to transfer your organization before deleting this account.",
      409,
    );
  if (blockers.hold || blockers.foster)
    throw new Problem(
      "Finish or withdraw your accepted applications and foster placements first.",
      409,
    );
  await privileged(db, async () => {
    for (const sql of [
      "delete from favorites where person=$1",
      "delete from searches where person=$1",
      "delete from staff where person=$1",
      "delete from outbox where id in (select id from notifications where person=$1)",
      "delete from notifications where person=$1",
      "update messages set body='[deleted]' where sender=$1",
      "update volunteer_applications set status='withdrawn',message='[deleted]',availability='' where person=$1",
      "update applications set message='[deleted]',reply=null,applicant_details='{}'::jsonb,status=case when status in ('completed','closed','declined','withdrawn') then status else 'withdrawn' end,updated=now() where person=$1",
      "update pets set status='archived',archived_from=status where owner=$1 and org is null and status not in ('adopted','archived')",
      "update donations set person=null,donor_email='' where person=$1",
      "delete from newsletter where email=(select lower(email) from accounts where id=$1)",
      "update accounts set email='deleted-'||id||'@deleted.invalid',display_name='',phone='',city='',bio='',postal='',housing='',own_or_rent='',other_pets='',experience='',suspended=true,email_alerts=false,search_alerts=false where id=$1",
    ])
      await db.query(sql, [id]);
  });
}

export async function communityDashboard(db: DB, id: string) {
  const rows = async (s: string, a: any[] = []) => (await db.query(s, a)).rows;
  const conversationsQuery = rows(
    `select c.*,p.name pet_name,p.photos[1] photo,(c.person=actor()) mine,
            (select count(*)::int from messages m where m.conversation=c.id and m.sender<>actor()
              and m.created>coalesce((select read_at from conversation_reads r where r.conversation=c.id and r.person=actor()),'-infinity')) unread
     from conversations c join pets p on p.id=c.pet
     where c.person=actor() or handles(c.pet) order by c.updated desc limit 100`,
  );
  const volunteeringQuery = rows(
    `select v.*,o.title,o.org,(v.person=actor()) mine
     from volunteer_applications v join volunteer_opportunities o on o.id=v.opportunity
     order by v.created desc`,
  );
  // Issued together so they share one round trip to the database.
  const [conversations, volunteering, agreements, fosters, followups, opportunities] =
    await Promise.all([
      conversationsQuery,
      volunteeringQuery,
      rows("select * from agreements"),
      rows("select * from foster_placements order by started desc"),
      rows("select f.*,(f.person=actor()) mine from followups f order by due"),
      rows(
        "select * from volunteer_opportunities where member(org) order by created desc",
      ),
    ]);
  // Row-level security hides other accounts, so read only the names these records need.
  const people = new Map<string, any>(
    (
      await privilegedQuery(db, "select id,display_name,email from accounts where id=any($1::uuid[])", [
          [...conversations, ...volunteering].map((x) => x.person),
        ])
    ).rows.map((a) => [a.id, a]),
  );
  for (const c of conversations)
    c.person_name = people.get(c.person)?.display_name || "Interested adopter";
  for (const v of volunteering) {
    v.person_name = people.get(v.person)?.display_name || "Volunteer";
    v.person_email = people.get(v.person)?.email;
  }
  return {
    conversations,
    messages: conversations.length
      ? await rows(
          `select id,conversation,body,created,(sender=actor()) mine from (
             select *,row_number() over(partition by conversation order by created desc) n
             from messages where conversation=any($1::uuid[])) m
           where n<=100 order by created`,
          [conversations.map((c) => c.id)],
        )
      : [],
    agreements,
    fosters,
    followups,
    opportunities,
    volunteering,
  };
}

/** Everything held about one person, for the data download in Profile. */
export async function exportData(db: DB, id: string) {
  const rows = async (s: string) => (await db.query(s, [id])).rows;
  return {
    exported: new Date().toISOString(),
    account: (await rows("select * from accounts where id=$1"))[0],
    listings: await rows("select * from pets where owner=$1"),
    applications: await rows("select * from applications where person=$1"),
    favorites: await rows("select pet from favorites where person=$1"),
    searches: await rows("select filters,enabled from searches where person=$1"),
    messages: await rows(
      "select conversation,body,created from messages where sender=$1",
    ),
    notifications: await rows(
      "select event,link,created from notifications where person=$1",
    ),
    volunteering: await rows(
      "select * from volunteer_applications where person=$1",
    ),
    followups: await rows("select * from followups where person=$1"),
    donations: await rows("select * from donations where person=$1"),
  };
}

/** Queues reminders that depend on the clock. Safe to run repeatedly. */
export async function queueReminders(db: DB) {
  await db.query(
    `insert into adoption.notifications(person,event,link,delivery_key)
     select f.person,'How is '||p.name||' settling in?','/dashboard?tab=Applications#record-'||f.application,'followup:'||f.id
     from adoption.followups f join adoption.applications a on a.id=f.application join adoption.pets p on p.id=a.pet
     where f.submitted is null and f.due<=now()
     on conflict(delivery_key) do nothing`,
  );
  await db.query(
    `insert into adoption.notifications(person,event,link,delivery_key)
     select x.person,'Reminder: meeting for '||p.name,'/dashboard?tab=Applications#record-'||a.id,'meeting:'||m.id||':'||x.person
     from adoption.meetings m join adoption.applications a on a.id=m.application join adoption.pets p on p.id=a.pet
     cross join lateral (values(a.person),(p.owner)) x(person)
     where m.status='confirmed' and m.scheduled_for between now() and now()+interval '24 hours'
     on conflict(delivery_key) do nothing`,
  );
  await db.query(
    "delete from adoption.rate_limits where created<now()-interval '1 day'",
  );
}
