"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { api, formData, headers } from "./client";

const when = (d: string) => new Date(d).toLocaleString();

export function Messages({ d, action }: { d: any; action: any }) {
  const [open, setOpen] = useState<string>(d.conversations[0]?.id || "");
  const [live, setLive] = useState<any>(d);
  const [reporting, setReporting] = useState(false);
  useEffect(() => setLive(d), [d]);
  // Check for replies while the tab is open and visible.
  useEffect(() => {
    let on = true;
    const t = setInterval(() => {
      if (document.visibilityState === "visible")
        api(undefined, "dashboard")
          .then((x) => on && setLive(x))
          .catch(() => {
            /* The next check retries. */
          });
    }, 8000);
    return () => {
      on = false;
      clearInterval(t);
    };
  }, []);
  const c = live.conversations.find((x: any) => x.id === open);
  const unread = c?.unread || 0;
  useEffect(() => {
    if (!open || !unread) return;
    api({ action: "readConversation", id: open })
      .then(() => api(undefined, "dashboard"))
      .then(setLive)
      .catch(() => {
        /* It stays unread and is retried when the thread next changes. */
      });
  }, [open, unread]);
  if (!live.conversations.length)
    return (
      <p className="empty">
        No conversations yet. Use “Ask a question” on a pet’s profile to start one.
      </p>
    );
  return (
    <div className="chat">
      <nav className="chatList" aria-label="Conversations">
        {live.conversations.map((x: any) => (
          <button
            key={x.id}
            className={x.id === open ? "active" : ""}
            aria-current={x.id === open}
            onClick={() => {
              setOpen(x.id);
              setReporting(false);
            }}
          >
            {x.photo && <img src={x.photo} alt="" />}
            <span>
              <b>{x.pet_name}</b>
              <small>{x.mine ? "Caregiver" : x.person_name}</small>
            </span>
            {x.unread > 0 && (
              <em aria-label={x.unread + " unread"}>{x.unread}</em>
            )}
          </button>
        ))}
      </nav>
      {c && (
        <section className="panel chatThread">
          <div className="resultHead">
            <h2>
              <Link href={"/pets/" + c.pet}>{c.pet_name}</Link>
            </h2>
            <div className="actions">
              <button
                onClick={() =>
                  action(
                    { action: "blockConversation", id: c.id, on: !c.blocked_by },
                    c.blocked_by ? "Conversation unblocked." : "Conversation blocked.",
                  )
                }
              >
                {c.blocked_by ? "Unblock" : "Block"}
              </button>
              <button onClick={() => setReporting(!reporting)}>Report</button>
            </div>
          </div>
          {reporting && (
            <form
              className="formGrid"
              onSubmit={async (e) => {
                e.preventDefault();
                if (
                  await action(
                    { action: "reportConversation", id: c.id, ...formData(e.currentTarget) },
                    "Report sent to our moderators.",
                  )
                )
                  setReporting(false);
              }}
            >
              <label>
                What happened?
                <textarea name="reason" required />
              </label>
              <button className="red">Send report</button>
            </form>
          )}
          <ol className="bubbles" aria-live="polite">
            {live.messages
              .filter((m: any) => m.conversation === c.id)
              .map((m: any) => (
                <li key={m.id} className={m.mine ? "mine" : ""}>
                  <p>{m.body}</p>
                  <small>
                    {m.mine ? "You" : c.mine ? "Caregiver" : c.person_name} · {when(m.created)}
                  </small>
                </li>
              ))}
          </ol>
          {c.blocked_by ? (
            <p>This conversation is blocked. No one can send messages.</p>
          ) : (
            <form
              className="chatSend"
              onSubmit={async (e) => {
                e.preventDefault();
                const f = e.currentTarget;
                if (
                  await action(
                    { action: "message", conversation: c.id, ...formData(f) },
                    "Message sent.",
                  )
                )
                  f.reset();
              }}
            >
              <textarea aria-label="Your message" name="body" required maxLength={2000} />
              <button className="red">Send</button>
            </form>
          )}
          <small>
            Keep payments, home addresses and documents out of chat until you have met the
            pet and its caregiver.
          </small>
        </section>
      )}
    </div>
  );
}

