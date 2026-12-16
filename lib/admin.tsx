"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { api, download, formData, headers } from "./client";

type ModuleKey =
  | "Overview"
  | "Pet listings"
  | "Shelters & rescues"
  | "Users"
  | "Applications & adoptions"
  | "Reports"
  | "Homepage & content"
  | "Notification delivery"
  | "Settings & audit logs";

const MODULES: ModuleKey[] = [
  "Overview",
  "Pet listings",
  "Shelters & rescues",
  "Users",
  "Applications & adoptions",
  "Reports",
  "Homepage & content",
  "Notification delivery",
  "Settings & audit logs",
];

export function AdminDashboard({
  version,
  action,
  message,
  onReload,
}: {
  version: number;
  action: (body: any, success: string) => Promise<boolean>;
  message: (msg: string) => void;
  onReload: () => void;
}) {
  const [data, setData] = useState<any>(null);
  const [error, setError] = useState("");
  const [mod, setMod] = useState<ModuleKey>("Overview");

  // Filters
  const [petQuery, setPetQuery] = useState("");
  const [petStatus, setPetStatus] = useState("");
  const [petSpecies, setPetSpecies] = useState("");
  const [orgStatus, setOrgStatus] = useState("");
  const [userQuery, setUserQuery] = useState("");
  const [reportFilter, setReportFilter] = useState("open");
  const [auditQuery, setAuditQuery] = useState("");

  // Moderation confirmation dialog state
  const [pendingAction, setPendingAction] = useState<{
    title: string;
    payload: Record<string, any>;
    success: string;
    requireReason?: boolean;
  } | null>(null);
  const [reason, setReason] = useState("");
  const [notes, setNotes] = useState("");

  useEffect(() => {
    let alive = true;
    api(undefined, "admin")
      .then((d) => {
        if (alive) {
          setData(d);
          setError("");
        }
      })
      .catch((e) => alive && setError(e.message));
    return () => {
      alive = false;
    };
  }, [version]);

  if (error) {
    return (
      <main className="wrap inside">
        <h1>Admin dashboard</h1>
        <p className="empty">{error}</p>
        <Link href="/dashboard">Back to my dashboard</Link>
      </main>
    );
  }

  if (!data) {
    return <main className="wrap inside">Loading admin dashboard…</main>;
  }

  const isAdmin = Boolean(
    data.currentUser?.admin || data.currentUser?.role === "admin",
  );
  const c = data.counts;

  const confirmAndRun = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pendingAction) return;
    const payload = {
      ...pendingAction.payload,
      ...(reason ? { reason } : {}),
      ...(notes ? { notes } : {}),
    };
    const ok = await action(payload, pendingAction.success);
    if (ok) {
      setPendingAction(null);
      setReason("");
      setNotes("");
    }
  };

  const filteredPets = data.pets.filter((p: any) => {
    if (petStatus && p.status !== petStatus) return false;
    if (petSpecies && p.species !== petSpecies) return false;
    if (petQuery) {
      const q = petQuery.toLowerCase();
      const hay = `${p.name} ${p.breed} ${p.city} ${p.owner_email || ""} ${p.org_name || ""}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const filteredOrgs = data.organizations.filter((o: any) =>
    orgStatus ? o.status === orgStatus : true,
  );

  const filteredUsers = data.users.filter((u: any) => {
    if (!userQuery) return true;
    const q = userQuery.toLowerCase();
    return `${u.email} ${u.display_name || ""} ${u.role}`.toLowerCase().includes(q);
  });

  const filteredReports = data.reports.filter((r: any) =>
    reportFilter ? r.status === reportFilter : true,
  );

  const filteredAudit = data.audit.filter((a: any) => {
    if (!auditQuery) return true;
    const q = auditQuery.toLowerCase();
    return `${a.actor_email || ""} ${a.action || ""} ${a.target_type || ""} ${a.details || ""} ${a.record || ""}`
      .toLowerCase()
      .includes(q);
  });

  return (
    <main className="wrap inside">
      <div className="resultHead">
        <div>
          <small className="crumb">
            {data.currentUser.email} · {isAdmin ? "Administrator" : "Moderator"}
          </small>
          <h1>Admin dashboard</h1>
        </div>
        <Link href="/dashboard">User dashboard</Link>
      </div>

      <nav className="tabs" aria-label="Admin sections">
        {MODULES.map((m) => (
          <button
            key={m}
            type="button"
            className={mod === m ? "active" : ""}
            onClick={() => setMod(m)}
          >
            {m}
          </button>
        ))}
      </nav>

      {pendingAction && (
        <form className="panel formGrid" onSubmit={confirmAndRun}>
          <h2>Confirm: {pendingAction.title}</h2>
          <label>
            Moderation reason {pendingAction.requireReason ? "(required)" : "(optional)"}
            <textarea
              required={pendingAction.requireReason}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Explain why this action is being taken…"
            />
          </label>
          {pendingAction.payload.action === "reportDecision" && (
            <label>
              Private moderator notes (optional)
              <textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Internal notes for moderators…"
              />
            </label>
          )}
          <div className="actions">
            <button className="red">Confirm action</button>
            <button
              type="button"
              onClick={() => {
                setPendingAction(null);
                setReason("");
                setNotes("");
              }}
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {mod === "Overview" && (
        <section>
          <div className="metrics">
            <button
              type="button"
              onClick={() => {
                setPetStatus("available");
                setMod("Pet listings");
              }}
            >
              <b>{c.availablePets}</b>
              Available pets
            </button>
            <button
              type="button"
              onClick={() => {
                setPetStatus("pending");
                setMod("Pet listings");
              }}
            >
              <b>{c.pendingPets}</b>
              Pending pet reviews
            </button>
            <button
              type="button"
              onClick={() => {
                setOrgStatus("pending");
                setMod("Shelters & rescues");
              }}
            >
              <b>{c.pendingOrgs}</b>
              Pending shelters
            </button>
            <button
              type="button"
              onClick={() => setMod("Applications & adoptions")}
            >
              <b>{c.totalApplications}</b>
              Applications
            </button>
            <button
              type="button"
              onClick={() => {
                setReportFilter("open");
                setMod("Reports");
              }}
            >
              <b>{c.openReports}</b>
              Open reports
            </button>
            <button
              type="button"
              onClick={() => setMod("Applications & adoptions")}
            >
              <b>{c.completedAdoptions}</b>
              Completed adoptions
            </button>
            <button
              type="button"
              onClick={() => setMod("Notification delivery")}
            >
              <b>{c.queuedEmails}</b>
              Queued emails
            </button>
            <button
              type="button"
              onClick={() => setMod("Notification delivery")}
            >
              <b>{c.failedEmails}</b>
              Failed emails
            </button>
          </div>
        </section>
      )}

      {mod === "Pet listings" && (
        <section>
          <div className="panel actions">
            <input
              aria-label="Search listings"
              placeholder="Search name, breed, owner, shelter…"
              value={petQuery}
              onChange={(e) => setPetQuery(e.target.value)}
            />
            <select
              aria-label="Filter status"
              value={petStatus}
              onChange={(e) => setPetStatus(e.target.value)}
            >
              <option value="">All statuses</option>
              {[
                "draft",
                "pending",
                "changes_requested",
                "available",
                "hold",
                "adopted",
                "declined",
                "suspended",
                "archived",
              ].map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
            <select
              aria-label="Filter species"
              value={petSpecies}
              onChange={(e) => setPetSpecies(e.target.value)}
            >
              <option value="">All species</option>
              {["Dog", "Cat", "Other"].map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => {
                setPetQuery("");
                setPetStatus("");
                setPetSpecies("");
              }}
            >
              Reset
            </button>
          </div>

          {filteredPets.length === 0 ? (
            <p className="empty">No pet listings match these filters.</p>
          ) : (
            filteredPets.map((p: any) => (
              <article className="record" key={p.id}>
                <div className="actions">
                  <small className="pill">{p.status}</small>
                  {p.featured && <small className="pill">Featured</small>}
                  {p.deadline && (
                    <small className="pill">
                      Deadline: {new Date(p.deadline).toLocaleDateString()}
                    </small>
                  )}
                </div>
                <h3>
                  {p.name} — {p.species} · {p.breed}
                </h3>
                <p>
                  {p.city} · Owner: {p.owner_email || p.owner}
                  {p.org_name ? ` · Shelter: ${p.org_name}` : " · Private owner"}
                </p>
                {p.story && <p>{p.story}</p>}
                {p.review_notes && (
                  <p>
                    <strong>Review notes:</strong> {p.review_notes}
                  </p>
                )}
                {p.photos?.length > 0 && (
                  <div className="thumbs">
                    {p.photos.map((src: string) => (
                      <img key={src} src={src} alt={p.name} />
                    ))}
                  </div>
                )}
                <div className="actions">
                  {["pending", "changes_requested", "declined", "suspended"].includes(
                    p.status,
                  ) && (
                    <button
                      type="button"
                      className="red"
                      onClick={() =>
                        action(
                          { action: "listingDecision", id: p.id, decision: "approve" },
                          `${p.name} approved and published.`,
                        )
                      }
                    >
                      Approve
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() =>
                      setPendingAction({
                        title: `Request changes for ${p.name}`,
                        payload: {
                          action: "listingDecision",
                          id: p.id,
                          decision: "request_changes",
                        },
                        success: "Changes requested.",
                        requireReason: true,
                      })
                    }
                  >
                    Request changes
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setPendingAction({
                        title: `Decline ${p.name}`,
                        payload: {
                          action: "listingDecision",
                          id: p.id,
                          decision: "decline",
                        },
                        success: "Listing declined.",
                        requireReason: true,
                      })
                    }
                  >
                    Reject
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setPendingAction({
                        title: `Suspend ${p.name}`,
                        payload: {
                          action: "listingDecision",
                          id: p.id,
                          decision: "suspend",
                        },
                        success: "Listing suspended.",
                        requireReason: true,
                      })
                    }
                  >
                    Suspend
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setPendingAction({
                        title: `Archive ${p.name}`,
                        payload: {
                          action: "listingDecision",
                          id: p.id,
                          decision: "archive",
                        },
                        success: "Listing archived.",
                        requireReason: true,
                      })
                    }
                  >
                    Archive
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      action(
                        {
                          action: "listingDecision",
                          id: p.id,
                          decision: p.featured ? "unfeature" : "feature",
                        },
                        p.featured ? "Removed from featured." : "Marked as featured.",
                      )
                    }
                  >
                    {p.featured ? "Unfeature" : "Feature"}
                  </button>
                  <Link href={`/pets/${p.id}`}>View public page</Link>
                </div>
              </article>
            ))
          )}
        </section>
      )}

      {mod === "Shelters & rescues" && (
        <section>
          <div className="panel actions">
            <select
              aria-label="Filter organization status"
              value={orgStatus}
              onChange={(e) => setOrgStatus(e.target.value)}
            >
              <option value="">All statuses</option>
              {["pending", "approved", "changes_requested", "declined", "suspended"].map(
                (s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ),
              )}
            </select>
          </div>
          {filteredOrgs.length === 0 ? (
            <p className="empty">No organizations match this filter.</p>
          ) : (
            filteredOrgs.map((o: any) => {
              const members = data.staff.filter((s: any) => s.org === o.id);
              return (
                <article className="record" key={o.id}>
                  <small className="pill">{o.status}</small>
                  <h3>{o.name}</h3>
                  <p>
                    Owner: {o.owner_email || o.owner}
                    {o.city ? ` · ${o.city}` : ""}
                  </p>
                  <p>{o.description}</p>
                  {o.review_notes && (
                    <p>
                      <strong>Review notes:</strong> {o.review_notes}
                    </p>
                  )}
                  <p>
                    <strong>Team ({members.length}):</strong>{" "}
                    {members.length
                      ? members
                          .map((m: any) => `${m.email || m.person} (${m.role})`)
                          .join(", ")
                      : "Owner only"}
                  </p>
                  <div className="actions">
                    {o.verification && (
                      <button
                        type="button"
                        onClick={() =>
                          download(o.verification).catch((e) => message(e.message))
                        }
                      >
                        Download verification doc
                      </button>
                    )}
                    {o.status !== "approved" && (
                      <button
                        type="button"
                        className="red"
                        onClick={() =>
                          action(
                            { action: "orgDecision", id: o.id, decision: "approve" },
                            `${o.name} verified and approved.`,
                          )
                        }
                      >
                        Approve
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        setPendingAction({
                          title: `Request corrections for ${o.name}`,
                          payload: {
                            action: "orgDecision",
                            id: o.id,
                            decision: "request_changes",
                          },
                          success: "Corrections requested.",
                          requireReason: true,
                        })
                      }
                    >
                      Request corrections
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setPendingAction({
                          title: `Suspend ${o.name}`,
                          payload: {
                            action: "orgDecision",
                            id: o.id,
                            decision: "suspend",
                          },
                          success: "Organization suspended.",
                          requireReason: true,
                        })
                      }
                    >
                      Suspend
                    </button>
                  </div>
                </article>
              );
            })
          )}
        </section>
      )}

      {mod === "Users" && (
        <section>
          <div className="panel actions">
            <input
              aria-label="Search accounts"
              placeholder="Search email, name, or role…"
              value={userQuery}
              onChange={(e) => setUserQuery(e.target.value)}
            />
          </div>
          {filteredUsers.map((u: any) => {
            const memberships = data.staff.filter((s: any) => s.person === u.id);
            const ownedOrgs = data.organizations.filter((o: any) => o.owner === u.id);
            return (
              <article className="record" key={u.id}>
                <div className="actions">
                  <small className="pill">{u.role}</small>
                  {u.suspended && <small className="pill">Suspended</small>}
                </div>
                <h3>
                  {u.email} {u.display_name ? `(${u.display_name})` : ""}
                </h3>
                <p>
                  Alerts: {u.email_alerts ? "On" : "Off"} · Orgs:{" "}
                  {[
                    ...ownedOrgs.map((o: any) => `${o.name} (owner)`),
                    ...memberships.map((m: any) => `${m.org_name} (${m.role})`),
                  ].join(", ") || "None"}
                </p>
                {isAdmin && u.id !== data.currentUser.id && (
                  <div className="actions">
                    <select
                      aria-label={`Role for ${u.email}`}
                      value={u.role}
                      onChange={(e) =>
                        action(
                          { action: "userRole", id: u.id, role: e.target.value },
                          `Role updated for ${u.email}.`,
                        )
                      }
                    >
                      <option value="user">user</option>
                      <option value="moderator">moderator</option>
                      <option value="admin">admin</option>
                    </select>
                    {u.suspended ? (
                      <button
                        type="button"
                        onClick={() =>
                          action(
                            { action: "userSuspend", id: u.id, suspended: false },
                            `${u.email} restored.`,
                          )
                        }
                      >
                        Restore access
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() =>
                          setPendingAction({
                            title: `Suspend ${u.email}`,
                            payload: {
                              action: "userSuspend",
                              id: u.id,
                              suspended: true,
                            },
                            success: `${u.email} suspended.`,
                            requireReason: true,
                          })
                        }
                      >
                        Suspend account
                      </button>
                    )}
                  </div>
                )}
              </article>
            );
          })}
        </section>
      )}

      {mod === "Applications & adoptions" && (
        <section>
          <h2>Completed adoptions ({data.adoptions.length})</h2>
          {data.adoptions.length === 0 ? (
            <p className="empty">No completed adoptions recorded yet.</p>
          ) : (
            data.adoptions.map((ar: any) => (
              <article className="record" key={ar.id}>
                <small className="pill">Completed</small>
                <h3>{ar.pet_name}</h3>
                <p>
                  Adopter: {ar.adopter_email || ar.adopter} · Caregiver:{" "}
                  {ar.caregiver_email || ar.caregiver} · Completed:{" "}
                  {new Date(ar.completed_at).toLocaleString()}
                </p>
                {ar.agreement && (
                  <button
                    type="button"
                    onClick={() =>
                      download(ar.agreement).catch((e) => message(e.message))
                    }
                  >
                    Download agreement
                  </button>
                )}
              </article>
            ))
          )}

          <h2>All applications ({data.applications.length})</h2>
          {data.applications.length === 0 ? (
            <p className="empty">No applications yet.</p>
          ) : (
            data.applications.map((a: any) => {
              const history = data.events.filter(
                (e: any) => e.application === a.id,
              );
              return (
                <article className="record" key={a.id}>
                  <small className="pill">{a.status}</small>
                  <h3>
                    {a.pet_name} · Applicant: {a.applicant_email || a.person}
                  </h3>
                  <p>{a.message}</p>
                  {a.meeting && (
                    <p>
                      Meeting: {new Date(a.meeting).toLocaleString()} · {a.details}
                    </p>
                  )}
                  {history.length > 0 && (
                    <div>
                      <strong>Timeline:</strong>
                      {history.map((ev: any) => (
                        <p key={ev.id}>
                          {ev.event} · {ev.actor_email || ev.actor_id} ·{" "}
                          {new Date(ev.created).toLocaleString()}
                          {ev.note ? ` — ${ev.note}` : ""}
                        </p>
                      ))}
                    </div>
                  )}
                </article>
              );
            })
          )}
        </section>
      )}

      {mod === "Reports" && (
        <section>
          <div className="panel actions">
            <select
              aria-label="Filter reports"
              value={reportFilter}
              onChange={(e) => setReportFilter(e.target.value)}
            >
              <option value="open">Open</option>
              <option value="resolved">Resolved</option>
              <option value="dismissed">Dismissed</option>
              <option value="">All</option>
            </select>
          </div>
          {filteredReports.length === 0 ? (
            <p className="empty">No reports in this queue.</p>
          ) : (
            filteredReports.map((r: any) => (
              <article className="record" key={r.id}>
                <small className="pill">{r.status}</small>
                <h3>
                  <Link href={`/pets/${r.pet}`}>
                    {r.pet_name || "Reported listing"}
                  </Link>
                </h3>
                <p>
                  Reporter: {r.reporter_email || r.person} · Reason: {r.reason}
                </p>
                {r.notes && (
                  <p>
                    <strong>Moderator notes:</strong> {r.notes}
                  </p>
                )}
                {r.decision_reason && (
                  <p>
                    <strong>Decision reason:</strong> {r.decision_reason}
                  </p>
                )}
                {r.status === "open" && (
                  <div className="actions">
                    <button
                      type="button"
                      className="red"
                      onClick={() =>
                        setPendingAction({
                          title: "Resolve report",
                          payload: {
                            action: "reportDecision",
                            id: r.id,
                            status: "resolved",
                          },
                          success: "Report resolved.",
                          requireReason: true,
                        })
                      }
                    >
                      Resolve
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setPendingAction({
                          title: "Dismiss report",
                          payload: {
                            action: "reportDecision",
                            id: r.id,
                            status: "dismissed",
                          },
                          success: "Report dismissed.",
                          requireReason: true,
                        })
                      }
                    >
                      Dismiss
                    </button>
                  </div>
                )}
              </article>
            ))
          )}
        </section>
      )}

      {mod === "Homepage & content" && (
        <section>
          <h2>Featured & urgent placements</h2>
          {data.pets
            .filter((p: any) => p.status === "available")
            .map((p: any) => (
              <article className="record" key={p.id}>
                <h3>
                  {p.name} {p.featured ? "★ Featured" : ""}
                </h3>
                <form
                  className="actions"
                  onSubmit={(e) => {
                    e.preventDefault();
                    const vals = formData(e.currentTarget);
                    action(
                      {
                        action: "listingDecision",
                        id: p.id,
                        decision: "deadline",
                        deadline: vals.deadline
                          ? new Date(vals.deadline).toISOString()
                          : null,
                      },
                      "Urgent deadline updated.",
                    );
                  }}
                >
                  <button
                    type="button"
                    onClick={() =>
                      action(
                        {
                          action: "listingDecision",
                          id: p.id,
                          decision: p.featured ? "unfeature" : "feature",
                        },
                        p.featured ? "Unfeatured." : "Featured on homepage.",
                      )
                    }
                  >
                    {p.featured ? "Unfeature" : "Feature"}
                  </button>
                  <input
                    aria-label={`Urgent deadline for ${p.name}`}
                    type="datetime-local"
                    name="deadline"
                    defaultValue={
                      p.deadline
                        ? new Date(p.deadline).toISOString().slice(0, 16)
                        : ""
                    }
                  />
                  <button>Save deadline</button>
                </form>
              </article>
            ))}

          <h2>Happy Tails stories ({data.stories.length})</h2>
          {data.stories.map((s: any) => (
            <article className="record" key={s.id}>
              <small className="pill">{s.status}</small>
              <h3>{s.names}</h3>
              <p>{s.quote}</p>
              <div className="actions">
                {s.status !== "published" && (
                  <button
                    type="button"
                    className="red"
                    onClick={() =>
                      action(
                        { action: "storyDecision", id: s.id, decision: "publish" },
                        "Story published.",
                      )
                    }
                  >
                    Publish
                  </button>
                )}
                {s.status !== "rejected" && (
                  <button
                    type="button"
                    onClick={() =>
                      action(
                        { action: "storyDecision", id: s.id, decision: "reject" },
                        "Story rejected.",
                      )
                    }
                  >
                    Reject
                  </button>
                )}
                {isAdmin && (
                  <button
                    type="button"
                    onClick={() =>
                      action(
                        { action: "storyDecision", id: s.id, decision: "delete" },
                        "Story deleted.",
                      )
                    }
                  >
                    Delete
                  </button>
                )}
              </div>
            </article>
          ))}

          <h2>Newsletter subscribers ({data.subscribers.length})</h2>
          {data.subscribers.length === 0 ? (
            <p className="empty">No newsletter subscribers yet.</p>
          ) : (
            data.subscribers.map((sub: any) => (
              <p key={sub.email}>
                {sub.email} · {sub.unsubscribed_at ? "Unsubscribed" : "Active"} ·{" "}
                {new Date(sub.created).toLocaleDateString()}
              </p>
            ))
          )}
        </section>
      )}

      {mod === "Notification delivery" && (
        <section>
          <div className="panel actions">
            <span>
              Queued: <strong>{c.queuedEmails}</strong> · Failed:{" "}
              <strong>{c.failedEmails}</strong>
            </span>
            {isAdmin && (
              <button
                type="button"
                className="red"
                onClick={async () => {
                  try {
                    const res = await fetch("/api/deliver", {
                      method: "POST",
                      headers: {
                        ...(await headers()),
                        "Content-Type": "application/json",
                      },
                      body: JSON.stringify({}),
                    });
                    const out = await res.json();
                    if (!res.ok) throw new Error(out.error || "Delivery failed.");
                    message(
                      `Processed queue: ${out.sent} sent, ${out.failed} failed, ${out.skipped} skipped.`,
                    );
                    onReload();
                  } catch (e: any) {
                    message(e.message);
                  }
                }}
              >
                Run delivery queue now
              </button>
            )}
          </div>
          {data.outbox.length === 0 ? (
            <p className="empty">No email jobs queued yet.</p>
          ) : (
            data.outbox.map((job: any) => (
              <article className="record" key={job.id}>
                <small className="pill">{job.status}</small>
                <h3>
                  {job.event} → {job.recipient}
                </h3>
                <p>
                  Attempts: {job.attempts} · Created:{" "}
                  {new Date(job.created).toLocaleString()}
                  {job.sent ? ` · Sent: ${new Date(job.sent).toLocaleString()}` : ""}
                </p>
                {job.last_error && <p>Error: {job.last_error}</p>}
                {isAdmin && job.status === "failed" && (
                  <button
                    type="button"
                    onClick={() =>
                      action(
                        { action: "retryEmail", id: job.id },
                        "Email job re-queued for retry.",
                      )
                    }
                  >
                    Retry delivery
                  </button>
                )}
              </article>
            ))
          )}
        </section>
      )}

      {mod === "Settings & audit logs" && (
        <section>
          {isAdmin && (
            <form
              className="panel formGrid"
              onSubmit={(e) => {
                e.preventDefault();
                const vals = formData(e.currentTarget);
                action(
                  { action: "siteSettings", ...vals },
                  "Site settings saved.",
                );
              }}
            >
              <h2>Public site settings</h2>
              <label>
                Site name
                <input
                  name="site_name"
                  defaultValue={data.settings.site_name || "Adopt Don’t Shop"}
                />
              </label>
              <label>
                Shop to Support URL (optional)
                <input
                  name="shop_url"
                  type="url"
                  placeholder="https://…"
                  defaultValue={data.settings.shop_url || ""}
                />
              </label>
              <label>
                Support email
                <input
                  name="support_email"
                  type="email"
                  defaultValue={data.settings.support_email || ""}
                />
              </label>
              <label>
                Show urgent banner
                <select
                  name="urgent_banner_enabled"
                  defaultValue={data.settings.urgent_banner_enabled || "true"}
                >
                  <option value="true">Enabled</option>
                  <option value="false">Hidden</option>
                </select>
              </label>
              <button className="red">Save settings</button>
            </form>
          )}

          <h2>Audit log ({filteredAudit.length})</h2>
          <div className="panel actions">
            <input
              aria-label="Filter audit logs"
              placeholder="Filter by actor, action, target, or details…"
              value={auditQuery}
              onChange={(e) => setAuditQuery(e.target.value)}
            />
          </div>
          {filteredAudit.length === 0 ? (
            <p className="empty">No audit records match this filter.</p>
          ) : (
            filteredAudit.map((a: any) => (
              <p key={a.id}>
                <strong>{a.action}</strong> ·{" "}
                {a.actor_email || a.actor_id || "system"} ·{" "}
                {a.target_type ? `[${a.target_type}] ` : ""}
                {a.record}
                {a.details ? ` · ${a.details}` : ""} ·{" "}
                {new Date(a.created).toLocaleString()}
              </p>
            ))
          )}
        </section>
      )}
    </main>
  );
}
