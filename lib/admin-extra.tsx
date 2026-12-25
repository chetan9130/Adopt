"use client";
import { useState } from "react";
import { formData } from "./client";
import { pages } from "./content";
import { buildReport, csv, Period } from "./admin-report";

const PERIODS: [Period, string][] = [
  [7, "7 days"],
  [30, "30 days"],
  [90, "90 days"],
  [365, "12 months"],
  [0, "All time"],
];

function save(name: string, rows: any[][]) {
  const url = URL.createObjectURL(new Blob([csv(rows)], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = `${name}-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

function Columns({ title, points }: { title: string; points: { label: string; value: number }[] }) {
  const max = Math.max(...points.map((p) => p.value));
  const total = points.reduce((s, p) => s + p.value, 0);
  return (
    <figure className="adminCard reportChart">
      <figcaption>
        <b>{title}</b> <span>{total} in total</span>
      </figcaption>
      {max === 0 ? (
        <p className="adminEmpty">None in this period.</p>
      ) : (
        <>
          <div className="reportPlot">
            <small className="reportMax">{max}</small>
            {points.map((p, i) => (
              <div key={i} className="reportSlot" tabIndex={0} aria-label={`${p.label}: ${p.value}`}>
                <i style={{ height: (p.value / max) * 100 + "%" }} />
                <span role="tooltip">
                  {p.label}: <b>{p.value}</b>
                </span>
              </div>
            ))}
          </div>
          <div className="reportAxis">
            <small>{points[0].label}</small>
            {points.length > 1 && <small>{points[points.length - 1].label}</small>}
          </div>
        </>
      )}
    </figure>
  );
}

function Bars({ title, note, rows }: { title: string; note: string; rows: { label: string; value: number }[] }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <section className="adminCard">
      <div className="adminCardHead">
        <h2>{title}</h2>
        <small>{note}</small>
      </div>
      {rows.length ? (
        <dl className="reportBars">
          {rows.map((r) => (
            <div key={r.label}>
              <dt>{r.label}</dt>
              <dd>
                <i style={{ width: `calc((100% - 44px) * ${r.value / max})` }} />
                {r.value}
              </dd>
            </div>
          ))}
        </dl>
      ) : (
        <p className="adminEmpty">Nothing to show yet.</p>
      )}
    </section>
  );
}

export function AnalyticsReport({ data, open }: { data: any; open: (slug: string) => void }) {
  const [days, setDays] = useState<Period>(30);
  const r = buildReport(data, days);
  const name = PERIODS.find(([d]) => d === days)![1];
  const change = (t: { now: number; before: number | null }) =>
    t.before === null ? "Since launch" : `${t.before} in the previous ${name}`;
  const rate = r.successRate === null ? "No data" : Math.round(r.successRate * 100) + "%";
  const time = (n: number | null) =>
    n === null ? "No data" : n < 1 ? "Under 1 day" : Math.round(n) + (Math.round(n) === 1 ? " day" : " days");
  const tiles = [
    ["New listings", r.totals.listings.now, change(r.totals.listings)],
    ["Applications", r.totals.applications.now, change(r.totals.applications)],
    ["Adoptions", r.totals.adoptions.now, change(r.totals.adoptions)],
    ["New accounts", r.totals.accounts.now, change(r.totals.accounts)],
    ["Applications that led to adoption", rate, `${r.successful} of ${r.adoptApplications} sent in this period`],
    ["Typical time from application to adoption", time(r.daysToAdopt), "Median"],
    ["Typical time from listing to adoption", time(r.daysListed), "Median"],
    ["Foster placements started", r.fosters, `${r.activeFosters} active now`],
  ];
  return (
    <div className="adminSectionStack report">
      <div className="adminToolbar noPrint">
        <div className="adminSegTabs" role="group" aria-label="Report period">
          {PERIODS.map(([d, l]) => (
            <button key={d} type="button" aria-pressed={d === days} className={"adminSegBtn " + (d === days ? "active" : "")} onClick={() => setDays(d)}>
              {l}
            </button>
          ))}
        </div>
        <div className="adminActionBar">
          <button type="button" className="adminBtn primary" onClick={() => window.print()}>
            Print or save as PDF
          </button>
          <button
            type="button"
            className="adminBtn"
            onClick={() =>
              save("adoption-report", [
                ["Report period", name],
                ["Created", new Date().toLocaleString()],
                [],
                ["Measure", "Value", "Note"],
                ...tiles,
                [],
                ["Date", "New listings", "Applications", "Adoptions"],
                ...r.trend.map((t) => [t.label, t.listings, t.applications, t.adoptions]),
                [],
                ["Organization", "Status", "Available pets", "Applications", "Adoptions"],
                ...r.organizations.map((o: any) => [o.name, o.status, o.available, o.applications, o.adoptions]),
              ])
            }
          >
            Report CSV
          </button>
          <button
            type="button"
            className="adminBtn"
            onClick={() =>
              save("listings", [
                ["Name", "Species", "Breed", "City", "Status", "Organization", "Owner email", "Listed", "Demo"],
                ...data.pets.map((p: any) => [p.name, p.species, p.breed, p.city, p.status, p.org_name || "Private owner", p.owner_email, p.created, p.demo ? "Yes" : "No"]),
              ])
            }
          >
            Listings CSV
          </button>
          <button
            type="button"
            className="adminBtn"
            onClick={() =>
              save("applications", [
                ["Pet", "Type", "Status", "Applicant email", "Caregiver email", "Submitted", "Updated"],
                ...data.applications.map((a: any) => [a.pet_name, a.applicant_details?.intent || "adopt", a.status, a.applicant_email, a.caregiver_email, a.created, a.updated]),
              ])
            }
          >
            Applications CSV
          </button>
        </div>
      </div>
      <p className="reportNote">
        {name === "All time" ? "All time" : "Last " + name}, up to {new Date().toLocaleString()}.
        {r.demoListings > 0 && ` Includes ${r.demoListings} demo ${r.demoListings === 1 ? "listing" : "listings"}.`}
      </p>
      <section className="adminKpiGrid" aria-label="Key figures">
        {tiles.map(([label, value, note]) => (
          <div className="adminKpiCard" key={label}>
            <span className="adminKpiLabel">{label}</span>
            <strong className="adminKpiValue">{value}</strong>
            <span className="adminKpiHint">{note}</span>
          </div>
        ))}
      </section>
      <section className="adminCard">
        <div className="adminCardHead">
          <h2>Needs attention</h2>
          <small>Right now</small>
        </div>
        {r.attention.every(([, n]) => !n) && <p className="adminEmpty">Nothing is waiting for you.</p>}
        {r.attention
          .filter(([, n]) => n)
          .map(([label, n, late, slug]) => (
            <div className="adminQueueRow" key={label}>
              <span>
                <b>{n}</b> {label.toLowerCase()}
                {late > 0 && `, ${late} for more than 3 days`}
              </span>
              <button type="button" className="adminBtn noPrint" onClick={() => open(slug)}>
                Open
              </button>
            </div>
          ))}
      </section>
      <div className="reportCharts">
        <Columns title="New listings" points={r.trend.map((t) => ({ label: t.label, value: t.listings }))} />
        <Columns title="Applications" points={r.trend.map((t) => ({ label: t.label, value: t.applications }))} />
        <Columns title="Adoptions" points={r.trend.map((t) => ({ label: t.label, value: t.adoptions }))} />
      </div>
      <details className="adminCard">
        <summary>View these figures as a table</summary>
        <div className="scrollX">
          <table className="adminTable">
            <thead>
              <tr>
                <th>Date</th>
                <th>New listings</th>
                <th>Applications</th>
                <th>Adoptions</th>
              </tr>
            </thead>
            <tbody>
              {r.trend.map((t, i) => (
                <tr key={i}>
                  <td>{t.label}</td>
                  <td>{t.listings}</td>
                  <td>{t.applications}</td>
                  <td>{t.adoptions}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
      <div className="adminTwoCol">
        <Bars title="Listings by status" note="All listings, right now" rows={r.statuses} />
        <Bars title="Applications by status" note="Sent in this period" rows={r.applicationStatuses} />
        <Bars title="Available pets by type" note="Right now" rows={r.species} />
        <Bars title="Available pets by city" note="Top 8, right now" rows={r.cities} />
      </div>
      <section className="adminCard adminTableWrap">
        <div className="adminCardHead">
          <h2>Shelters &amp; rescues</h2>
          <small>Applications and adoptions in this period</small>
        </div>
        <table className="adminTable">
          <thead>
            <tr>
              <th>Organization</th>
              <th>Status</th>
              <th>Available pets</th>
              <th>Applications</th>
              <th>Adoptions</th>
            </tr>
          </thead>
          <tbody>
            {r.organizations.map((o: any, i: number) => (
              <tr key={i}>
                <td>{o.name}</td>
                <td>{o.status}</td>
                <td>{o.available}</td>
                <td>{o.applications}</td>
                <td>{o.adoptions}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  );
}

/** Edits homepage wording and the text of every information page. */
export function WebsiteText({ settings, action, edit, setEdit }: { settings: any; action: any; edit: string; setEdit: (p: string) => void }) {
  const page = pages[edit] ? edit : "";
  return (
    <div className="adminSectionStack">
      <form
        className="adminCard formGrid"
        onSubmit={(e) => {
          e.preventDefault();
          action({ action: "siteSettings", ...formData(e.currentTarget) }, "Homepage text saved.");
        }}
      >
        <div className="adminCardHead">
          <h2>Homepage and announcement</h2>
          <small>Leave a field empty to use the standard text</small>
        </div>
        <label>
          Homepage heading
          <input name="hero_title" maxLength={120} placeholder="Every Pet Deserves a Home" defaultValue={settings.hero_title || ""} />
        </label>
        <label>
          Homepage subheading
          <input name="hero_subtitle" maxLength={200} placeholder="Help shelter pets get adopted before it's too late." defaultValue={settings.hero_subtitle || ""} />
        </label>
        <label>
          Announcement at the top of every page
          <input name="announcement" maxLength={200} defaultValue={settings.announcement || ""} />
        </label>
        <button className="adminBtn primary">Save homepage text</button>
      </form>
      <section className="adminCard formGrid">
        <div className="adminCardHead">
          <h2>Information pages</h2>
        </div>
        <label>
          Page
          <select value={page} onChange={(e) => setEdit(e.target.value)}>
            <option value="">Choose a page…</option>
            {Object.entries(pages).map(([path, [title]]) => (
              <option key={path} value={path}>
                {title}
                {settings["page:" + path] ? " (edited)" : ""}
              </option>
            ))}
          </select>
        </label>
        {page && (
          <form
            key={page + (settings["page:" + page] || "")}
            className="formGrid"
            onSubmit={(e) => {
              e.preventDefault();
              action({ action: "siteSettings", ["page:" + page]: formData(e.currentTarget).body }, "Page saved.");
            }}
          >
            <label>
              Page text
              <textarea name="body" rows={18} required maxLength={20000} defaultValue={settings["page:" + page] || pages[page][2]} />
              <small>Start a line with ## for a heading or - for a list. Links: [text](/page)</small>
            </label>
            <div className="adminActionBar">
              <button className="adminBtn primary">Save page</button>
              {settings["page:" + page] && (
                <button
                  type="button"
                  className="adminBtn"
                  onClick={() => action({ action: "siteSettings", ["page:" + page]: "" }, "Standard text restored.")}
                >
                  Restore standard text
                </button>
              )}
              <a className="adminLinkBtn" href={page}>
                View page
              </a>
            </div>
          </form>
        )}
      </section>
    </div>
  );
}

/** Small edit form used for shelters, stories and accounts. */
/** Starts an adoption or foster application for someone who applied in person or by phone. */
export function AddApplication({ pets, action, done }: { pets: any[]; action: (body: any, success: string) => Promise<boolean>; done: () => void }) {
  const [busy, setBusy] = useState(false);
  return (
    <form
      className="panel formGrid"
      onSubmit={async (e) => {
        e.preventDefault();
        const { pet, applicant_email, message, ...applicant_details } = formData(e.currentTarget);
        setBusy(true);
        const ok = await action({ action: "apply", asAdmin: true, pet, applicant_email, message, applicant_details }, "Application added.");
        setBusy(false);
        if (ok) done();
      }}
    >
      <h2>Add an application</h2>
      <p>The applicant needs an account on this site. They are told about the application.</p>
      <label>
        Pet
        <select name="pet" required defaultValue="">
          <option value="" disabled>
            Select…
          </option>
          {pets.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name} · {p.breed} · {p.org_name || "Private owner"}
            </option>
          ))}
        </select>
      </label>
      <label>
        Adopt or foster
        <select name="intent">
          <option value="adopt">Adopt</option>
          <option value="foster">Foster</option>
        </select>
      </label>
      <label>
        Applicant’s account email
        <input name="applicant_email" type="email" required />
      </label>
      <label>
        Applicant’s full name
        <input name="full_name" required />
      </label>
      <label>
        Phone
        <input name="phone" />
      </label>
      <label>
        Other pets or children at home
        <input name="other_pets" />
      </label>
      <label>
        About their home and experience
        <textarea name="message" required />
      </label>
      <div className="actions">
        <button className="red" disabled={busy}>
          {busy ? "Saving…" : "Add application"}
        </button>
        <button type="button" onClick={done}>
          Cancel
        </button>
      </div>
    </form>
  );
}

export function QuickEdit({ label, fields, send }: { label: string; fields: [string, string, any, boolean?][]; send: (v: Record<string, string>) => Promise<boolean> }) {
  const [open, setOpen] = useState(false);
  if (!open)
    return (
      <button type="button" className="adminBtn" onClick={() => setOpen(true)}>
        {label}
      </button>
    );
  return (
    <form
      className="formGrid quickEdit"
      onSubmit={async (e) => {
        e.preventDefault();
        if (await send(formData(e.currentTarget))) setOpen(false);
      }}
    >
      {fields.map(([name, title, value, long]) => (
        <label key={name}>
          {title}
          {long ? <textarea name={name} defaultValue={value || ""} /> : <input name={name} defaultValue={value || ""} />}
        </label>
      ))}
      <div className="adminActionBar">
        <button className="adminBtn primary">Save</button>
        <button type="button" className="adminBtn" onClick={() => setOpen(false)}>
          Cancel
        </button>
      </div>
    </form>
  );
}