/** Agreement, foster placement and follow-ups shown inside an application record. */
export function Completion({ a, d, action }: { a: any; d: any; action: any }) {
  const g = d.agreements.find((x: any) => x.application === a.id);
  const foster = d.fosters.find((x: any) => x.application === a.id);
  const updates = d.followups.filter((x: any) => x.application === a.id);
  const signed = g && (a.caregiver ? g.caregiver_accepted_at : g.adopter_accepted_at);
  const canSign = a.status === "accepted" && !signed && !a.adminView;
  const show = g && ["accepted", "completed", "closed"].includes(a.status);
  return (
    <>
      {show && (
        <details className="agreement" open={canSign}>
          <summary>
            {foster || a.applicant_details?.intent === "foster" ? "Foster" : "Adoption"} agreement ·{" "}
            {g.adopter_accepted_at && g.caregiver_accepted_at
              ? "accepted by both parties"
              : "waiting for acceptance"}
          </summary>
          {g.body.split("\n\n").map((t: string) => (
            <p key={t}>{t}</p>
          ))}
          <p>
            Applicant:{" "}
            {g.adopter_accepted_at
              ? `${g.adopter_name}, ${when(g.adopter_accepted_at)}`
              : "not yet accepted"}
            <br />
            Caregiver:{" "}
            {g.caregiver_accepted_at
              ? `${g.caregiver_name}, ${when(g.caregiver_accepted_at)}`
              : "not yet accepted"}
            <br />
            <small>Version {g.version}</small>
          </p>
          {canSign && (
            <form
              className="formGrid"
              onSubmit={(e) => {
                e.preventDefault();
                action(
                  {
                    action: "signAgreement",
                    id: a.id,
                    consent: true,
                    ...formData(e.currentTarget),
                  },
                  "Agreement accepted.",
                );
              }}
            >
              <label>
                Your full name
                <input name="name" required maxLength={120} autoComplete="name" />
              </label>
              <label className="check">
                <input type="checkbox" required /> I have read and accept this agreement.
              </label>
              <button className="red">Accept agreement</button>
            </form>
          )}
          {!a.adminView && (
            <Link className="noPrint" href={"/agreement/" + a.id}>
              Print or save as PDF
            </Link>
          )}
        </details>
      )}
      {foster && (
        <div className="actions">
          <p>
            Foster placement: {new Date(foster.started).toLocaleDateString()} –{" "}
            {foster.ended ? new Date(foster.ended).toLocaleDateString() : "active"}
          </p>
          {!foster.ended && a.caregiver && (
            <button
              onClick={() =>
                action(
                  { action: "endFoster", id: a.id },
                  "Foster placement ended. The pet is available again.",
                )
              }
            >
              End foster placement
            </button>
          )}
        </div>
      )}
      {updates.length > 0 && (
        <div className="followups">
          <strong>After-adoption updates</strong>
          {updates.map((f: any) =>
            f.submitted ? (
              <p key={f.id}>
                <small>{new Date(f.submitted).toLocaleDateString()}</small> {f.note}
              </p>
            ) : f.mine && Date.parse(f.due) - Date.now() < 7 * 86400000 ? (
              <form
                key={f.id}
                className="formGrid"
                onSubmit={(e) => {
                  e.preventDefault();
                  action(
                    { action: "followup", id: f.id, ...formData(e.currentTarget) },
                    "Update shared with the caregiver.",
                  );
                }}
              >
                <label>
                  How is {a.name} settling in? (due {new Date(f.due).toLocaleDateString()})
                  <textarea name="note" required />
                </label>
                <button>Share update</button>
              </form>
            ) : (
              <p key={f.id}>
                <small>Update due {new Date(f.due).toLocaleDateString()}</small>
              </p>
            ),
          )}
        </div>
      )}
    </>
  );
}

export function PrintAgreement({ id }: { id: string }) {
  const [d, set] = useState<any>();
  const [error, setError] = useState("");
  useEffect(() => {
    api(undefined, "dashboard").then(set).catch((e) => setError(e.message));
  }, [id]);
  const a = d?.applications.find((x: any) => x.id === id);
  if (!d || !a || !d.agreements.some((g: any) => g.application === id))
    return (
      <main className="wrap inside">
        <p>{error || (d ? "Agreement unavailable." : "Loading agreement…")}</p>
      </main>
    );
  const g = d.agreements.find((x: any) => x.application === id);
  return (
    <main className="wrap inside prose">
      <button className="red noPrint" onClick={() => window.print()}>
        Print or save as PDF
      </button>
      <h1>
        {a.applicant_details?.intent === "foster" ? "Foster" : "Adoption"} agreement
      </h1>
      {g.body.split("\n\n").map((t: string) => (
        <p key={t}>{t}</p>
      ))}
      <h2>Acceptance</h2>
      <p>
        Applicant: {g.adopter_name || "not yet accepted"}
        {g.adopter_accepted_at && ", " + when(g.adopter_accepted_at)}
      </p>
      <p>
        Caregiver: {g.caregiver_name || "not yet accepted"}
        {g.caregiver_accepted_at && ", " + when(g.caregiver_accepted_at)}
      </p>
      <small>
        Reference {id} · Version {g.version}
      </small>
    </main>
  );
}

