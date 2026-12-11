"use client";
import { useState } from "react";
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
} from "lucide-react";
import { formData, postal } from "./client";
import { age, matches } from "./filter";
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
      {" "}
      <label>
        City or {postal}
        <input name="location" defaultValue={f.location} />
      </label>
      {[
        ["distance", "Distance (miles)", ["5", "10", "25", "50", "100"]],
        ["species", "Pet type", ["Dog", "Cat", "Other"]],
        ["breed", "Breed", [...new Set([...breeds, f.breed].filter(Boolean))]],
        ["age", "Age", ["Young", "Adult", "Senior"]],
        ["sex", "Sex", ["Male", "Female"]],
        ["size", "Size", ["Small", "Medium", "Large"]],
        ["compat", "Good with", ["Children", "Dogs", "Cats"]],
        ["needs", "Special needs", ["yes"]],
        ["source", "Listing source", ["Shelter", "Private owner"]],
        ["urgent", "Urgent only", ["yes"]],
      ].map(([k, l, items]: any) => (
        <Select key={k} name={k} label={l} items={items} value={f[k]} />
      ))}
    </>
  );
}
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
  const f = Object.fromEntries(params.entries()),
    pets = data.pets.filter((p: any) =>
      matches(p, f, [...data.places, ...data.pets]),
    ),
    [alerts, setAlerts] = useState(false);
  return (
    <main className="wrap inside">
      <span className="crumb">
        <Link href="/">Home</Link> / Find a pet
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
        <section>
          <div className="resultHead">
            <h2>
              {pets.length} adoptable {pets.length === 1 ? "pet" : "pets"}
            </h2>
            <button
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
          <label className="check">
            <input
              type="checkbox"
              checked={alerts}
              onChange={(e) => setAlerts(e.target.checked)}
            />{" "}
            Email me when new pets match this search
          </label>
          {pets.length ? (
            <div className="resultGrid">{pets.map(card)}</div>
          ) : (
            <div className="empty">
              <Search />
              <h3>No pets match these filters</h3>
              <p>Try a nearby city or choose a different breed.</p>
              <Link href="/pets">See all pets</Link>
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
}: {
  p: any;
  fav: boolean;
  onFav: any;
  action: any;
  message: any;
}) {
  const [photo, setPhoto] = useState(0),
    [mode, setMode] = useState("");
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
          <h3>Health & compatibility</h3>
          <p>
            {p.health || "Ask the caregiver for health information."}{" "}
            {p.needs ? "Has special care needs." : ""}{" "}
            {p.compat.length ? "Good with " + p.compat.join(", ") + "." : ""}
          </p>
          <h3>Caregiver</h3>
          <p>{p.caregiver || "Private owner"}</p>
          <div className="actions">
            {p.status === "available" && (
              <button className="red" onClick={() => setMode("apply")}>
                Apply to adopt
              </button>
            )}
            <button onClick={() => onFav(p)}>
              <Heart size={16} fill={fav ? "currentColor" : "none"} />
              {fav ? "Saved" : "Favorite"}
            </button>
            <button
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(location.href);
                  message("Profile link copied.");
                } catch {
                  message(location.href);
                }
              }}
            >
              <Share2 size={15} />
              Share
            </button>
            <button onClick={() => setMode("report")}>
              <Flag size={15} />
              Report
            </button>
          </div>
          {mode && (
            <form
              className="panel formGrid"
              onSubmit={async (e) => {
                e.preventDefault();
                const ok = await action(
                  { action: mode, pet: p.id, ...formData(e.currentTarget) },
                  mode === "apply"
                    ? "Application submitted."
                    : "Report received.",
                );
                if (ok) setMode("");
              }}
            >
              <label>
                {mode === "apply"
                  ? "Tell the caregiver about your home"
                  : "Why are you reporting this listing?"}
                <textarea
                  required
                  name={mode === "apply" ? "message" : "reason"}
                />
              </label>
              <button className="red">
                Submit {mode === "apply" ? "application" : "report"}
              </button>
              <button type="button" onClick={() => setMode("")}>
                Cancel
              </button>
            </form>
          )}
        </section>
      </div>
    </main>
  );
}
