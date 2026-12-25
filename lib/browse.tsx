"use client";
import { useState, useRef, useEffect } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Heart,
  MapPin,
  ArrowLeft,
  Share2,
  Flag,
  Search,
  SlidersHorizontal,
  Clock,
  Calendar,
  PawPrint,
  ArrowUpDown,
  Dog,
  Cat,
  Sparkles,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
} from "lucide-react";
import { api, formData, postal } from "./client";
import { currency, distanceUnit, money } from "./region";
import { age, matches, urgent, daysLeft } from "./filter";

export function Select({
  name,
  label,
  items,
  value = "",
  empty = "Any",
}: {
  name: string;
  label: string;
  items: string[];
  value?: string;
  empty?: string;
}) {
  return (
    <label>
      {label}
      <select name={name} defaultValue={value}>
        <option value="">{empty}</option>
        {items.map((i) => (
          <option key={i}>{i}</option>
        ))}
      </select>
    </label>
  );
}

export function FilterFields({
  f,
  breeds,
}: {
  f: Record<string, string>;
  breeds: string[];
}) {
  return (
    <>
      <label>
        Keyword
        <input name="q" defaultValue={f.q} />
      </label>
      <label>
        City or {postal}
        <input name="location" defaultValue={f.location} />
      </label>
      {[
        ["distance", `Distance (${distanceUnit})`, ["5", "10", "25", "50", "100"]],
        ["species", "Pet type", ["Dog", "Cat", "Other"]],
        ["breed", "Breed", [...new Set([...breeds, f.breed].filter(Boolean))]],
        ["age", "Age", ["Young", "Adult", "Senior"]],
        ["sex", "Sex", ["Male", "Female"]],
        ["size", "Size", ["Small", "Medium", "Large"]],
        ["compat", "Good with", ["Children", "Dogs", "Cats"]],
        ["needs", "Special needs", ["yes"]],
        ["vaccinated", "Vaccinated", ["yes"]],
        ["sterilized", "Spayed or neutered", ["yes"]],
        ["house_trained", "House-trained", ["yes"]],
        ["mixed", "Mixed breed", ["yes"]],
        ["source", "Listing source", ["Shelter", "Private owner"]],
        ["urgent", "Urgent only", ["yes"]],
      ].map(([k, l, items]: any) => (
        <Select key={k} name={k} label={l} items={items} value={f[k]} />
      ))}
    </>
  );
}

const speciesMeta = [
  { key: "Dog", label: "Dogs", Icon: Dog },
  { key: "Cat", label: "Cats", Icon: Cat },
  { key: "Other", label: "Other Pets", Icon: Sparkles },
] as const;