/** Volunteer opportunities and applicants for one organization. */
export function Opportunities({ o, d, action }: { o: any; d: any; action: any }) {
  return (
    <>
      {d.opportunities
        .filter((x: any) => x.org === o.id)
        .map((x: any) => (
          <div className="record" key={x.id}>
            <small className="pill">{x.open ? "open" : "closed"}</small>
            <h3>{x.title}</h3>
            <button
              onClick={() =>
                action(
                  { action: "opportunity", id: x.id, open: !x.open },
                  x.open ? "Opportunity closed." : "Opportunity reopened.",
                )
              }
            >
              {x.open ? "Close" : "Reopen"}
            </button>
            {d.volunteering
              .filter((v: any) => v.opportunity === x.id && !v.mine)
              .map((v: any) => (
                <div key={v.id}>
                  <p>
                    <b>{v.person_name}</b> ({v.person_email}) · {v.status}
                    <br />
                    {v.message}
                    {v.availability && " · Available: " + v.availability}
                  </p>
                  {v.status === "submitted" && (
                    <div className="actions">
                      {["approved", "declined"].map((status) => (
                        <button
                          key={status}
                          onClick={() =>
                            action(
                              { action: "volunteerDecision", id: v.id, status },
                              "Volunteer " + status + ".",
                            )
                          }
                        >
                          {status === "approved" ? "Approve" : "Decline"}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              ))}
          </div>
        ))}
      <form
        className="panel formGrid"
        onSubmit={async (e) => {
          e.preventDefault();
          const f = e.currentTarget;
          if (
            await action(
              { action: "opportunity", org: o.id, ...formData(f) },
              "Opportunity posted.",
            )
          )
            f.reset();
        }}
      >
        <h3>Post an opportunity</h3>
        <label>
          Title
          <input name="title" required maxLength={160} />
        </label>
        <label>
          What volunteers will do
          <textarea name="description" required />
        </label>
        <label>
          City
          <input name="city" />
        </label>
        <label>
          Helpful skills
          <input name="skills" />
        </label>
        <button className="orange">Post opportunity</button>
      </form>
    </>
  );
}

export function Volunteering({ d, orgs, action }: { d: any; orgs: any[]; action: any }) {
  const managed = orgs.filter(
    (o) => o.status === "approved" && (o.can_team || o.owner === d.user.id),
  );
  const mine = d.volunteering.filter((v: any) => v.mine);
  return (
    <>
      <h2>My volunteering</h2>
      {mine.map((v: any) => (
        <div className="record" key={v.id}>
          <small className="pill">{v.status}</small>
          <h3>{v.title}</h3>
          <p>{v.message}</p>
          {["submitted", "approved"].includes(v.status) && (
            <button
              onClick={() =>
                action(
                  { action: "volunteerDecision", id: v.id, status: "withdrawn" },
                  "Volunteer application withdrawn.",
                )
              }
            >
              Withdraw
            </button>
          )}
        </div>
      ))}
      {!mine.length && (
        <p className="empty">
          You haven’t applied yet. <Link href="/volunteer">See volunteer opportunities</Link>
        </p>
      )}
      {managed.map((o) => (
        <section key={o.id}>
          <h2>{o.name}</h2>
          <Opportunities o={o} d={d} action={action} />
        </section>
      ))}
    </>
  );
}

export function AccountData({ message, onDeleted }: { message: any; onDeleted: () => void }) {
  return (
    <section className="panel formGrid">
      <h2>Your data</h2>
      <p>Download a copy of the information linked to your account.</p>
      <button
        type="button"
        onClick={async () => {
          try {
            const r = await fetch("/api/platform?view=export", {
              headers: await headers(),
              cache: "no-store",
            });
            if (!r.ok) throw Error((await r.json()).error);
            const url = URL.createObjectURL(await r.blob());
            const a = document.createElement("a");
            a.href = url;
            a.download = "my-adoption-data.json";
            a.click();
            setTimeout(() => URL.revokeObjectURL(url), 10000);
          } catch (e: any) {
            message(e.message);
          }
        }}
      >
        Download my data
      </button>
      <form
        className="formGrid"
        onSubmit={async (e) => {
          e.preventDefault();
          try {
            await api({ action: "deleteAccount", ...formData(e.currentTarget) });
            onDeleted();
          } catch (err: any) {
            message(err.message);
          }
        }}
      >
        <h3>Delete my account</h3>
        <p>
          This permanently removes your profile, saved pets, searches and message text,
          withdraws open applications and archives your personal listings. Completed adoption
          records and accepted agreements are kept.
        </p>
        <label>
          Type DELETE to confirm
          <input name="confirm" required pattern="DELETE" autoComplete="off" />
        </label>
        <button>Delete account</button>
      </form>
    </section>
  );
}
