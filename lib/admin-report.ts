const DAY = 86400000;
export type Period = 7 | 30 | 90 | 365 | 0;

const median = (n: number[]) => {
  if (!n.length) return null;
  const s = [...n].sort((a, b) => a - b),
    m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};
const tally = (rows: any[], key: (r: any) => string) => {
  const m = new Map<string, number>();
  for (const r of rows) m.set(key(r) || "Not given", (m.get(key(r) || "Not given") || 0) + 1);
  return [...m].map(([label, value]) => ({ label, value })).sort((a, b) => b.value - a.value);
};

/** Figures for one period, from the records the admin panel already loads. 0 means all time. */
export function buildReport(data: any, days: Period, now = Date.now()) {
  const start = days ? now - days * DAY : 0;
  const inPeriod = (d: string) => Date.parse(d) >= start && Date.parse(d) <= now;
  const prior = (d: string) => days > 0 && Date.parse(d) >= start - days * DAY && Date.parse(d) < start;
  const petById = new Map<string, any>(data.pets.map((p: any) => [p.id, p]));
  const appById = new Map<string, any>(data.applications.map((a: any) => [a.id, a]));
  const adopted = new Set(data.adoptions.map((a: any) => a.application));
  const count = (rows: any[], field: string) => ({
    now: rows.filter((r) => inPeriod(r[field])).length,
    before: days ? rows.filter((r) => prior(r[field])).length : null,
  });
  const apps = data.applications.filter((a: any) => inPeriod(a.created));
  const adoptions = data.adoptions.filter((a: any) => inPeriod(a.completed_at));
  const adoptApps = apps.filter((a: any) => a.applicant_details?.intent !== "foster");
  const successful = adoptApps.filter((a: any) => adopted.has(a.id)).length;

  // Daily columns up to a month, weekly up to a quarter, then monthly.
  const dates = [
    ...data.applications.map((a: any) => a.created),
    ...data.adoptions.map((a: any) => a.completed_at),
    ...data.pets.map((p: any) => p.created),
  ].map((d) => Date.parse(d));
  const from = days ? start : Math.min(now, ...dates);
  const span = now - from;
  const buckets: { from: number; to: number; label: string }[] = [];
  if (span > 92 * DAY) {
    const d = new Date(from);
    for (let y = d.getFullYear(), m = d.getMonth(); ; m++) {
      const a = new Date(y, m, 1),
        b = new Date(y, m + 1, 1);
      if (a.getTime() > now) break;
      buckets.push({
        from: Math.max(from, a.getTime()),
        to: b.getTime(),
        label: a.toLocaleDateString("en", { month: "short", year: "numeric" }),
      });
    }
  } else {
    const size = span > 31 * DAY ? 7 * DAY : DAY;
    const n = Math.max(1, Math.ceil(span / size));
    for (let i = n - 1; i >= 0; i--) {
      const to = now - i * size;
      buckets.push({
        from: to - size,
        to,
        label: new Date(size === DAY ? to : to - size + DAY).toLocaleDateString("en", { month: "short", day: "numeric" }),
      });
    }
  }
  const last = buckets.length - 1;
  const trend = buckets.map((b, i) => {
    const within = (d: string) => {
      const t = Date.parse(d);
      return inPeriod(d) && (t > b.from || i === 0) && (t <= b.to || i === last) && !(i > 0 && t <= buckets[i - 1].to);
    };
    return {
      label: b.label,
      listings: data.pets.filter((p: any) => within(p.created)).length,
      applications: apps.filter((a: any) => within(a.created)).length,
      adoptions: adoptions.filter((a: any) => within(a.completed_at)).length,
    };
  });
  const live = data.pets.filter((p: any) => p.status === "available");
  const waiting = (rows: any[], field: string) =>
    rows.filter((r) => now - Date.parse(r[field]) > 3 * DAY).length;
  return {
    days,
    demoListings: data.pets.filter((p: any) => p.demo).length,
    totals: {
      listings: count(data.pets, "created"),
      applications: count(data.applications, "created"),
      adoptions: count(data.adoptions, "completed_at"),
      accounts: count(data.users, "created"),
    },
    successRate: adoptApps.length ? successful / adoptApps.length : null,
    adoptApplications: adoptApps.length,
    successful,
    fosters: (data.fosters || []).filter((f: any) => inPeriod(f.started)).length,
    activeFosters: (data.fosters || []).filter((f: any) => !f.ended).length,
    daysToAdopt: median(
      adoptions
        .filter((a: any) => appById.has(a.application))
        .map((a: any) => (Date.parse(a.completed_at) - Date.parse(appById.get(a.application).created)) / DAY),
    ),
    daysListed: median(
      adoptions
        .filter((a: any) => petById.has(a.pet))
        .map((a: any) => (Date.parse(a.completed_at) - Date.parse(petById.get(a.pet).created)) / DAY),
    ),
    trend,
    statuses: tally(data.pets, (p) => p.status.replace("_", " ")),
    species: tally(live, (p) => p.species),
    cities: tally(live, (p) => p.city).slice(0, 8),
    applicationStatuses: tally(apps, (a) => a.status),
    organizations: data.organizations.map((o: any) => {
      const own = new Set(data.pets.filter((p: any) => p.org === o.id).map((p: any) => p.id));
      return {
        name: o.name,
        status: o.status,
        available: live.filter((p: any) => own.has(p.id)).length,
        applications: apps.filter((a: any) => own.has(a.pet)).length,
        adoptions: adoptions.filter((a: any) => own.has(a.pet)).length,
      };
    }),
    attention: [
      ["Listings waiting for review", data.counts.pendingPets, waiting(data.pets.filter((p: any) => p.status === "pending"), "updated"), "listings"],
      ["Shelters waiting for review", data.counts.pendingOrgs, waiting(data.organizations.filter((o: any) => o.status === "pending"), "created"), "shelters"],
      ["Open listing reports", data.counts.openReports, waiting(data.reports.filter((r: any) => r.status === "open"), "created"), "reports"],
      ["Unanswered contact messages", data.counts.openContacts, waiting(data.contacts.filter((m: any) => !m.handled), "created"), "contact"],
      ["Applications not yet reviewed", data.appCounts.submitted, waiting(data.applications.filter((a: any) => a.status === "submitted"), "created"), "applications"],
      ["Failed emails", data.counts.failedEmails, 0, "email"],
    ] as [string, number, number, string][],
  };
}

/** Spreadsheet-safe CSV: cells that look like formulas are stored as text. */
export function csv(rows: any[][]) {
  return (
    "\ufeff" +
    rows
      .map((r) =>
        r
          .map((v) => {
            let s = v == null ? "" : String(v);
            if (typeof v !== "number" && /^[=+\-@\t\r]/.test(s)) s = "'" + s;
            return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
          })
          .join(","),
      )
      .join("\r\n")
  );
}