export function Browse({
  data,
  card,
  action,
}: {
  data: any;
  card: any;
  action: any;
}) {
  const params = useSearchParams(),
    router = useRouter();
  const f = Object.fromEntries(params.entries());
  const allPlaces = [...data.places, ...data.pets];

  const [alerts, setAlerts] = useState(false);
  const [quickFilter, setQuickFilter] = useState<"" | "soon" | "foster">("");
  const [sortBy, setSortBy] = useState<"deadline" | "newest" | "age" | "name">("deadline");
  const [visibleCount, setVisibleCount] = useState(9);

  // Base matches without species so species tabs show accurate counts
  const fNoSpecies = { ...f };
  delete fNoSpecies.species;
  const applyQuick = (list: any[]) =>
    list.filter((p: any) => {
      if (quickFilter === "soon") {
        const d = daysLeft(p);
        return d !== null && d <= 7;
      }
      if (quickFilter === "foster") {
        return Boolean(p.needs || !p.org);
      }
      return true;
    });

  const baseNoUrgent = { ...fNoSpecies };
  delete baseNoUrgent.urgent;
  const allMatchingBase = data.pets.filter((p: any) =>
    matches(p, baseNoUrgent, allPlaces),
  );
  const urgentCount = allMatchingBase.filter(urgent).length;
  const soonCount = allMatchingBase.filter((p: any) => {
    const d = daysLeft(p);
    return d !== null && d <= 7;
  }).length;
  const fosterCount = allMatchingBase.filter(
    (p: any) => p.needs || !p.org,
  ).length;

  const speciesBase = applyQuick(
    data.pets.filter((p: any) => matches(p, fNoSpecies, allPlaces)),
  );

  const filtered = applyQuick(
    data.pets.filter((p: any) => matches(p, f, allPlaces)),
  );

  const sorted = [...filtered].sort((a: any, b: any) => {
    if (sortBy === "deadline") {
      const da = daysLeft(a) ?? 99999;
      const db = daysLeft(b) ?? 99999;
      if (da !== db) return da - db;
      return a.name.localeCompare(b.name);
    }
    if (sortBy === "newest")
      return Date.parse(b.created) - Date.parse(a.created);
    if (sortBy === "age") return (a.months || 0) - (b.months || 0);
    return a.name.localeCompare(b.name);
  });

  const shown = sorted.slice(0, visibleCount);
  const hasMore = sorted.length > visibleCount;

  const pushFilter = (patch: Record<string, string | null>) => {
    const q = new URLSearchParams(params.toString());
    Object.entries(patch).forEach(([k, v]) => {
      if (!v) q.delete(k);
      else q.set(k, v);
    });
    const qs = q.toString();
    router.push(qs ? "/pets?" + qs : "/pets");
  };

  // Group displayed pets by species for the sectioned layout
  const groups = speciesMeta
    .map((m) => ({
      ...m,
      pets: shown.filter(
        (p: any) => p.species?.toLowerCase() === m.key.toLowerCase(),
      ),
      totalInTab: speciesBase.filter(
        (p: any) => p.species?.toLowerCase() === m.key.toLowerCase(),
      ).length,
    }));

  const visibleGroups = groups.filter((g) => g.pets.length > 0);
  const totalPages = Math.max(1, Math.ceil(sorted.length / 9));

  return (
    <main className="wrap inside">
      <span className="crumb">
        <Link href="/">Home</Link> / {f.urgent ? "Urgent Pets" : "Find a pet"}
      </span>
      <h1>{f.urgent ? "Urgent adoptions" : "Find your next companion"}</h1>
      <div className="browse">
        <form
          key={params.toString()}
          className="panel formGrid filters"
          onSubmit={(e) => {
            e.preventDefault();
            const q = new URLSearchParams();
            Object.entries(formData(e.currentTarget)).forEach(([k, v]) => {
              if (v) q.set(k, v);
            });
            router.push("/pets?" + q);
          }}
        >
          <h2>
            <SlidersHorizontal size={20} /> Search filters
          </h2>
          <FilterFields f={f} breeds={data.pets.map((p: any) => p.breed)} />
          <button className="red">
            <Search size={15} />
            Find pets
          </button>
          <Link href="/pets">Clear filters</Link>
        </form>

        <section className="browseMain">
          <div className="browseToolbar">
            <div className="quickPills">
              <button
                type="button"
                className={
                  "filterPill " + (f.urgent === "yes" && !quickFilter ? "activeUrgent" : "")
                }
                onClick={() => {
                  setQuickFilter("");
                  pushFilter({ urgent: f.urgent === "yes" ? null : "yes" });
                }}
              >
                <Clock size={15} />
                All Urgent ({urgentCount})
              </button>
              <button
                type="button"
                className={
                  "filterPill " + (quickFilter === "soon" ? "active" : "")
                }
                onClick={() =>
                  setQuickFilter(quickFilter === "soon" ? "" : "soon")
                }
              >
                <Calendar size={15} />7 Days or Less ({soonCount})
              </button>
              <button
                type="button"
                className={
                  "filterPill " + (quickFilter === "foster" ? "active" : "")
                }
                onClick={() =>
                  setQuickFilter(quickFilter === "foster" ? "" : "foster")
                }
              >
                <PawPrint size={15} />
                Needs Foster ({fosterCount})
              </button>
            </div>

            <div className="toolbarDivider" aria-hidden="true" />

            <label className="sortControl">
              <ArrowUpDown size={15} />
              <select
                aria-label="Sort pets"
                value={sortBy}
                onChange={(e) =>
                  setSortBy(e.target.value as typeof sortBy)
                }
              >
                <option value="deadline">Sort by Soonest Deadline</option>
                <option value="newest">Sort by Newest</option>
                <option value="age">Sort by Youngest</option>
                <option value="name">Sort by Name (A–Z)</option>
              </select>
            </label>
          </div>

          <div className="speciesTabs" role="tablist" aria-label="Filter by species">
            {groups.map(({ key, label, Icon, totalInTab }) => {
              const active = f.species?.toLowerCase() === key.toLowerCase();
              return (
                <button
                  key={key}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  className={"speciesTab " + (active ? "active" : "")}
                  onClick={() =>
                    pushFilter({ species: active ? null : key })
                  }
                >
                  <Icon size={17} />
                  {label} ({totalInTab})
                </button>
              );
            })}
          </div>

          <div className="resultHead browseMetaBar">
            <p className="resultCount">
              Showing <strong>{sorted.length}</strong> adoptable{" "}
              {sorted.length === 1 ? "pet" : "pets"}
            </p>
            <div className="saveSearchRow">
              <label className="check">
                <input
                  type="checkbox"
                  checked={alerts}
                  onChange={(e) => setAlerts(e.target.checked)}
                />{" "}
                Email alerts
              </label>
              <button
                type="button"
                className="saveSearchBtn"
                onClick={() =>
                  action(
                    { action: "saveSearch", filters: f, enabled: alerts },
                    "Search saved.",
                  )
                }
              >
                Save search
              </button>
            </div>
          </div>

          {visibleGroups.length ? (
            <div className="speciesGroups">
              {visibleGroups.map(({ key, label, Icon, pets }) => (
                <div key={key} className="speciesGroup">
                  <div className="speciesGroupHead">
                    <Icon size={19} />
                    <h2>
                      {label} ({pets.length})
                    </h2>
                    <span className="groupRule" aria-hidden="true" />
                  </div>
                  <div className="resultGrid">{pets.map(card)}</div>
                </div>
              ))}
            </div>
          ) : (
            <div className="empty">
              <Search />
              <h3>No pets match these filters</h3>
              <p>Try a nearby city or choose a different breed.</p>
              <Link
                href="/pets"
                onClick={() => setQuickFilter("")}
              >
                See all pets
              </Link>
            </div>
          )}

          {sorted.length > 0 && (
            <div className="browsePager">
              <div className="pageNumbers" aria-label="Pagination">
                <button
                  type="button"
                  className="pageBtn"
                  disabled={visibleCount <= 9}
                  aria-label="Previous page"
                  onClick={() => setVisibleCount((c) => Math.max(9, c - 9))}
                >
                  <ChevronLeft size={15} />
                </button>
                {Array.from({ length: totalPages }, (_, i) => i + 1).map(
                  (n) => (
                    <button
                      key={n}
                      type="button"
                      className={
                        "pageBtn " +
                        (Math.ceil(visibleCount / 9) === n ? "active" : "")
                      }
                      onClick={() => setVisibleCount(n * 9)}
                    >
                      {n}
                    </button>
                  ),
                )}
                <button
                  type="button"
                  className="pageBtn"
                  disabled={!hasMore}
                  aria-label="Next page"
                  onClick={() => setVisibleCount((c) => c + 9)}
                >
                  <ChevronRight size={15} />
                </button>
              </div>

              {hasMore && (
                <button
                  type="button"
                  className="loadMoreBtn"
                  onClick={() => setVisibleCount((c) => c + 9)}
                >
                  Load More Pets <ChevronDown size={15} />
                </button>
              )}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}

export function Profile({
  p,
  fav,
  onFav,
  action,
  message,
  account,
  similar,
  login,
}: {
  account: any;
  similar: React.ReactNode[];
  login: (next: string) => void;
  p: any;
  fav: boolean;
  onFav: any;
  action: any;
  message: any;
}) {
  const params = useSearchParams();
  const [photo, setPhoto] = useState(0);
  const [mode, setMode] = useState(
    ["foster", "apply", "ask"].includes(params.get("intent") || "")
      ? params.get("intent")!
      : "",
  );
  // Sign in first, then return to this pet with the same form open.
  const start = (next: string) => {
    if (!account) return login(`/pets/${p.id}?intent=${next}`);
    setMode(mode === next ? "" : next);
  };
  const panelRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (mode && panelRef.current) {
      panelRef.current.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
  }, [mode]);
  const days = daysLeft(p);

  const shareStory = async () => {
    const shareText = `Meet ${p.name}, a ${age(p.months)} old ${p.breed} in ${p.city} looking for a loving home!`;
    const shareUrl = typeof window !== "undefined" ? location.href : "";
    if (typeof navigator !== "undefined" && navigator.share) {
      try {
        await navigator.share({
          title: `Meet ${p.name}`,
          text: shareText,
          url: shareUrl,
        });
        return;
      } catch {
        // Fall back to clipboard copy if share sheet is dismissed or unavailable
      }
    }
    try {
      await navigator.clipboard.writeText(shareUrl);
      message(`${p.name}'s story link copied to share.`);
    } catch {
      message(shareUrl);
    }
  };

  return (
    <main className="wrap inside">
      <Link className="crumb" href="/pets">
        <ArrowLeft size={15} /> Back to adoptable pets
      </Link>
      <div className="profile">
        <div>
          <img className="portrait" src={p.photos[photo]} alt={p.name} />
          {p.photos.length > 1 && (
            <div className="thumbs">
              {p.photos.map((s: string, i: number) => (
                <button key={s} onClick={() => setPhoto(i)}>
                  <img src={s} alt={"View photo " + (i + 1)} />
                </button>
              ))}
            </div>
          )}
        </div>
        <section>
          <small className="pill">
            {p.status} {p.demo ? "· Demo listing" : ""}
          </small>
          <h1>Meet {p.name}</h1>
          <p>
            <MapPin size={17} /> {p.city}
          </p>
          <h2>{p.breed}</h2>
          <p>
            {age(p.months)} · {p.sex} · {p.size}
          </p>
          <p>{p.story}</p>
          <h3>Health &amp; compatibility</h3>
          <p>
            {p.health || "Ask the caregiver for health information."}{" "}
            {p.needs ? "Has special care needs." : ""}{" "}
            {p.compat.length ? "Good with " + p.compat.join(", ") + "." : ""}
          </p>
          <dl className="facts">
            {[
              ["Vaccinated", p.vaccinated],
              ["Spayed or neutered", p.sterilized],
              ["House-trained", p.house_trained],
              ["Mixed breed", p.mixed],
              ["Weight", p.weight_kg && p.weight_kg + " kg"],
              ["Energy", p.energy],
              ["Adoption fee", p.fee_cents ? money(p.fee_cents) : "None listed"],
            ].map(([k, v]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd>{v === true ? "Yes" : v === false ? "No" : v || "Ask caregiver"}</dd>
              </div>
            ))}
          </dl>
          {p.requirements && (
            <>
              <h3>The home {p.name} needs</h3>
              <p>{p.requirements}</p>
            </>
          )}
          {p.rehome_reason && (
            <>
              <h3>Reason for rehoming</h3>
              <p>{p.rehome_reason}</p>
            </>
          )}
          <h3>Caregiver</h3>
          <p>
            {p.org ? (
              <Link className="textLink" href={"/shelters/" + p.org}>{p.caregiver}</Link>
            ) : (
              "Private owner"
            )}
          </p>

          <div className="profileActionCard">
            {days !== null && (
              <div className="profileUrgency">
                <strong className="profileDaysLeft">
                  <Clock size={15} /> {days} {days === 1 ? "day" : "days"}{" "}
                  remaining
                </strong>
                <p>
                  Help {p.name} find a loving home before their
                  reviewed deadline.
                </p>
              </div>
            )}

            <div className="profileCtaStack">
              {p.status === "available" && (
                <button
                  type="button"
                  className="red profileBtnPrimary"
                  onClick={() => start("apply")}
                >
                  Adopt Me
                </button>
              )}
              {p.status === "available" && (
                <button
                  type="button"
                  className="profileBtnOutline"
                  onClick={() => start("foster")}
                >
                  Foster Me
                </button>
              )}
              <button
                type="button"
                className="profileBtnOutline"
                onClick={() => start("ask")}
              >
                Ask a Question
              </button>
              <button
                type="button"
                className="profileBtnOutline"
                onClick={() => setMode(mode === "donate" ? "" : "donate")}
              >
                Donate to My Rescue
              </button>
              <button
                type="button"
                className="profileBtnOutline"
                onClick={shareStory}
              >
                Share My Story
              </button>
            </div>

            <div className="profileUtilityRow">
              <button type="button" onClick={() => onFav(p)}>
                <Heart size={16} fill={fav ? "currentColor" : "none"} />
                {fav ? "Saved" : "Favorite"}
              </button>
              <button
                type="button"
                onClick={() => setMode(mode === "report" ? "" : "report")}
              >
                <Flag size={15} />
                Report
              </button>
            </div>
          </div>

          <div ref={panelRef}>
          {mode === "donate" && (
            <div className="panel donatePanel">
              <h3>Support {p.caregiver || "this caregiver"}</h3>
              <p>
                Every contribution helps cover food, veterinary care, and
                shelter support for {p.name} and other rescue pets. This records a
                pledge. No payment is taken here.
              </p>
              <div className="donateAmounts">
                {[15, 25, 50, 100].map((amt) => (
                  <button
                    key={amt}
                    type="button"
                    className="outlineBtn"
                    onClick={async () => {
                      try {
                        await api({ action: "donate", pet: p.id, amount: amt });
                        message(
                          `Thank you! Your ${currency}${amt} pledge for ${p.caregiver || p.name} has been recorded.`,
                        );
                        setMode("");
                      } catch (err: any) {
                        message(err.message);
                      }
                    }}
                  >
                    {currency}
                    {amt}
                  </button>
                ))}
              </div>
              <div className="actions">
                <Link href="/shelters" className="orange">
                  View rescue details
                </Link>
                <button type="button" onClick={() => setMode("")}>
                  Close
                </button>
              </div>
            </div>
          )}

          {mode === "ask" && account && (
            <form
              className="panel formGrid"
              onSubmit={async (e) => {
                e.preventDefault();
                if (
                  await action(
                    { action: "message", pet: p.id, ...formData(e.currentTarget) },
                    "Question sent. Replies appear under Messages in your dashboard.",
                  )
                )
                  setMode("");
              }}
            >
              <label>
                Your question about {p.name}
                <textarea name="body" required maxLength={2000} />
              </label>
              <button className="red">Send question</button>
              <button type="button" onClick={() => setMode("")}>
                Cancel
              </button>
            </form>
          )}
          {((["apply", "foster"].includes(mode) && account) || mode === "report") && (
            <form
              key={mode + "-" + (account?.id || "")}
              className="panel formGrid"
              onSubmit={async (e) => {
                e.preventDefault();
                const vals = formData(e.currentTarget);
                const isFoster = mode === "foster";
                const payload =
                  mode === "report"
                    ? { action: "report", pet: p.id, reason: vals.reason }
                    : {
                        action: "apply",
                        pet: p.id,
                        message: isFoster
                          ? `[Foster Application] ${vals.message}`
                          : vals.message,
                        applicant_details: {
                          intent: isFoster ? "foster" : "adopt",
                          full_name: vals.full_name || account?.display_name || "",
                          phone: vals.phone || account?.phone || "",
                          housing: vals.housing || account?.housing || "",
                          own_or_rent: vals.own_or_rent || account?.own_or_rent || "",
                          other_pets: vals.other_pets || account?.other_pets || "",
                        },
                      };
                const ok = await action(
                  payload,
                  mode === "report"
                    ? "Report received."
                    : isFoster
                      ? "Foster application submitted."
                      : "Application submitted.",
                );
                if (ok) setMode("");
              }}
            >
              {mode !== "report" && (
                <>
                  <p className="sessionNote">
                    Signed in as{" "}
                    <strong>{account?.display_name || account?.email}</strong>
                    {account?.display_name && account?.email
                      ? ` (${account.email})`
                      : ""}{" "}
                    · Your saved profile details are pre-filled and synced for future applications.
                  </p>
                  <label>
                    Your full name
                    <input name="full_name" required autoComplete="name" defaultValue={account?.display_name} />
                  </label>
                  <label>
                    Phone number
                    <input name="phone" type="tel" required autoComplete="tel" defaultValue={account?.phone} />
                  </label>
                  <label>
                    Living space
                    <select name="housing" required defaultValue={account?.housing || ""}>
                      <option value="" disabled>Select housing…</option>
                      <option value="House with fenced yard">House with fenced yard</option>
                      <option value="House without fenced yard">House without fenced yard</option>
                      <option value="Apartment / Condo">Apartment / Condo</option>
                      <option value="Other">Other</option>
                    </select>
                  </label>
                  <label>
                    Own or rent?
                    <select name="own_or_rent" required defaultValue={account?.own_or_rent || ""}>
                      <option value="" disabled>Select…</option>
                      <option value="Own">Own</option>
                      <option value="Rent (pets allowed)">Rent (pets allowed)</option>
                      <option value="Living with family">Living with family</option>
                    </select>
                  </label>
                  <label>
                    Other pets or children at home
                    <input
                      name="other_pets"
                      defaultValue={account?.other_pets}
                      placeholder="e.g. 1 calm cat, no children"
                    />
                  </label>
                </>
              )}
              <label>
                {mode === "apply"
                  ? `Tell the caregiver about your home for ${p.name}`
                  : mode === "foster"
                    ? `Tell the caregiver about your foster availability for ${p.name}`
                    : "Why are you reporting this listing?"}
                <textarea
                  required
                  name={mode === "report" ? "reason" : "message"}
                />
              </label>
              {mode !== "report" && (
                <label className="check">
                  <input type="checkbox" required /> Share these details with the caregiver
                  and site moderators to review my application.
                </label>
              )}
              <button className="red">
                {mode === "apply"
                  ? "Submit adoption application"
                  : mode === "foster"
                    ? "Submit foster application"
                    : "Submit report"}
              </button>
              <button type="button" onClick={() => setMode("")}>
                Cancel
              </button>
            </form>
          )}
          </div>
        </section>
      </div>
      {similar.length > 0 && (
        <section className="similar">
          <h2>Similar pets</h2>
          <div className="resultGrid">{similar}</div>
        </section>
      )}
    </main>
  );
}
