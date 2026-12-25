import { DB, elevate, one, privileged, privilegedQuery } from "./db";
import { matches } from "./filter";
import { ALLOWED_LISTING_DECISIONS } from "./moderation";
import { pages } from "./content";
import {
  communityAct,
  communityDashboard,
  ensureAgreement,
  publicAct,
  scheduleFollowups,
} from "./community";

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

export const str = (v: unknown, max = 3000) =>
  String(v ?? "")
    .trim()
    .slice(0, max);

export const required = (v: unknown) => {
  const s = str(v);
  requireValue(s, "Please complete all required fields.");
  return s;
};

export const validPhotoUrl = (url: unknown) =>
  typeof url === "string" &&
  (/^\/media\/[\w.-]+$/.test(url) ||
    /^\/api\/media\/[\w.-]+$/.test(url) ||
    (!!process.env.NEXT_PUBLIC_SUPABASE_URL &&
      url.startsWith(
        process.env.NEXT_PUBLIC_SUPABASE_URL +
          "/storage/v1/object/public/pet-photos/",
      )));

export async function notify(
  db: DB,
  person: string,
  event: string,
  link = "/dashboard",
  key = crypto.randomUUID() as string,
) {
  await privilegedQuery(
    db,
    "insert into notifications(person,event,link,delivery_key) values($1,$2,$3,$4) on conflict(delivery_key) do nothing",
    [person, event, link, key],
  );
}

export async function audit(
  db: DB,
  actorId: string,
  action: string,
  record: string,
  targetType = "",
  details = "",
) {
  await db.query(
    "insert into audit(actor_id,action,record,target_type,details) values($1,$2,$3,$4,$5)",
    [actorId, action, record, targetType, str(details, 1000)],
  );
}

/** "Yes" and "No" become booleans. Anything else means the caregiver does not know. */
const known = (v: unknown) =>
  v === "Yes" || v === true ? true : v === "No" || v === false ? false : null;

async function logEvent(
  db: DB,
  applicationId: string,
  actorId: string,
  event: string,
  note = "",
) {
  await db.query(
    "insert into application_events(application,actor_id,event,note) values($1,$2,$3,$4)",
    [applicationId, actorId, event, str(note, 1000)],
  );
}

async function recordModeration(
  db: DB,
  targetType: "pet" | "organization" | "report" | "story" | "account",
  targetId: string,
  actorId: string,
  decision: string,
  reason = "",
) {
  await db.query(
    "insert into moderation_decisions(target_type,target_id,actor_id,decision,reason) values($1,$2,$3,$4,$5)",
    [targetType, targetId, actorId, decision, str(reason, 1000)],
  );
}

/** Finds the account an administrator is acting for. */
async function accountByEmail(db: DB, email: unknown): Promise<string> {
  const { rows } = await privilegedQuery(
    db,
    "select a.id from accounts a where lower(a.email)=lower($1) and not a.suspended order by exists(select 1 from organizations o where o.owner=a.id) desc, a.id desc limit 1",
    [required(email)],
  );
  requireValue(
    rows[0],
    "No active account uses that email address. Ask them to sign up first.",
    404,
  );
  return rows[0].id;
}

async function canStaff(
  db: DB,
  userId: string,
  orgId: string | null,
  perm: "can_manage_pets" | "can_manage_apps" | "can_manage_team",
) {
  if (!orgId) return true;
  const row = await one(
    db,
    `select
       exists(select 1 from organizations where id=$1 and owner=$2) as is_owner,
       exists(select 1 from staff where org=$1 and person=$2 and (role='manager' or ${perm}=true)) as has_perm,
       is_admin() as is_admin`,
    [orgId, userId],
  );
  // Administrators can run every shelter.
  return Boolean(row?.is_owner || row?.has_perm || row?.is_admin);
}

export async function dashboard(db: DB, id: string) {
  const rows = async (s: string, args: any[] = []) =>
    (await db.query(s, args)).rows;
  // Issued together so they share one round trip to the database.
  const pending: Record<string, Promise<any>> = {
    user: one(db, "select * from accounts where id=$1", [id]),
    community: communityDashboard(db, id),
    breeds: rows(
        "select distinct breed from pets where status='available' order by breed",
    ).then((r) => r.map((p) => p.breed)),
    pets: rows(
      "select * from pets where manages(id) order by created desc",
    ),
    applications: rows(
      "select a.*,p.name,manages(a.pet) as caregiver from applications a join pets p on p.id=a.pet order by a.created desc",
    ),
    events: rows(
      "select e.*,a.email as actor_email from application_events e left join accounts a on a.id=e.actor_id order by e.created asc",
    ),
    meetings: rows(
      "select * from meetings order by created desc",
    ),
    adoptions: rows(
      "select ar.*,p.name as pet_name from adoption_records ar join pets p on p.id=ar.pet order by ar.completed_at desc",
    ),
    favorites: rows(
      "select p.* from favorites f join pets p on p.id=f.pet",
    ),
    searches: rows("select * from searches"),
    notifications: rows(
      "select * from notifications order by created desc",
    ),
    organizations: rows(
      "select *,member(id) as mine, can_manage_org_team(id) as can_team from organizations where member(id) or is_moderator() order by created desc",
    ),
    staff: rows(
      "select s.*,a.email,a.display_name from staff s left join accounts a on a.id=s.person",
    ),
    invites: rows(
      "select * from organization_invites where status='pending' order by created desc",
    ),
    myInvites: privilegedQuery(
      db,
      "select i.*, o.name as org_name from organization_invites i join organizations o on o.id=i.org join accounts me on me.id=$1 and me.email<>'' where i.status='pending' and lower(i.email)=lower(me.email) order by i.created desc",
      [id],
    ).then((r) => r.rows),
    review: rows("select * from pets where status='pending' and is_moderator() order by created desc"),
    reports: rows("select * from reports where status='open' and not resolved and is_moderator() order by created desc"),
    audit: rows("select * from audit where is_moderator() order by created desc limit 100"),
  };
  const keys = Object.keys(pending),
    done = await Promise.all(Object.values(pending));
  const { community, ...own } = Object.fromEntries(keys.map((k, i) => [k, done[i]]));
  return { ...own, ...community };
}

