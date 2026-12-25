"use client";
import { useState, useEffect } from "react";
import ListingPreview from "./listing-preview";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { api, upload, download, formData, localInput, postal } from "./client";
import { FilterFields, Select } from "./browse";
import { AccountData, Completion, Messages, Volunteering } from "./community-ui";
import { currency } from "./region";
export function Listing({
  orgs,
  pet,
  done,
  action,
  message,
  admin = false,
}: {
  admin?: boolean;
  orgs: any[];
  pet: any;
  done: any;
  action: any;
  message: any;
}) {
  const [busy, setBusy] = useState(false);
  const [org, setOrg] = useState("");
  const [existingPhotos, setExistingPhotos] = useState<string[]>(
    pet?.photos || [],
  );
  const movePhoto = (idx: number, delta: number) => {
    const next = [...existingPhotos];
    const target = idx + delta;
    if (target < 0 || target >= next.length) return;
    [next[idx], next[target]] = [next[target], next[idx]];
    setExistingPhotos(next);
  };
  return (
    <form
      className="panel formGrid two"
      onSubmit={async (e) => {
        e.preventDefault();
        const form = e.currentTarget,
          values = formData(form),
          fd = new FormData(form);
        const submit =
          (e.nativeEvent as SubmitEvent).submitter?.getAttribute("value") ===
          "submit";
        setBusy(true);
        try {
          const files = (fd.getAll("photos") as File[]).filter((f) => f.size);
          const photos = [...existingPhotos];
          for (const file of files) photos.push(await upload(file));
          if (
            await action(
              {
                ...values,
                id: pet?.id,
                action: "listing",
                asAdmin: admin,
                deadline: values.deadline
                  ? new Date(values.deadline).toISOString()
                  : null,
                submit,
                photos,
                needs: fd.has("needs"),
                compat: fd.getAll("compat"),
              },
              admin && pet
                ? "Listing updated."
                : admin && submit
                  ? "Pet added and published."
                  : submit
                    ? "Listing sent for review."
                    : "Draft saved.",
            )
          )
            done();
        } catch (err: any) {
          message(err.message);
        } finally {
          setBusy(false);
        }
      }}
    >
      <h2 className="full">{pet ? "Edit listing" : admin ? "Add a pet" : "List a pet"}</h2>
      {[
        ["name", "Pet name"],
        ["breed", "Breed"],
        ["city", "City and region"],
        ["postal", postal],
        ["months", "Age in months"],
      ].map(([k, l]) => (
        <label key={k}>
          {l}
          <input
            name={k}
            type={k === "months" ? "number" : "text"}
            min="0"
            required
            defaultValue={pet?.[k]}
          />
        </label>
      ))}
      {[
        ["species", "Species", ["Dog", "Cat", "Other"]],
        ["sex", "Sex", ["Male", "Female"]],
        ["size", "Size", ["Small", "Medium", "Large"]],
      ].map(([k, l, v]: any) => (
        <Select
          key={k}
          name={k}
          label={l}
          value={pet?.[k]}
          items={v}
          empty="Select…"
        />
      ))}
      {!pet && (
        <label>
          Listing source
          <select name="org" value={org} onChange={(e) => setOrg(e.target.value)}>
            <option value="">Private owner</option>
            {orgs.map((o) => (
              <option key={o.id} value={o.id}>
                {o.name}
              </option>
            ))}
          </select>
        </label>
      )}
      {admin && !pet && !org && (
        <label>
          Owner’s account email (leave empty to list it yourself)
          <input name="owner_email" type="email" />
        </label>
      )}
      <label>
        Reviewed urgent deadline, if applicable
        <input
          type="datetime-local"
          name="deadline"
          defaultValue={localInput(pet?.deadline)}
        />
      </label>
      {["lat", "lon"].map((k, i) => (
        <label key={k}>
          Approximate {i ? "longitude" : "latitude"}
          <input
            type="number"
            step="any"
            min={i ? -180 : -90}
            max={i ? 180 : 90}
            name={k}
            defaultValue={pet?.[k]}
          />
        </label>
      ))}
      {[
        ["vaccinated", "Vaccinated"],
        ["sterilized", "Spayed or neutered"],
        ["house_trained", "House-trained"],
        ["mixed", "Mixed breed"],
      ].map(([k, l]) => (
        <Select
          key={k}
          name={k}
          label={l}
          items={["Yes", "No"]}
          value={pet?.[k] === true ? "Yes" : pet?.[k] === false ? "No" : ""}
          empty="Not sure"
        />
      ))}
      <Select
        name="energy"
        label="Energy level"
        items={["Low", "Medium", "High"]}
        value={pet?.energy}
        empty="Not sure"
      />
      <label>
        Weight (kg), if known
        <input name="weight_kg" type="number" min="0" step="0.1" defaultValue={pet?.weight_kg ?? ""} />
      </label>
      <label>
        Adoption fee ({currency}), if any
        <input name="fee" type="number" min="0" step="0.01" defaultValue={pet?.fee_cents ? pet.fee_cents / 100 : ""} />
      </label>
      <label className="full">
        Reason for rehoming (shown publicly)
        <textarea name="rehome_reason" defaultValue={pet?.rehome_reason} />
      </label>
      <label className="full">
        The home this pet needs
        <textarea name="requirements" defaultValue={pet?.requirements} />
      </label>
      <label className="full">
        Pet story
        <textarea required name="story" defaultValue={pet?.story} />
      </label>
      <label className="full">
        Health information
        <textarea name="health" defaultValue={pet?.health} />
      </label>
      <div className="full actions">
        {["Children", "Cats", "Dogs"].map((k) => (
          <label className="check" key={k}>
            <input
              type="checkbox"
              name="compat"
              value={k}
              defaultChecked={pet?.compat?.includes(k)}
            />
            Good with {k.toLowerCase()}
          </label>
        ))}
        <label className="check">
          <input type="checkbox" name="needs" defaultChecked={pet?.needs} />
          Special needs
        </label>
      </div>
      {existingPhotos.length > 0 && (
        <div className="full">
          <strong>Current photos (ordered)</strong>
          <div className="thumbs">
            {existingPhotos.map((src, i) => (
              <div key={src + i} className="record">
                <img src={src} alt={`Pet photo ${i + 1}`} />
                <div className="actions">
                  <button
                    type="button"
                    disabled={i === 0}
                    onClick={() => movePhoto(i, -1)}
                  >
                    ←
                  </button>
                  <button
                    type="button"
                    disabled={i === existingPhotos.length - 1}
                    onClick={() => movePhoto(i, 1)}
                  >
                    →
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setExistingPhotos(existingPhotos.filter((_, j) => j !== i))
                    }
                  >
                    Remove
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
      <label className="full">
        Pet photos (up to 5 MB each)
        <input
          type="file"
          name="photos"
          accept="image/png,image/webp,image/jpeg"
          multiple
        />
      </label>
      <p className="full">
        By submitting, you confirm that you may rehome this pet, the information is
        accurate and you will follow the{" "}
        <Link href="/guidelines">adoption guidelines</Link>.
      </p>
      {admin && pet ? (
        <div className="actions full">
          <button disabled={busy} className="red" value="submit">
            Save changes
          </button>
          <button type="button" onClick={done}>
            Cancel
          </button>
        </div>
      ) : (
        <div className="actions full">
          <button disabled={busy} value="draft">
            Save draft
          </button>
          <button disabled={busy} className="red" value="submit">
            {busy ? "Saving…" : admin ? "Publish now" : "Submit for review"}
          </button>
          {admin && (
            <button type="button" onClick={done}>
              Cancel
            </button>
          )}
        </div>
      )}
    </form>
  );
}
export function Workflow({
  a,
  d,
  events,
  action,
  message,
}: {
  d: any;
  a: any;
  events: any[];
  action: any;
  message: any;
}) {
  const [mode, set] = useState("");
  const caregiver = a.caregiver;
  const options: Record<string, string[]> = caregiver
    ? {
        submitted: ["requestInfo", "shortlist", "meeting", "decline"],
        reviewing: ["requestInfo", "shortlist", "meeting", "decline"],
        shortlisted: ["requestInfo", "meeting", "decline"],
        "home verification": ["accept", "decline"],
        "info requested": ["decline"],
        "meeting proposed": ["meeting", "cancelMeeting", "decline"],
        "meeting confirmed": ["accept", "homeCheck", "meeting", "cancelMeeting", "decline"],
        accepted: ["handover"],
        withdrawn: ["reopen"],
      }
    : {
        submitted: ["withdraw"],
        reviewing: ["withdraw"],
        shortlisted: ["withdraw"],
        "home verification": ["withdraw"],
        "info requested": ["respond", "withdraw"],
        "meeting proposed": ["confirm", "cancelMeeting", "withdraw"],
        "meeting confirmed": ["cancelMeeting", "withdraw"],
        accepted: ["withdraw"],
      };
  // An administrator can also record what the applicant decided, for example by phone.
  if (a.adminView)
    for (const [status, steps] of Object.entries({
      submitted: ["withdraw"],
      reviewing: ["withdraw"],
      shortlisted: ["withdraw"],
      "home verification": ["withdraw"],
      "info requested": ["respond", "withdraw"],
      "meeting proposed": ["confirm", "withdraw"],
      "meeting confirmed": ["withdraw"],
      accepted: ["withdraw"],
    }))
      options[status].push(...steps);
  const names: Record<string, string> = {
    requestInfo: "Request information",
    shortlist: "Shortlist",
    homeCheck: "Start home check",
    meeting: "Propose / reschedule meeting",
    cancelMeeting: "Cancel meeting",
    accept: "Accept applicant",
    decline: "Decline application",
    handover: "Complete handover",
    respond: "Reply",
    withdraw: "Withdraw application",
    confirm: "Confirm meeting",
    reopen: "Reopen listing",
  };
  const steps = [
    { key: "submitted", label: "Submitted" },
    { key: "review", label: "In Review" },
    { key: "meeting", label: "Meeting" },
    { key: "accepted", label: "Accepted" },
    { key: "completed", label: "Completed" },
  ];
  const stageIndex =
    a.status === "completed"
      ? 4
      : a.status === "accepted"
        ? 3
        : ["meeting proposed", "meeting confirmed", "home verification"].includes(a.status)
          ? 2
          : ["reviewing", "info requested", "shortlisted"].includes(a.status)
            ? 1
            : a.status === "submitted"
              ? 0
              : -1;
  const info = a.applicant_details || {};
  return (
    <article id={"record-" + a.id} className="record">
      <div className="actions" style={{ margin: "0 0 6px" }}>
        <small className="pill">{a.status}</small>
        {info.intent && <small className="pill">{info.intent}</small>}
      </div>
      <h3>{a.name}</h3>
      {stageIndex >= 0 && (
        <div
          aria-label="Adoption progress"
          style={{
            display: "flex",
            flexWrap: "wrap",
            gap: "6px",
            margin: "8px 0 10px",
          }}
        >
          {steps.map((st, idx) => (
            <span
              key={st.key}
              style={{
                fontSize: "12px",
                fontWeight: 800,
                padding: "3px 9px",
                borderRadius: "999px",
                background:
                  idx < stageIndex
                    ? "#e6f6ee"
                    : idx === stageIndex
                      ? "#d71f30"
                      : "#f3efe8",
                color:
                  idx < stageIndex
                    ? "#157347"
                    : idx === stageIndex
                      ? "#fff"
                      : "#645e58",
              }}
            >
              {idx + 1}. {st.label}
            </span>
          ))}
        </div>
      )}
      {(info.full_name || info.phone || info.housing || info.own_or_rent) && (
        <p style={{ fontSize: "13.5px", color: "#554f49" }}>
          <strong>Applicant details:</strong>{" "}
          {[
            info.full_name,
            info.phone,
            info.housing,
            info.own_or_rent,
            info.other_pets ? `Home: ${info.other_pets}` : "",
          ]
            .filter(Boolean)
            .join(" · ")}
        </p>
      )}
      <p>{a.message}</p>
      {a.reply && <p>{a.reply}</p>}
      {a.meeting && (
        <p>
          Meeting · {new Date(a.meeting).toLocaleString()} · {a.details}
        </p>
      )}
      {a.agreement && (
        <button
          onClick={() => download(a.agreement).catch((e) => message(e.message))}
        >
          Download agreement
        </button>
      )}
      <Completion a={a} d={d} action={action} />
      {events.length > 0 && (
        <div>
          <small>
            History:{" "}
            {events
              .map(
                (ev) =>
                  `${ev.event} (${new Date(ev.created).toLocaleDateString()})`,
              )
              .join(" → ")}
          </small>
        </div>
      )}
      <div className="actions">
        {(options[a.status] || []).map((k) => (
          <button key={k} onClick={() => set(k)}>
            {names[k]}
          </button>
        ))}
      </div>
      {mode && (
        <form
          className="formGrid"
          onSubmit={async (e) => {
            e.preventDefault();
            const vals = formData(e.currentTarget);
            try {
              const file = new FormData(e.currentTarget).get(
                "agreement",
              ) as File;
              if (
                await action(
                  {
                    ...vals,
                    meeting: vals.meeting
                      ? new Date(vals.meeting).toISOString()
                      : null,
                    agreement: file?.size ? await upload(file, true) : null,
                    paper: Boolean(a.adminView && file?.size),
                    action: mode,
                    id: a.id,
                  },
                  "Application updated.",
                )
              )
                set("");
            } catch (err: any) {
              message(err.message);
            }
          }}
        >
          {mode === "meeting" && (
            <>
              <label>
                Meeting time
                <input name="meeting" type="datetime-local" required />
              </label>
              <label>
                Meeting details
                <textarea required name="details" />
              </label>
            </>
          )}
          {["respond", "requestInfo"].includes(mode) && (
            <label>
              Message
              <textarea required name="reply" />
            </label>
          )}
          {mode === "decline" && (
            <label>
              Reason (optional)
              <textarea name="reason" />
            </label>
          )}
          {mode === "handover" && (
            <label>
              {a.adminView
                ? "Signed paper agreement (needed unless both people accepted online)"
                : "Adoption agreement (optional)"}
              <input
                name="agreement"
                type="file"
                accept="application/pdf,image/jpeg,image/png"
              />
            </label>
          )}
          <div className="actions">
            <button className="red">Confirm · {names[mode]}</button>
            <button type="button" onClick={() => set("")}>
              Cancel
            </button>
          </div>
        </form>
      )}
    </article>
  );
}
/** Team members, permissions and invitations for one organization. */
export function Team({ o, d, action }: { o: any; d: any; action: any }) {
  return (
    <>
      <form
        className="actions"
        onSubmit={(e) => {
          e.preventDefault();
          const f = e.currentTarget;
          const vals = formData(f);
          const fd = new FormData(f);
          action(
            {
              action: "inviteStaff",
              org: o.id,
              email: vals.email,
              role: vals.role || "staff",
              can_manage_pets: fd.has("can_manage_pets"),
              can_manage_apps: fd.has("can_manage_apps"),
              can_manage_team: fd.has("can_manage_team"),
            },
            "Team invitation sent.",
          );
          f.reset();
        }}
      >
        <label>
          Invite email
          <input name="email" type="email" required />
        </label>
        <label>
          Role
          <select name="role" defaultValue="staff">
            <option value="staff">Staff</option>
            <option value="manager">Manager</option>
          </select>
        </label>
        <label className="check">
          <input
            type="checkbox"
            name="can_manage_pets"
            defaultChecked
          />
          Pets
        </label>
        <label className="check">
          <input
            type="checkbox"
            name="can_manage_apps"
            defaultChecked
          />
          Applications
        </label>
        <label className="check">
          <input type="checkbox" name="can_manage_team" />
          Team
        </label>
        <button>Send invite</button>
      </form>
      {(d.invites || [])
        .filter((inv: any) => inv.org === o.id)
        .map((inv: any) => (
          <div className="actions" key={inv.id}>
            <span>
              Pending invite: {inv.email} ({inv.role})
            </span>
            <button
              onClick={() =>
                action(
                  { action: "revokeInvite", id: inv.id },
                  "Invite revoked.",
                )
              }
            >
              Revoke invite
            </button>
          </div>
        ))}
      {d.staff
        .filter((s: any) => s.org === o.id)
        .map((s: any) => (
          <form
            className="actions"
            key={s.person}
            onSubmit={(e) => {
              e.preventDefault();
              const vals = formData(e.currentTarget);
              const fd = new FormData(e.currentTarget);
              action(
                {
                  action: "updateStaff",
                  org: o.id,
                  person: s.person,
                  role: vals.role,
                  can_manage_pets: fd.has("can_manage_pets"),
                  can_manage_apps: fd.has("can_manage_apps"),
                  can_manage_team: fd.has("can_manage_team"),
                },
                "Staff permissions updated.",
              );
            }}
          >
            <span>{s.email || s.person}</span>
            <select name="role" defaultValue={s.role || "staff"}>
              <option value="staff">Staff</option>
              <option value="manager">Manager</option>
            </select>
            <label className="check">
              <input
                type="checkbox"
                name="can_manage_pets"
                defaultChecked={s.can_manage_pets !== false}
              />
              Pets
            </label>
            <label className="check">
              <input
                type="checkbox"
                name="can_manage_apps"
                defaultChecked={s.can_manage_apps !== false}
              />
              Apps
            </label>
            <label className="check">
              <input
                type="checkbox"
                name="can_manage_team"
                defaultChecked={Boolean(s.can_manage_team)}
              />
              Team
            </label>
            <button>Save</button>
            <button
              type="button"
              onClick={() =>
                action(
                  {
                    action: "removeStaff",
                    org: o.id,
                    person: s.person,
                  },
                  "Staff membership removed.",
                )
              }
            >
              Remove staff
            </button>
          </form>
        ))}
    </>
  );
}
/** Registers a shelter. An administrator's entry is approved straight away. */
export function ShelterForm({
  admin = false,
  action,
  message,
  done,
}: {
  admin?: boolean;
  action: any;
  message: any;
  done?: () => void;
}) {
  const [busy, setBusy] = useState(false);
  return (
    <form
      className="panel formGrid"
      onSubmit={async (e) => {
        e.preventDefault();
        const f = e.currentTarget,
          v = formData(f),
          file = new FormData(f).get("verification") as File;
        setBusy(true);
        try {
          if (
            await action(
              {
                ...v,
                action: "organization",
                asAdmin: admin,
                verification: file?.size ? await upload(file, true) : null,
              },
              admin ? "Shelter added and approved." : "Organization submitted for approval.",
            )
          ) {
            f.reset();
            done?.();
          }
        } catch (err: any) {
          message(err.message);
        } finally {
          setBusy(false);
        }
      }}
    >
      <h2>{admin ? "Add a shelter or rescue" : "Register a shelter or rescue"}</h2>
      <label>
        Organization name
        <input required name="name" />
      </label>
      <label>
        About your organization
        <textarea required name="description" />
      </label>
      {admin && (
        <>
          <label>
            Shelter city
            <input name="city" />
          </label>
          <label>
            Website
            <input name="website" />
          </label>
          <label>
            Owner’s account email (leave empty to own it yourself)
            <input name="owner_email" type="email" />
          </label>
        </>
      )}
      <label>
        Private verification document
        <input
          type="file"
          name="verification"
          accept="application/pdf,image/jpeg,image/png"
        />
      </label>
      <div className="actions">
        <button className="orange" disabled={busy}>
          {busy ? "Saving…" : admin ? "Add shelter" : "Submit for approval"}
        </button>
        {done && (
          <button type="button" onClick={done}>
            Cancel
          </button>
        )}
      </div>
    </form>
  );
}
/** Side-by-side view when several people have applied for one pet. */
function Compare({ applications }: { applications: any[] }) {
  const open = applications.filter(
    (a) =>
      a.caregiver &&
      !["withdrawn", "closed", "declined", "completed"].includes(a.status),
  );
  const pets = [...new Set(open.map((a) => a.pet))]
    .map((pet) => open.filter((a) => a.pet === pet))
    .filter((group) => group.length > 1);
  return pets.map((group) => (
    <details className="panel" key={group[0].pet}>
      <summary>
        Compare {group.length} applicants for {group[0].name}
      </summary>
      <div className="scrollX">
        <table className="compare">
          <thead>
            <tr>
              {["Applicant", "Status", "Home", "Own or rent", "Other pets or children", "Message"].map(
                (h) => (
                  <th key={h} scope="col">
                    {h}
                  </th>
                ),
              )}
            </tr>
          </thead>
          <tbody>
            {group.map((a) => (
              <tr key={a.id}>
                <th scope="row">
                  <a href={"#record-" + a.id}>
                    {a.applicant_details?.full_name || "Applicant"}
                  </a>
                </th>
                <td>{a.status}</td>
                <td>{a.applicant_details?.housing || "Not given"}</td>
                <td>{a.applicant_details?.own_or_rent || "Not given"}</td>
                <td>{a.applicant_details?.other_pets || "Not given"}</td>
                <td>{a.message}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  ));
}
export function Dashboard({
  onDeleted,
  path,
  version,
  action,
  message,
  card,
}: {
  onDeleted: () => void;
  path: string;
  version: number;
  action: any;
  message: any;
  card: any;
}) {
  const query = useSearchParams();
  const [d, set] = useState<any>(),
    [error, setError] = useState(""),
    [edit, setEdit] = useState<any>(),
    [tab, setTab] = useState(
      path === "/list"
        ? "Create listing"
        : path === "/organizations/new"
          ? "Organization"
          : path === "/notifications"
            ? "Inbox"
            : query.get("tab") || "Overview",
    );
  useEffect(() => {
    let live = true;
    api(undefined, "dashboard")
      .then((x) => live && set(x))
      .catch((e) => live && setError(e.message));
    return () => {
      live = false;
    };
  }, [version]);
  if (!d)
    return <main className="wrap inside">{error || "Loading dashboard…"}</main>;
  const owned = d.organizations.filter((o: any) => o.mine);
  const isMod = Boolean(
    d.user.admin || d.user.role === "admin" || d.user.role === "moderator",
  );
  const isAdmin = Boolean(d.user.admin || d.user.role === "admin");
  const tabs = [
    "Overview",
    "Profile",
    "Favorites",
    "Saved searches",
    "Applications",
    "Messages",
    "Listings",
    "Create listing",
    "Organization",
    "Volunteering",
    "Inbox",
  ];
  const list = (
    arr: any[],
    fn: (item: any) => React.ReactNode,
    empty: string,
  ) => (arr.length ? arr.map(fn) : <p className="empty">{empty}</p>);
  return (
    <main className="wrap inside">
      <div className="resultHead">
        <div>
          <small className="crumb">{d.user.email}</small>
          <h1>
            {owned.length ? "Shelter dashboard" : "My dashboard"}
          </h1>
        </div>
        {isMod && (
          <Link className="red" href="/admin">
            Open admin dashboard
          </Link>
        )}
      </div>
      <nav className="tabs">
        {tabs.map((t) => (
          <button
            className={tab === t ? "active" : ""}
            key={t}
            onClick={() => {
              setTab(t);
              setEdit(null);
            }}
          >
            {t}
          </button>
        ))}
      </nav>
      {tab === "Overview" && (
        <>
          {owned.length > 0 && (
            <div className="previewPanel">
              <ListingPreview pets={d.pets} />
            </div>
          )}
          <div className="metrics">
            {[
              ["Listings", d.pets.length],
              ["Applications", d.applications.length],
              ["Favorites", d.favorites.length],
              ["Inbox", d.notifications.filter((n: any) => !n.seen).length],
            ].map(([t, n]) => (
              <button key={t} onClick={() => setTab(String(t))}>
                <b>{n}</b>
                {t}
              </button>
            ))}
          </div>
          {d.applications
            .filter((a: any) => a.meeting && Date.parse(a.meeting) > Date.now())
            .sort((a: any, b: any) => Date.parse(a.meeting) - Date.parse(b.meeting))
            .map((a: any, i: number) => (
              <div key={a.id}>
                {i === 0 && <h2>Upcoming meetings</h2>}
                <div className="record">
                  <small className="pill">{a.status}</small>
                  <h3>{a.name}</h3>
                  <p>
                    {new Date(a.meeting).toLocaleString()} · {a.details}
                  </p>
                </div>
              </div>
            ))}
          <h2>My listings</h2>
          <div className="resultGrid">
            {d.pets
              .filter((p: any) =>
                ["available", "hold", "adopted"].includes(p.status),
              )
              .map(card)}
          </div>
        </>
      )}
      {tab === "Profile" && (
        <form
          className="panel formGrid"
          onSubmit={(e) => {
            e.preventDefault();
            const vals = formData(e.currentTarget);
            const fd = new FormData(e.currentTarget);
            action(
              {
                action: "profile",
                ...vals,
                email_alerts: fd.has("email_alerts"),
                search_alerts: fd.has("search_alerts"),
              },
              "Profile updated.",
            );
          }}
        >
          <h2>Account profile &amp; alert preferences</h2>
          <label>
            Display name
            <input
              name="display_name"
              defaultValue={d.user.display_name || ""}
            />
          </label>
          <label>
            City
            <input name="city" defaultValue={d.user.city || ""} />
          </label>
          <label>
            Phone
            <input name="phone" defaultValue={d.user.phone || ""} />
          </label>
          <label>
            {postal}
            <input name="postal" defaultValue={d.user.postal || ""} />
          </label>
          <p>We use these details to fill in your adoption applications.</p>
          <Select
            name="housing"
            label="Living space"
            value={d.user.housing}
            items={["House with fenced yard", "House without fenced yard", "Apartment / Condo", "Other"]}
            empty="Select…"
          />
          <Select
            name="own_or_rent"
            label="Own or rent?"
            value={d.user.own_or_rent}
            items={["Own", "Rent (pets allowed)", "Living with family"]}
            empty="Select…"
          />
          <label>
            Other pets or children at home
            <input name="other_pets" defaultValue={d.user.other_pets || ""} />
          </label>
          <label>
            Experience with pets
            <textarea name="experience" defaultValue={d.user.experience || ""} />
          </label>
          <label>
            About you
            <textarea name="bio" defaultValue={d.user.bio || ""} />
          </label>
          <label className="check">
            <input
              type="checkbox"
              name="email_alerts"
              defaultChecked={d.user.email_alerts !== false}
            />
            Receive transactional emails for adoption applications, meetings
            &amp; listing reviews
          </label>
          <label className="check">
            <input
              type="checkbox"
              name="search_alerts"
              defaultChecked={d.user.search_alerts !== false}
            />
            Receive discovery email alerts for saved searches
          </label>
          <button className="red">Save profile</button>
        </form>
      )}
      {tab === "Profile" && <AccountData message={message} onDeleted={onDeleted} />}
      {tab === "Messages" && <Messages d={d} action={action} />}
      {tab === "Volunteering" && <Volunteering d={d} orgs={owned} action={action} />}
      {tab === "Applications" && <Compare applications={d.applications} />}
      {tab === "Favorites" && (
        <div className="resultGrid">
          {list(d.favorites, card, "Your saved pets will appear here.")}
        </div>
      )}
      {tab === "Saved searches" &&
        list(
          d.searches,
          (s: any) => (
            <div className="record" key={s.id}>
              <h3>
                {Object.values(s.filters).filter(Boolean).join(" · ") ||
                  "All adoptable pets"}
              </h3>
              <Link href={"/pets?" + new URLSearchParams(s.filters)}>
                View results
              </Link>
              <form
                className="actions"
                onSubmit={(e) => {
                  e.preventDefault();
                  const vals = formData(e.currentTarget);
                  action(
                    {
                      action: "editSearch",
                      id: s.id,
                      enabled: s.enabled,
                      filters: { ...s.filters, ...vals },
                    },
                    "Saved search updated.",
                  );
                }}
              >
                <FilterFields f={s.filters} breeds={d.breeds} />
                <button>Update search</button>
              </form>
              <div className="actions">
                <button
                  onClick={() =>
                    action(
                      { action: "editSearch", id: s.id, enabled: !s.enabled },
                      "Alert preference saved.",
                    )
                  }
                >
                  {s.enabled ? "Pause alerts" : "Resume alerts"}
                </button>
                <button
                  onClick={() =>
                    action(
                      { action: "deleteSearch", id: s.id },
                      "Unsubscribed and removed.",
                    )
                  }
                >
                  Unsubscribe & remove
                </button>
              </div>
            </div>
          ),
          "Save a search to receive new pet alerts.",
        )}
      {tab === "Applications" &&
        list(
          d.applications,
          (a: any) => (
            <Workflow
              key={a.id + a.status}
              a={a}
              d={d}
              events={(d.events || []).filter((e: any) => e.application === a.id)}
              action={action}
              message={message}
            />
          ),
          "Your adoption applications and meeting details will appear here.",
        )}
      {tab === "Listings" &&
        list(
          d.pets,
          (p: any) => (
            <div className="record" key={p.id}>
              <small className="pill">{p.status}</small>
              <h3>{p.name}</h3>
              {p.review_notes && (
                <p>
                  <strong>Moderation feedback:</strong> {p.review_notes}
                </p>
              )}
              <div className="actions">
                {["draft", "declined", "changes_requested"].includes(
                  p.status,
                ) ? (
                  <button
                    onClick={() => {
                      setEdit(p);
                      setTab("Create listing");
                    }}
                  >
                    Edit listing
                  </button>
                ) : (
                  ["available", "hold", "adopted"].includes(p.status) && (
                    <Link href={"/pets/" + p.id}>View profile</Link>
                  )
                )}
                {p.status === "available" && (
                  <button
                    onClick={() =>
                      action(
                        { action: "listingStatus", id: p.id, status: "archived" },
                        "Listing archived.",
                      )
                    }
                  >
                    Archive
                  </button>
                )}
                {p.status === "archived" && (
                  <button
                    onClick={() =>
                      action(
                        { action: "listingStatus", id: p.id, status: "available" },
                        "Listing relisted.",
                      )
                    }
                  >
                    Relist
                  </button>
                )}
              </div>
            </div>
          ),
          "Create your first listing to get started.",
        )}
      {tab === "Create listing" && (
        <Listing
          key={edit?.id || "new"}
          admin={isAdmin && !edit}
          orgs={
            isAdmin && !edit
              ? d.organizations.filter((o: any) => o.status === "approved")
              : owned
          }
          pet={edit}
          action={action}
          message={message}
          done={() => {
            setEdit(null);
            setTab("Listings");
          }}
        />
      )}
      {tab === "Organization" && (
        <>
          {(d.myInvites || []).length > 0 && (
            <section className="panel">
              <h2>Pending team invitations</h2>
              {d.myInvites.map((inv: any) => (
                <div className="record" key={inv.id}>
                  <h3>{inv.org_name}</h3>
                  <p>Role: {inv.role}</p>
                  <div className="actions">
                    <button
                      className="red"
                      onClick={() =>
                        action(
                          { action: "acceptInvite", id: inv.id },
                          `Joined ${inv.org_name}.`,
                        )
                      }
                    >
                      Accept invite
                    </button>
                    <button
                      onClick={() =>
                        action(
                          { action: "declineInvite", id: inv.id },
                          "Invitation declined.",
                        )
                      }
                    >
                      Decline
                    </button>
                  </div>
                </div>
              ))}
            </section>
          )}
          {owned.map((o: any) => (
            <div className="record" key={o.id}>
              <small className="pill">{o.status}</small>
              <h2>{o.name}</h2>
              <p>{o.description}</p>
              {(o.owner === d.user.id || o.can_team) && (
                <>
                  <form
                    className="formGrid"
                    onSubmit={(e) => {
                      e.preventDefault();
                      action(
                        {
                          action: "orgProfile",
                          id: o.id,
                          ...formData(e.currentTarget),
                        },
                        "Organization updated.",
                      );
                    }}
                  >
                    <label>
                      Organization name
                      <input name="name" defaultValue={o.name} required />
                    </label>
                    <label>
                      Public description
                      <textarea
                        name="description"
                        defaultValue={o.description}
                      />
                    </label>
                    <button>Save profile</button>
                  </form>
                  <Team o={o} d={d} action={action} />
                </>
              )}
            </div>
          ))}
          <ShelterForm admin={isAdmin} action={action} message={message} />
        </>
      )}
      {tab === "Inbox" && (
        <>
          {d.notifications.some((n: any) => !n.seen) && (
            <div className="actions">
              <button
                onClick={() =>
                  action({ action: "readAll" }, "All notifications marked read.")
                }
              >
                Mark all as read
              </button>
            </div>
          )}
          {list(
            d.notifications,
            (n: any) => (
              <div className="record" key={n.id}>
                <small>{new Date(n.created).toLocaleString()}</small>
                <h3>{n.event}</h3>
                <div className="actions">
                  <Link href={n.link}>Open record</Link>
                  {!n.seen && (
                    <button
                      onClick={() =>
                        action({ action: "read", id: n.id }, "Marked as read.")
                      }
                    >
                      Mark as read
                    </button>
                  )}
                </div>
              </div>
            ),
            "You’re all caught up.",
          )}
        </>
      )}
    </main>
  );
}