export async function adminView(db: DB, id: string) {
  const [access, currentUser] = await Promise.all([
    one(db, "select is_moderator() ok"),
    one(db, "select * from accounts where id=$1", [id]),
  ]);
  requireValue(access?.ok, "Moderator or administrator access required.", 403);
  const rows = async (s: string, args: any[] = []) =>
    (await db.query(s, args)).rows;

  const [
    pets,
    organizations,
    staff,
    users,
    applications,
    events,
    meetings,
    adoptions,
    reports,
    stories,
    subscribers,
    settings,
    audit,
    moderationDecisions,
    outbox,
    donations,
    articles,
    contacts,
    fosters,
    agreements,
    followups,
    invites,
    opportunities,
    volunteering,
  ] = await Promise.all([
    rows(
      `select p.*, a.email as owner_email, o.name as org_name
       from pets p
       left join accounts a on a.id=p.owner
       left join organizations o on o.id=p.org
       order by p.created desc`,
    ),
    rows(
      `select o.*, a.email as owner_email
       from organizations o
       left join accounts a on a.id=o.owner
       order by o.created desc`,
    ),
    rows(
      `select s.*, a.email, a.display_name, o.name as org_name
       from staff s
       left join accounts a on a.id=s.person
       left join organizations o on o.id=s.org`,
    ),
    rows("select * from accounts order by created desc, email asc"),
    rows(
      `select ap.*, p.name as pet_name, p.species as pet_species, p.status as pet_status,
              u.email as applicant_email, own.email as caregiver_email
       from applications ap
       join pets p on p.id=ap.pet
       left join accounts u on u.id=ap.person
       left join accounts own on own.id=p.owner
       order by ap.updated desc, ap.created desc`,
    ),
    rows(
      `select e.*, a.email as actor_email
       from application_events e
       left join accounts a on a.id=e.actor_id
       order by e.created asc`,
    ),
    rows("select * from meetings order by created desc"),
    rows(
      `select ar.*, p.name as pet_name,
              ad.email as adopter_email, cg.email as caregiver_email
       from adoption_records ar
       join pets p on p.id=ar.pet
       left join accounts ad on ad.id=ar.adopter
       left join accounts cg on cg.id=ar.caregiver
       order by ar.completed_at desc`,
    ),
    rows(
      `select r.*, p.name as pet_name, u.email as reporter_email, res.email as resolved_by_email
       from reports r
       left join pets p on p.id=r.pet
       left join accounts u on u.id=r.person
       left join accounts res on res.id=r.resolved_by
       order by r.created desc`,
    ),
    rows(
      `select s.*, a.email as submitter_email
       from stories s
       left join accounts a on a.id=s.submitted_by
       order by s.created desc`,
    ),
    rows("select * from newsletter order by created desc"),
    rows("select * from site_settings order by key asc"),
    rows(
      `select au.*, a.email as actor_email
       from audit au
       left join accounts a on a.id=au.actor_id
       order by au.created desc
       limit 200`,
    ),
    rows(
      `select md.*, a.email as actor_email
       from moderation_decisions md
       left join accounts a on a.id=md.actor_id
       order by md.created desc
       limit 200`,
    ),
    privilegedQuery(
      db,
      "select * from outbox order by created desc limit 200",
    ).then((r) => r.rows),
    rows(
      `select d.*, p.name as pet_name, o.name as org_name
       from donations d
       left join pets p on p.id=d.pet
       left join organizations o on o.id=d.org
       order by d.created desc
       limit 200`,
    ),
    rows("select * from articles order by created desc"),
    rows(
      "select * from contact_messages order by handled, created desc limit 200",
    ),
    rows("select * from foster_placements"),
    rows("select * from agreements"),
    rows("select * from followups order by due"),
    rows(
      "select * from organization_invites where status='pending' order by created desc",
    ),
    // Row-level security limits these two to a shelter's own team.
    privilegedQuery(
      db,
      "select * from volunteer_opportunities order by created desc",
    ).then((r) => r.rows),
    privilegedQuery(
      db,
      `select v.*, a.display_name as person_name, a.email as person_email
       from volunteer_applications v join accounts a on a.id=v.person
       order by v.created desc`,
    ).then((r) => r.rows),
  ]);

  // Flag listings that share a photo, or a name, breed and postal code, with another one.
  const seen = new Map<string, string[]>();
  const keysOf = (p: any) => [
    ...(p.photos || []).filter((u: string) => !u.startsWith("/media/")),
    [p.name, p.breed, p.postal].join("|").toLowerCase(),
  ];
  for (const p of pets)
    if (!["archived", "declined"].includes(p.status))
      for (const k of keysOf(p)) seen.set(k, [...(seen.get(k) || []), p.id]);
  for (const p of pets)
    p.possible_duplicate = keysOf(p).some((k) =>
      (seen.get(k) || []).some((other) => other !== p.id),
    );

  const counts = {
    availablePets: pets.filter((p) => p.status === "available").length,
    pendingPets: pets.filter((p) => p.status === "pending").length,
    pendingOrgs: organizations.filter((o) => o.status === "pending").length,
    totalApplications: applications.length,
    openReports: reports.filter((r) => r.status === "open" && !r.resolved).length,
    completedAdoptions: adoptions.length,
    queuedEmails: outbox.filter((o) => o.status === "queued").length,
    failedEmails: outbox.filter((o) => o.status === "failed").length,
    pendingStories: stories.filter((s) => s.status === "pending").length,
    openContacts: contacts.filter((m) => !m.handled).length,
    totalUsers: users.length,
    totalDonations: donations.length,
    donationTotalCents: donations.reduce(
      (sum: number, d: any) => sum + Number(d.amount_cents || 0),
      0,
    ),
  };

  const appCounts = {
    submitted: applications.filter((a) => a.status === "submitted").length,
    reviewing: applications.filter((a) =>
      ["reviewing", "info requested", "shortlisted"].includes(a.status),
    ).length,
    meeting: applications.filter((a) =>
      ["meeting proposed", "meeting confirmed", "home verification"].includes(
        a.status,
      ),
    ).length,
    accepted: applications.filter((a) => a.status === "accepted").length,
    completed: applications.filter((a) => a.status === "completed").length,
    closed: applications.filter((a) =>
      ["declined", "withdrawn", "closed"].includes(a.status),
    ).length,
  };

  return {
    currentUser,
    counts,
    appCounts,
    pets,
    organizations,
    staff,
    users,
    applications,
    events,
    meetings,
    adoptions,
    reports,
    stories,
    subscribers,
    settings: Object.fromEntries(settings.map((s) => [s.key, s.value])),
    outbox,
    donations,
    articles,
    contacts,
    fosters,
    agreements,
    followups,
    invites,
    opportunities,
    volunteering,
    audit,
    moderationDecisions,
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
  if (await publicAct(db, b)) return;
  if (action === "newsletter") {
    const email = required(b.email).toLowerCase();
    requireValue(
      /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email),
      "Enter a valid email address.",
    );
    await privileged(db, () =>
      db.query(
        "insert into newsletter(email,unsubscribed_at) values($1,null) on conflict(email) do update set unsubscribed_at=null",
        [email],
      ),
    );
    return;
  }
  if (action === "unsubscribeNewsletter") {
    const token = str(b.token);
    requireValue(
      /^[0-9a-f-]{36}$/i.test(token),
      "Provide a valid unsubscribe token.",
    );
    await privileged(db, () =>
      db.query(
        "update newsletter set unsubscribed_at=now() where token=$1::uuid",
        [token],
      ),
    );
    return;
  }

  if (action === "donate") {
    const amountDollars = Number(b.amount);
    requireValue(
      Number.isFinite(amountDollars) && amountDollars >= 1 && amountDollars <= 10000,
      "Enter a valid donation amount between $1 and $10,000.",
    );
    const amountCents = Math.round(amountDollars * 100);
    const pet = b.pet
      ? await one(db, "select id, org from pets where id=$1", [b.pet])
      : null;
    const acct = id
      ? await one(db, "select email from accounts where id=$1", [id])
      : null;
    const donorEmail = str(b.email || acct?.email || "", 200).toLowerCase();
    await privileged(db, () =>
      db.query(
        "insert into donations(pet,org,person,donor_email,amount_cents,note) values($1,$2,$3,$4,$5,$6)",
        [
          pet?.id || null,
          pet?.org || null,
          id || null,
          donorEmail,
          amountCents,
          str(b.note, 500),
        ],
      ),
    );
    return;
  }

  requireValue(id, "Sign in to continue.", 401);

  const active = (await one(db, "select is_active() ok"))?.ok;
  requireValue(active, "This account has been suspended.", 403);

  const requireAdmin = async () =>
    requireValue(
      (await one(db, "select is_admin() ok"))?.ok,
      "Administrator access required.",
      403,
    );
  const requireModerator = async () =>
    requireValue(
      (await one(db, "select is_moderator() ok"))?.ok,
      "Moderator or administrator access required.",
      403,
    );
  const audit = async (record: string, targetType = "", details = "") =>
    db.query(
      "insert into audit(actor_id,action,record,target_type,details) values($1,$2,$3,$4,$5)",
      [id, action, record, targetType, str(details, 1000)],
    );

  if (await communityAct(db, id, b)) return;

  if (action === "profile") {
    await privileged(db, () =>
      db.query(
        "update accounts set display_name=$2, phone=$3, city=$4, bio=$5, email_alerts=$6, search_alerts=$7, postal=$8, housing=$9, own_or_rent=$10, other_pets=$11, experience=$12 where id=$1",
        [
          id,
          str(b.display_name, 120),
          str(b.phone, 40),
          str(b.city, 120),
          str(b.bio, 1000),
          b.email_alerts === undefined ? true : Boolean(b.email_alerts),
          b.search_alerts === undefined
            ? b.email_alerts === undefined
              ? true
              : Boolean(b.email_alerts)
            : Boolean(b.search_alerts),
          str(b.postal, 20),
          str(b.housing, 80),
          str(b.own_or_rent, 40),
          str(b.other_pets, 200),
          str(b.experience, 1000),
        ],
      ),
    );
    return;
  }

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
  if (action === "readAll") {
    await db.query("update notifications set seen=true where person=$1", [id]);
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

  if (action === "resolve" || action === "reportDecision") {
    await requireModerator();
    const status =
      action === "resolve"
        ? "resolved"
        : ["resolved", "dismissed", "open"].includes(b.status)
          ? b.status
          : "resolved";
    const reason = str(b.reason, 1000);
    if (action === "reportDecision" && status !== "open") {
      requireValue(reason, "Please provide a reason for this report decision.");
    }
    const notes = str(b.notes, 2000);
    const updated = await one(
      db,
      `update reports
       set status=$2,
           resolved=($2 <> 'open'),
           notes=coalesce(nullif($3,''), notes),
           decision_reason=coalesce(nullif($4,''), decision_reason),
           resolved_by=case when $2='open' then null else $5::uuid end,
           resolved_at=case when $2='open' then null else now() end
       where id=$1
       returning id`,
      [b.id, status, notes, reason, id],
    );
    requireValue(updated, "Report not found.", 404);
    await recordModeration(db, "report", b.id, id, status, reason || notes);
    await audit(b.id, "report", `${status}${reason ? ": " + reason : ""}`);
    return;
  }

  if (action === "submitStory") {
    const photo = required(b.photo);
    requireValue(validPhotoUrl(photo), "Invalid story photo.");
    requireValue(b.consent, "Consent is required to submit a Happy Tails story.");
    await db.query(
      "insert into stories(names,quote,photo,consent_at,published,demo,submitted_by,status) values($1,$2,$3,now(),false,false,$4,'pending')",
      [required(b.names), required(b.quote), photo, id],
    );
    return;
  }

  if (action === "storyDecision") {
    const decision = str(b.decision);
    if (decision === "delete") {
      await requireAdmin();
      await db.query("delete from stories where id=$1", [b.id]);
      await audit(b.id, "story", "deleted");
      return;
    }
    await requireModerator();
    requireValue(
      ["publish", "reject"].includes(decision),
      "Invalid story decision.",
    );
    const updated = await one(
      db,
      "update stories set published=$2, status=$3 where id=$1 returning id, submitted_by",
      [b.id, decision === "publish", decision === "publish" ? "published" : "rejected"],
    );
    requireValue(updated, "Story not found.", 404);
    if (updated.submitted_by) {
      await notify(
        db,
        updated.submitted_by,
        decision === "publish"
          ? "Your Happy Tails story was published"
          : "Your Happy Tails story was not published",
        "/stories",
      );
    }
    await recordModeration(db, "story", b.id, id, decision, str(b.reason));
    await audit(b.id, "story", decision);
    return;
  }

  if (action === "organization") {
    if (b.asAdmin) await requireAdmin();
    // An administrator can name the owner. Without one, the administrator owns the shelter.
    const owner = b.asAdmin && str(b.owner_email) ? await accountByEmail(db, b.owner_email) : id;
    if (b.asAdmin) await elevate(db);
    // Row-level security cannot read the new row back yet, so the ID is chosen here.
    const orgId = crypto.randomUUID();
    await db.query(
      "insert into organizations(id,owner,name,description,city,website,verification,status) values($1,$2,$3,$4,$5,$6,$7,$8)",
      [
        orgId,
        owner,
        required(b.name),
        str(b.description),
        str(b.city, 120),
        str(b.website, 300),
        b.verification || null,
        b.asAdmin ? "approved" : "pending",
      ],
    );
    if (b.asAdmin) {
      await recordModeration(db, "organization", orgId, id, "approved", "Added by administrator");
      await audit(orgId, "organization", "added by administrator");
      if (owner !== id)
        await notify(
          db,
          owner,
          "An administrator set up your organization: " + required(b.name),
          "/dashboard?tab=Organization",
        );
    }
    return;
  }

  if (action === "orgOwner") {
    await requireAdmin();
    const owner = await accountByEmail(db, b.owner_email);
    await elevate(db);
    const org = await one(
      db,
      "update organizations set owner=$2 where id=$1 returning name",
      [b.id, owner],
    );
    requireValue(org, "Organization not found.", 404);
    // The owner already has every permission.
    await db.query("delete from staff where org=$1 and person=$2", [b.id, owner]);
    await audit(b.id, "organization", "owner changed by administrator");
    await notify(
      db,
      owner,
      "You are now the owner of " + org.name,
      "/dashboard?tab=Organization",
    );
    return;
  }

  if (action === "orgProfile") {
    const orgId = required(b.id);
    requireValue(
      await canStaff(db, id, orgId, "can_manage_team"),
      "Only organization managers can update the profile.",
      403,
    );
    const manager = (await one(db, "select can_manage_org_team($1) ok", [orgId]))?.ok;
    const updated = await one(
      db,
      "update organizations set name=$2,description=$3,city=coalesce($4,city),website=coalesce($5,website) where id=$1 returning id",
      [
        orgId,
        required(b.name),
        str(b.description),
        b.city != null ? str(b.city, 120) : null,
        b.website != null ? str(b.website, 300) : null,
      ],
    );
    requireValue(updated, "Organization not found.", 404);
    if (!manager)
      await audit(orgId, "organization", "profile edited by administrator");
    return;
  }

  if (
    ["staff", "inviteStaff", "updateStaff", "removeStaff", "revokeInvite"].includes(action) &&
    (b.org || b.id) &&
    (await one(db, "select is_admin() ok"))?.ok
  )
    await audit(b.org || b.id, "organization", action + " by administrator");

  if (action === "inviteStaff") {
    const orgId = required(b.org);
    const ok = await canStaff(db, id, orgId, "can_manage_team");
    requireValue(ok, "You do not have permission to manage team members.", 403);
    const email = required(b.email).toLowerCase();
    requireValue(
      /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email),
      "Enter a valid email address.",
    );
    const role = b.role === "manager" ? "manager" : "staff";
    const canPets = b.can_manage_pets === undefined ? true : Boolean(b.can_manage_pets);
    const canApps = b.can_manage_apps === undefined ? true : Boolean(b.can_manage_apps);
    const canTeam = role === "manager" ? true : Boolean(b.can_manage_team);
    await db.query(
      "insert into organization_invites(org,email,role,can_manage_pets,can_manage_apps,can_manage_team,invited_by) values($1,$2,$3,$4,$5,$6,$7)",
      [orgId, email, role, canPets, canApps, canTeam, id],
    );
    const existing = await privileged(db, () =>
      one(db, "select id from accounts where lower(email)=lower($1)", [email]),
    );
    if (existing) {
      await notify(
        db,
        existing.id,
        "You have been invited to join an organization team",
        "/dashboard?tab=Organization",
      );
    }
    return;
  }

  if (action === "acceptInvite" || action === "declineInvite") {
    const inviteId = required(b.id);
    const me = await one(db, "select email from accounts where id=$1", [id]);
    requireValue(me?.email, "Account email unavailable.", 400);
    const inv = await privileged(db, () =>
      one(
        db,
        "select * from organization_invites where id=$1 and status='pending'",
        [inviteId],
      ),
    );
    requireValue(inv, "Invite not found or already handled.", 404);
    requireValue(
      inv.email.toLowerCase() === me.email.toLowerCase(),
      "This invite belongs to another account.",
      403,
    );
    await privileged(db, async () => {
      if (action === "acceptInvite") {
        await db.query(
          `insert into staff(org,person,role,can_manage_pets,can_manage_apps,can_manage_team)
           values($1,$2,$3,$4,$5,$6)
           on conflict(org,person) do update
           set role=excluded.role,
               can_manage_pets=excluded.can_manage_pets,
               can_manage_apps=excluded.can_manage_apps,
               can_manage_team=excluded.can_manage_team`,
          [
            inv.org,
            id,
            inv.role,
            inv.can_manage_pets,
            inv.can_manage_apps,
            inv.can_manage_team,
          ],
        );
        await db.query(
          "update organization_invites set status='accepted' where id=$1",
          [inviteId],
        );
      } else {
        await db.query(
          "update organization_invites set status='revoked' where id=$1",
          [inviteId],
        );
      }
    });
    return;
  }

  if (action === "staff") {
    const orgId = required(b.org);
    const ok = await canStaff(db, id, orgId, "can_manage_team");
    requireValue(ok, "You do not have permission to manage team members.", 403);
    const email = required(b.email).toLowerCase();
    const role = b.role === "manager" ? "manager" : "staff";
    const canPets = b.can_manage_pets === undefined ? true : Boolean(b.can_manage_pets);
    const canApps = b.can_manage_apps === undefined ? true : Boolean(b.can_manage_apps);
    const canTeam = role === "manager" ? true : Boolean(b.can_manage_team);
    const account = await privileged(db, () =>
      one(db, "select id from accounts where lower(email)=lower($1)", [email]),
    );
    requireValue(
      account,
      "This person must sign in once before joining a team.",
    );
    await db.query(
      `insert into staff(org,person,role,can_manage_pets,can_manage_apps,can_manage_team)
       values($1,$2,$3,$4,$5,$6)
       on conflict(org,person) do update
       set role=excluded.role,
           can_manage_pets=excluded.can_manage_pets,
           can_manage_apps=excluded.can_manage_apps,
           can_manage_team=excluded.can_manage_team`,
      [orgId, account.id, role, canPets, canApps, canTeam],
    );
    return;
  }

  if (action === "updateStaff") {
    const ok = await canStaff(db, id, b.org, "can_manage_team");
    requireValue(ok, "You do not have permission to manage team members.", 403);
    const role = b.role === "manager" ? "manager" : "staff";
    await db.query(
      "update staff set role=$3, can_manage_pets=$4, can_manage_apps=$5, can_manage_team=$6 where org=$1 and person=$2",
      [
        b.org,
        b.person,
        role,
        Boolean(b.can_manage_pets),
        Boolean(b.can_manage_apps),
        role === "manager" ? true : Boolean(b.can_manage_team),
      ],
    );
    return;
  }

  if (action === "removeStaff") {
    const ok = await canStaff(db, id, b.org, "can_manage_team");
    requireValue(ok, "You do not have permission to manage team members.", 403);
    await db.query("delete from staff where org=$1 and person=$2", [
      b.org,
      b.person,
    ]);
    return;
  }

  if (action === "revokeInvite") {
    const inv = await one(
      db,
      "select org from organization_invites where id=$1",
      [b.id],
    );
    requireValue(inv, "Invite not found.", 404);
    const ok = await canStaff(db, id, inv.org, "can_manage_team");
    requireValue(ok, "You do not have permission to manage team invites.", 403);
    await db.query(
      "update organization_invites set status='revoked' where id=$1",
      [b.id],
    );
    return;
  }

  if (action === "orgDecision") {
    await requireModerator();
    const decision = b.decision
      ? str(b.decision)
      : b.approve
        ? "approved"
        : "declined";
    const statusMap: Record<string, string> = {
      approve: "approved",
      approved: "approved",
      request_changes: "changes_requested",
      changes_requested: "changes_requested",
      decline: "declined",
      declined: "declined",
      suspend: "suspended",
      suspended: "suspended",
    };
    const nextStatus = statusMap[decision];
    requireValue(nextStatus, "Invalid organization decision.");
    const reason = str(b.reason, 1000);
    if (b.decision && ["changes_requested", "declined", "suspended"].includes(nextStatus)) {
      requireValue(reason, "Please provide a reason for this decision.");
    }
    const org = await one(
      db,
      "update organizations set status=$2, review_notes=$3 where id=$1 returning owner",
      [b.id, nextStatus, reason],
    );
    requireValue(org, "Organization unavailable.");
    await notify(
      db,
      org.owner,
      `Organization review: ${nextStatus.replace("_", " ")}`,
      "/dashboard?tab=Organization",
    );
    await recordModeration(db, "organization", b.id, id, nextStatus, reason);
    await audit(b.id, "organization", `${nextStatus}${reason ? ": " + reason : ""}`);
    return;
  }

  if (action === "listing") {
    if (b.asAdmin) await requireAdmin();
    let owner = id;
    if (b.asAdmin && !b.id) {
      if (b.org) {
        const org = await one(
          db,
          "select owner,status from organizations where id=$1",
          [b.org],
        );
        requireValue(org, "Organization not found.", 404);
        requireValue(
          !b.submit || org.status === "approved",
          "Approve this shelter before publishing its pets, or save a draft.",
          409,
        );
        // Applications and notices for a shelter's pet go to the shelter.
        owner = org.owner;
      } else if (str(b.owner_email)) owner = await accountByEmail(db, b.owner_email);
    }
    if (b.org) {
      const ok = await canStaff(db, id, b.org, "can_manage_pets");
      requireValue(ok, "You do not have permission to manage listings for this organization.", 403);
    }
    const rawMonths =
      b.months === "" || b.months === null || b.months === undefined
        ? NaN
        : Number(b.months);
    requireValue(
      Number.isInteger(rawMonths) && rawMonths >= 0,
      "Age in months must be a whole number of 0 or more.",
    );
    const weight = Number(b.weight_kg || 0);
    const fee = Number(b.fee || 0);
    requireValue(
      weight >= 0 && weight < 1000 && fee >= 0 && fee <= 10000,
      "Enter a valid weight and adoption fee.",
    );
    requireValue(
      process.env.NEXT_PUBLIC_COUNTRY !== "India" ||
        /^[1-9]\d{5}$/.test(str(b.postal)),
      "Enter a six-digit PIN code.",
    );
    const fields = [
      required(b.name),
      required(b.species),
      required(b.breed),
      required(b.city),
      required(b.postal),
      rawMonths,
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
      known(b.vaccinated),
      known(b.sterilized),
      known(b.house_trained),
      known(b.mixed),
      weight || null,
      str(b.energy, 20),
      str(b.rehome_reason, 1000),
      str(b.requirements, 1000),
      Math.round(fee * 100),
    ];
    requireValue(
      Array.isArray(fields[12]) &&
        (fields[12] as string[]).every(validPhotoUrl),
      "Invalid photo.",
    );
    if (b.submit)
      requireValue(
        (fields[12] as string[]).length,
        "Upload a pet photo before submitting.",
      );
    const cols =
      "name species breed city postal months sex size story health compat needs photos status deadline lat lon vaccinated sterilized house_trained mixed weight_kg energy rehome_reason requirements fee_cents".split(
        " ",
      );
    let petId: string;
    if (b.id) {
      const existing = await one(
        db,
        "select org,owner,status from pets where id=$1",
        [b.id],
      );
      // An administrator edits details in place, whatever the owner or status.
      if (b.asAdmin && existing) fields[13] = existing.status;
      if (existing?.org && !b.asAdmin) {
        const ok = await canStaff(db, id, existing.org, "can_manage_pets");
        requireValue(ok, "You do not have permission to edit this organization's listings.", 403);
      }
      const updated = await one(
        db,
        "update pets set " +
          cols.map((c, i) => c + "=$" + (i + 1)).join(",") +
          ", updated=now() where id=$" +
          (cols.length + 1) +
          (b.asAdmin
            ? " returning id"
            : " and manages(id) and status in ('draft','declined','changes_requested') returning id"),
        [...fields, b.id],
      );
      requireValue(
        updated,
        "Only drafts, declined, and changes-requested listings can be edited.",
      );
      petId = updated.id;
      if (b.asAdmin) {
        await audit(petId, "pet", "edited by administrator");
        if (existing.owner !== id)
          await notify(
            db,
            existing.owner,
            "An administrator updated your listing",
            "/dashboard?tab=Listings",
          );
      }
    } else {
      if (b.asAdmin) await elevate(db);
      const inserted = await one(
        db,
        "insert into pets(" +
          cols.join(",") +
          ",owner,org) values(" +
          Array.from({ length: cols.length + 2 }, (_, i) => "$" + (i + 1)).join(",") +
          ") returning id",
        [...fields, owner, b.org || null],
      );
      petId = inserted.id;
      if (b.asAdmin) await audit(petId, "pet", "added by administrator");
    }
    // Sync ordered photos into pet_media
    await db.query("delete from pet_media where pet=$1", [petId]);
    const photos = fields[12] as string[];
    for (let i = 0; i < photos.length; i++) {
      await db.query(
        "insert into pet_media(pet,url,position) values($1,$2,$3)",
        [petId, photos[i], i],
      );
    }
    // Publishing uses the normal approval, so records and new pet alerts are the same.
    if (b.asAdmin && !b.id && b.submit)
      await act(db, id, { action: "listingDecision", id: petId, decision: "approve" });
    return;
  }

  if (action === "listingStatus") {
    const existing = await one(
      db,
      `select p.id, p.org, p.status, p.archived_from, p.archived_by_moderator, o.status as org_status
       from pets p
       left join organizations o on o.id=p.org
       where p.id=$1 and manages(p.id)`,
      [b.id],
    );
    requireValue(existing, "Listing unavailable.", 404);
    if (existing.org) {
      const ok = await canStaff(db, id, existing.org, "can_manage_pets");
      requireValue(ok, "You do not have permission to manage listings for this organization.", 403);
    }
    const wantArchive = b.status === "archived";
    if (wantArchive) {
      requireValue(
        ["available", "draft", "declined", "changes_requested"].includes(existing.status),
        "Cannot archive listing from its current status.",
        409,
      );
      await db.query(
        "update pets set status='archived', archived_from=$2, archived_by_moderator=false, updated=now() where id=$1",
        [existing.id, existing.status],
      );
      await audit(existing.id, "pet", "status:archived");
      return;
    }
    requireValue(
      existing.status === "archived",
      "Only archived listings can be un-archived.",
      409,
    );
    requireValue(
      !existing.archived_by_moderator,
      "A moderator archived this listing. Contact support to restore it.",
      403,
    );
    const canRestoreAvailable =
      existing.archived_from === "available" &&
      (!existing.org || existing.org_status === "approved");
    const nextStatus = canRestoreAvailable ? "available" : "pending";
    await db.query(
      "update pets set status=$2, archived_from=null, updated=now() where id=$1",
      [existing.id, nextStatus],
    );
    await audit(existing.id, "pet", `status:${nextStatus}`);
    return;
  }

  if (action === "listingDecision") {
    await requireModerator();
    const rawDecision = b.decision
      ? str(b.decision)
      : b.approve
        ? "approve"
        : "decline";
    const decision = rawDecision === "reject" ? "decline" : rawDecision;
    const reason = str(b.reason, 1000);

    if (decision === "feature" || decision === "unfeature") {
      const p = await one(
        db,
        "update pets set featured=$2, updated=now() where id=$1 returning id",
        [b.id, decision === "feature"],
      );
      requireValue(p, "Listing not found.", 404);
      await audit(p.id, "pet", decision);
      return;
    }

    if (decision === "deadline") {
      const deadline = b.deadline ? new Date(b.deadline) : null;
      if (deadline) {
        requireValue(
          !Number.isNaN(deadline.getTime()) && deadline.getTime() > Date.now(),
          "Urgent deadline must be a valid future date.",
        );
      }
      const p = await one(
        db,
        "update pets set deadline=$2, updated=now() where id=$1 returning id",
        [b.id, deadline ? deadline.toISOString() : null],
      );
      requireValue(p, "Listing not found.", 404);
      await audit(p.id, "pet", deadline ? "deadline:" + deadline.toISOString() : "deadline:cleared");
      return;
    }

    const allowed =
      ALLOWED_LISTING_DECISIONS[
        decision as keyof typeof ALLOWED_LISTING_DECISIONS
      ];
    requireValue(allowed, "Invalid listing decision.");
    let from: readonly string[] = allowed;
    if (decision === "approve" && b.asAdmin) {
      // Administrators can also publish drafts and bring back archived listings.
      await requireAdmin();
      from = [...allowed, "draft", "archived"];
      requireValue(
        (await one(db, "select cardinality(photos) n from pets where id=$1", [b.id]))?.n,
        "Add a photo before publishing this listing.",
      );
    }

    const statusMap: Record<string, string> = {
      approve: "available",
      request_changes: "changes_requested",
      decline: "declined",
      suspend: "suspended",
      archive: "archived",
    };
    const nextStatus = statusMap[decision];
    if (
      b.decision &&
      ["changes_requested", "declined", "suspended", "archived"].includes(nextStatus)
    ) {
      requireValue(reason, "Please provide a reason for this moderation action.");
    }

    let p: any;
    if (decision === "approve") {
      p = await one(
        db,
        `update pets
         set status = case
           when status = 'suspended' and exists(select 1 from applications where pet = pets.id and status = 'accepted')
             then 'hold'
           when exists(select 1 from foster_placements where pet = pets.id and ended is null)
             then 'hold'
           else 'available'
         end,
         review_notes = $2,
         archived_from = null,
         archived_by_moderator = false,
         updated = now()
         where id = $1
           and status = any($3::text[])
           and (org is null or exists(select 1 from organizations where id = pets.org and status = 'approved'))
         returning *`,
        [b.id, reason, from],
      );
    } else if (decision === "archive") {
      p = await one(
        db,
        `update pets
         set archived_from = status,
             archived_by_moderator = true,
             status = 'archived',
             review_notes = $2,
             updated = now()
         where id = $1
           and status = any($3::text[])
         returning *`,
        [b.id, reason, allowed],
      );
    } else {
      p = await one(
        db,
        `update pets
         set status = $2,
             review_notes = $3,
             updated = now()
         where id = $1
           and status = any($4::text[])
         returning *`,
        [b.id, nextStatus, reason, allowed],
      );
    }

    if (!p) {
      const exists = await one(
        db,
        `select p.status, p.org, o.status as org_status
         from pets p
         left join organizations o on o.id=p.org
         where p.id=$1`,
        [b.id],
      );
      requireValue(exists, "Listing not found.", 404);
      if (
        decision === "approve" &&
        from.includes(exists.status) &&
        exists.org &&
        exists.org_status !== "approved"
      ) {
        throw new Problem(
          "Approve the organization first, or refresh the review queue.",
          400,
        );
      }
      throw new Problem(
        `This listing cannot be ${decision.replace("_", " ")}d from its current status.`,
        409,
      );
    }

    await notify(
      db,
      p.owner,
      `Listing review: ${p.status.replace("_", " ")}`,
      "/dashboard?tab=Listings",
    );
    await recordModeration(db, "pet", p.id, id, p.status, reason);
    await audit(p.id, "pet", `${p.status}${reason ? ": " + reason : ""}`);

    if (p.status === "available") {
      const { searches, places } = await privileged(db, async () => ({
        searches: (
          await db.query(
            `select s.* from searches s
             join accounts a on a.id=s.person
             where s.enabled and a.search_alerts and not a.suspended`,
          )
        ).rows,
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

  // Admin-only user management, settings, and email job retry
  if (action === "userRole") {
    await requireAdmin();
    const role = str(b.role);
    requireValue(["user", "moderator", "admin"].includes(role), "Invalid role.");
    requireValue(b.id !== id, "You cannot change your own role.", 409);
    const updated = await privileged(db, () =>
      one(
        db,
        "update accounts set role=$2, admin=($2='admin') where id=$1 returning id",
        [b.id, role],
      ),
    );
    requireValue(updated, "Account not found.", 404);
    await recordModeration(db, "account", b.id, id, `role:${role}`, str(b.reason));
    await audit(b.id, "account", `role:${role}`);
    return;
  }

  if (action === "userEdit") {
    await requireAdmin();
    const updated = await privileged(db, () =>
      one(
        db,
        "update accounts set display_name=$2,phone=$3,city=$4 where id=$1 returning id",
        [b.id, str(b.display_name, 120), str(b.phone, 40), str(b.city, 120)],
      ),
    );
    requireValue(updated, "Account not found.", 404);
    await audit(b.id, "account", "profile edited by administrator");
    return;
  }

  if (action === "storyEdit") {
    await requireAdmin();
    const updated = await one(
      db,
      "update stories set names=$2,quote=$3 where id=$1 returning id",
      [b.id, required(b.names).slice(0, 200), required(b.quote)],
    );
    requireValue(updated, "Story not found.", 404);
    await audit(b.id, "story", "edited by administrator");
    return;
  }

  if (action === "userSuspend") {
    await requireAdmin();
    requireValue(b.id !== id, "You cannot suspend your own account.", 409);
    const suspended = Boolean(b.suspended);
    const reason = str(b.reason, 1000);
    if (suspended) requireValue(reason, "Please provide a reason for suspending this account.");
    const updated = await privileged(db, () =>
      one(
        db,
        "update accounts set suspended=$2 where id=$1 returning id",
        [b.id, suspended],
      ),
    );
    requireValue(updated, "Account not found.", 404);
    await recordModeration(
      db,
      "account",
      b.id,
      id,
      suspended ? "suspended" : "restored",
      reason,
    );
    await audit(b.id, "account", `${suspended ? "suspended" : "restored"}${reason ? ": " + reason : ""}`);
    return;
  }

  if (action === "siteSettings") {
    await requireAdmin();
    if (b.shop_url !== undefined) {
      const url = str(b.shop_url, 500);
      if (url) {
        let valid = false;
        try {
          valid = new URL(url).protocol === "https:";
        } catch {
          valid = false;
        }
        requireValue(valid, "Shop URL must be empty or a valid https:// URL.");
      }
    }
    if (b.support_email !== undefined) {
      const email = str(b.support_email, 250);
      if (email) {
        requireValue(
          /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email),
          "Support email must be a valid email address.",
        );
      }
    }
    const allowedKeys = [
      "site_name",
      "shop_url",
      "support_email",
      "urgent_banner_enabled",
      "hero_title",
      "hero_subtitle",
      "announcement",
      ...Object.keys(pages).map((path) => "page:" + path),
    ];
    for (const key of allowedKeys) {
      if (b[key] !== undefined) {
        await db.query(
          `insert into site_settings(key,value,updated_by,updated_at)
           values($1,$2,$3,now())
           on conflict(key) do update set value=excluded.value, updated_by=excluded.updated_by, updated_at=now()`,
          [key, str(b[key], key.startsWith("page:") ? 20000 : 500), id],
        );
      }
    }
    await audit(id, "settings", "updated site settings");
    return;
  }

  if (action === "retryEmail") {
    await requireAdmin();
    const updated = await privileged(db, () =>
      one(
        db,
        "update outbox set status='queued', attempts=0, next_attempt=now(), last_error='', updated=now() where id=$1 and status='failed' returning id",
        [b.id],
      ),
    );
    requireValue(updated, "Only failed email jobs can be retried.", 409);
    await audit(b.id, "outbox", "requeued email job");
    return;
  }

  // Admin / Moderator adoption workflow sync action (audited)
  if (action === "adminAppAction") {
    await requireModerator();
    const op = str(b.op);
    const reason = required(b.reason);
    const appRow = await one(db, "select * from applications where id=$1", [
      b.id,
    ]);
    requireValue(appRow, "Application not found.", 404);
    await privileged(db, () =>
      db.query("select id from pets where id=$1 for update", [appRow.pet]),
    );
    const full = await one(
      db,
      "select a.*, p.status as pet_status, p.owner from applications a join pets p on p.id=a.pet where a.id=$1",
      [appRow.id],
    );
    requireValue(full, "Application unavailable.", 404);
    requireValue(
      full.status !== "completed",
      "Completed adoptions cannot be modified.",
      409,
    );

    if (op === "close_application") {
      await db.query(
        "update meetings set status='cancelled' where application=$1 and status in ('proposed','confirmed')",
        [full.id],
      );
      await db.query(
        "update applications set status='closed', meeting=null, details=null, updated=now() where id=$1",
        [full.id],
      );
      if (full.status === "accepted" && full.pet_status === "hold") {
        await db.query(
          "update pets set status='available', updated=now() where id=$1",
          [full.pet],
        );
      }
      await logEvent(db, full.id, id, "closed (admin)", reason);
      await notify(
        db,
        full.person,
        "Application closed by moderator",
        "/dashboard?tab=Applications#record-" + full.id,
      );
      await notify(
        db,
        full.owner,
        "Application closed by moderator",
        "/dashboard?tab=Applications#record-" + full.id,
      );
      await audit(full.id, "application", `admin:close_application: ${reason}`);
      return;
    }

    if (op === "cancel_meeting") {
      requireValue(
        ["meeting proposed", "meeting confirmed"].includes(full.status),
        "No active meeting to cancel.",
        409,
      );
      await db.query(
        "update meetings set status='cancelled' where application=$1 and status in ('proposed','confirmed')",
        [full.id],
      );
      await db.query(
        "update applications set status='reviewing', meeting=null, details=null, updated=now() where id=$1",
        [full.id],
      );
      await logEvent(db, full.id, id, "meeting cancelled (admin)", reason);
      await notify(
        db,
        full.person,
        "Meeting cancelled by moderator",
        "/dashboard?tab=Applications#record-" + full.id,
      );
      await notify(
        db,
        full.owner,
        "Meeting cancelled by moderator",
        "/dashboard?tab=Applications#record-" + full.id,
      );
      await audit(full.id, "application", `admin:cancel_meeting: ${reason}`);
      return;
    }

    if (op === "reopen_hold") {
      requireValue(
        full.pet_status === "hold" && full.status === "accepted",
        "Only an accepted application on a held pet can be reopened.",
        409,
      );
      await db.query(
        "update applications set status='reviewing', updated=now() where id=$1",
        [full.id],
      );
      await db.query(
        "update pets set status='available', updated=now() where id=$1",
        [full.pet],
      );
      await logEvent(db, full.id, id, "hold released (admin)", reason);
      await notify(
        db,
        full.person,
        "Pet hold released by moderator",
        "/dashboard?tab=Applications#record-" + full.id,
      );
      await notify(
        db,
        full.owner,
        "Pet hold released by moderator",
        "/dashboard?tab=Applications#record-" + full.id,
      );
      await audit(full.id, "application", `admin:reopen_hold: ${reason}`);
      return;
    }

    throw new Problem("Invalid admin application action.");
  }

  // Adoption workflow
  if (action === "apply") {
    const p = await one(
      db,
      `select p.*, o.status as org_status
       from pets p
       left join organizations o on o.id=p.org
       where p.id=$1`,
      [b.pet],
    );
    requireValue(p, "Pet unavailable.");
    let person = id;
    if (b.asAdmin) {
      await requireAdmin();
      person = await accountByEmail(db, b.applicant_email);
      requireValue(p.status === "available", "This pet is not available for applications.", 409);
      requireValue(
        p.owner !== person,
        "The pet’s caregiver cannot also be the applicant.",
        409,
      );
    }
    requireValue(
      !p.org || p.org_status === "approved",
      "This shelter is not currently accepting applications.",
      409,
    );
    await privileged(db, () =>
      db.query("select id from pets where id=$1 for update", [p.id]),
    );
    const applicantProfile = await privileged(db, () =>
      one(
        db,
        "select email, display_name, phone, city, housing, own_or_rent, other_pets from accounts where id=$1",
        [person],
      ),
    );
    const rawDetails =
      b.applicant_details && typeof b.applicant_details === "object"
        ? b.applicant_details
        : {};
    const detailsObj = {
      intent: str(rawDetails.intent || "adopt", 20),
      full_name: str(rawDetails.full_name || applicantProfile?.display_name || "", 120),
      email: str(applicantProfile?.email || "", 200),
      phone: str(rawDetails.phone || applicantProfile?.phone || "", 40),
      city: str(rawDetails.city || applicantProfile?.city || "", 120),
      housing: str(rawDetails.housing || applicantProfile?.housing || "", 80),
      own_or_rent: str(rawDetails.own_or_rent || applicantProfile?.own_or_rent || "", 40),
      other_pets: str(rawDetails.other_pets || applicantProfile?.other_pets || "", 200),
    };
    if (!b.asAdmin) {
      // Sync applicant's submitted profile details back to their account & active DB sessions
      // so every future adoption/foster application across the site is pre-filled automatically.
      await privileged(db, async () => {
        await db.query(
          `update accounts set
            display_name = case when $2 <> '' then $2 else display_name end,
            phone = case when $3 <> '' then $3 else phone end,
            housing = case when $4 <> '' then $4 else housing end,
            own_or_rent = case when $5 <> '' then $5 else own_or_rent end,
            other_pets = case when $6 <> '' then $6 else other_pets end
           where id = $1`,
          [
            person,
            detailsObj.full_name,
            detailsObj.phone,
            detailsObj.housing,
            detailsObj.own_or_rent,
            detailsObj.other_pets,
          ],
        );
        await db.query(
          `update user_sessions set
            display_name = case when $2 <> '' then $2 else display_name end,
            phone = case when $3 <> '' then $3 else phone end,
            last_seen_at = now()
           where account_id = $1 and revoked_at is null`,
          [person, detailsObj.full_name, detailsObj.phone],
        );
      });
    }
    if (b.asAdmin) await elevate(db);
    const submitted = await one(
      db,
      "insert into applications(pet,person,message,applicant_details) values($1,$2,$3,$4::jsonb) returning id",
      [p.id, person, required(b.message), JSON.stringify(detailsObj)],
    );
    await logEvent(
      db,
      submitted.id,
      id,
      b.asAdmin ? "submitted (by administrator)" : "submitted",
      str(b.message, 500),
    );
    if (b.asAdmin) {
      await audit(submitted.id, "application", "added by administrator");
      await notify(
        db,
        person,
        "An administrator started an adoption application for you",
        "/dashboard?tab=Applications#record-" + submitted.id,
      );
    }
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
    "select a.*,manages(pet) caregiver,p.status pet_status,p.owner,p.org from applications a join pets p on p.id=a.pet where a.id=$1",
    [app.id],
  );
  const mine = a.person === id;
  let caregiverPerm = Boolean(a.caregiver);
  if (caregiverPerm && a.org) {
    caregiverPerm = await canStaff(db, id, a.org, "can_manage_apps");
  }

  // Administrators can record any step for either party, for example after a phone call.
  // They can never accept the agreement in someone's name. A signed paper copy can be
  // attached at handover instead.
  const isAdmin = Boolean((await one(db, "select is_admin() ok"))?.ok);
  const forApplicant =
    isAdmin && !mine && ["respond", "confirm", "withdraw"].includes(action);
  const override = isAdmin && !mine && (!a.caregiver || !caregiverPerm || forApplicant);
  if (override) caregiverPerm = true;
  const applicant = mine || forApplicant;

  const changes: Record<string, [boolean, string[], string]> = {
    requestInfo: [
      caregiverPerm,
      ["submitted", "reviewing", "shortlisted"],
      "info requested",
    ],
    shortlist: [caregiverPerm, ["submitted", "reviewing"], "shortlisted"],
    homeCheck: [caregiverPerm, ["meeting confirmed"], "home verification"],
    respond: [applicant, ["info requested"], "reviewing"],
    meeting: [
      caregiverPerm,
      [
        "submitted",
        "reviewing",
        "shortlisted",
        "meeting proposed",
        "meeting confirmed",
      ],
      "meeting proposed",
    ],
    cancelMeeting: [
      caregiverPerm || mine,
      ["meeting proposed", "meeting confirmed"],
      "reviewing",
    ],
    confirm: [applicant, ["meeting proposed"], "meeting confirmed"],
    accept: [
      caregiverPerm,
      ["meeting confirmed", "home verification"],
      "accepted",
    ],
    decline: [
      caregiverPerm,
      [
        "submitted",
        "shortlisted",
        "home verification",
        "reviewing",
        "info requested",
        "meeting proposed",
        "meeting confirmed",
      ],
      "declined",
    ],
    handover: [caregiverPerm, ["accepted"], "completed"],
    withdraw: [
      applicant,
      [
        "submitted",
        "shortlisted",
        "home verification",
        "reviewing",
        "info requested",
        "meeting proposed",
        "meeting confirmed",
        "accepted",
      ],
      "withdrawn",
    ],
    reopen: [caregiverPerm, ["withdrawn"], "closed"],
  };
  const change = changes[action];
  requireValue(
    change?.[0] && change[1].includes(a.status),
    "This action is unavailable.",
    409,
  );
  // Row-level policies only admit the two parties, so the approved override steps past them.
  if (override) await elevate(db);

  if (action === "meeting") {
    requireValue(
      Date.parse(b.meeting) > Date.now(),
      "Choose a future meeting time.",
    );
    const details = required(b.details);
    await db.query(
      "update meetings set status='rescheduled' where application=$1 and status in ('proposed','confirmed')",
      [a.id],
    );
    await db.query(
      "insert into meetings(application,proposed_by,scheduled_for,details,status) values($1,$2,$3,$4,'proposed')",
      [a.id, id, b.meeting, details],
    );
    await db.query(
      "update applications set meeting=$2,details=$3 where id=$1",
      [a.id, b.meeting, details],
    );
  }
  if (action === "cancelMeeting" || action === "decline") {
    await db.query(
      "update meetings set status='cancelled' where application=$1 and status in ('proposed','confirmed')",
      [a.id],
    );
    await db.query(
      "update applications set meeting=null, details=null where id=$1",
      [a.id],
    );
  }
  if (action === "confirm") {
    await db.query(
      "update meetings set status='confirmed' where id=(select id from meetings where application=$1 and status='proposed' order by created desc limit 1)",
      [a.id],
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
    await db.query("update pets set status='hold', updated=now() where id=$1", [
      a.pet,
    ]);
    await ensureAgreement(db, a, true);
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
    await db.query(
      "update pets set status='available', updated=now() where id=$1",
      [a.pet],
    );
  }
  if (action === "handover") {
    requireValue(
      a.pet_status === "hold",
      "Pet must be on hold before completing handover.",
      409,
    );
    const signed = await one(
      db,
      "select 1 from agreements where application=$1 and adopter_accepted_at is not null and caregiver_accepted_at is not null",
      [a.id],
    );
    const paper = isAdmin && !mine && Boolean(b.paper);
    if (paper)
      requireValue(b.agreement, "Attach the signed paper agreement.");
    requireValue(
      signed || paper,
      "Both the applicant and the caregiver must accept the agreement before handover.",
      409,
    );
    if (!signed)
      await audit(a.id, "application", "handover used a signed paper agreement");
  }
  const fostering = a.applicant_details?.intent === "foster";
  if (action === "handover" && fostering) {
    // Fostering is temporary: the pet stays on hold and keeps its other applications.
    await db.query(
      "insert into foster_placements(application,pet,person) values($1,$2,$3)",
      [a.id, a.pet, a.person],
    );
    await db.query("update applications set agreement=$2 where id=$1", [
      a.id,
      b.agreement || null,
    ]);
  }
  if (action === "handover" && !fostering) {
    await scheduleFollowups(db, a);
    await db.query(
      "update pets set status='adopted', updated=now() where id=$1",
      [a.pet],
    );
    await db.query("update applications set agreement=$2 where id=$1", [
      a.id,
      b.agreement || null,
    ]);
    await db.query(
      `insert into adoption_records(pet,application,adopter,caregiver,agreement,completed_by)
       values($1,$2,$3,$4,$5,$6)
       on conflict(pet) do nothing`,
      [a.pet, a.id, a.person, a.owner, b.agreement || null, id],
    );
    const others = await db.query(
      "update applications set status='closed' where pet=$1 and id<>$2 and status not in ('closed','withdrawn') returning person,id",
      [a.pet, a.id],
    );
    for (const o of others.rows) {
      await logEvent(db, o.id, id, "closed", "Pet adopted by another applicant");
      await notify(
        db,
        o.person,
        "Application closed",
        "/dashboard?tab=Applications#record-" + o.id,
      );
    }
  }
  await db.query("update applications set status=$2, updated=now() where id=$1", [
    a.id,
    change[2],
  ]);
  await logEvent(
    db,
    a.id,
    id,
    change[2],
    str(b.reply || b.details || b.reason || "", 500),
  );
  await notify(
    db,
    mine ? a.owner : a.person,
    "Adoption update: " + change[2],
    "/dashboard?tab=Applications#record-" + a.id,
  );
  if (override)
    await notify(
      db,
      a.owner,
      "An administrator updated an application: " + change[2],
      "/dashboard?tab=Applications#record-" + a.id,
    );
  await audit(
    a.id,
    "application",
    change[2] + (override ? " (by administrator)" : ""),
  );
}
