"use client";
import ListingPreview from "./listing-preview";
import Link from "next/link";
import { useState, useEffect } from "react";
import {
  PawPrint,
  Heart,
  House,
  ArrowRight,
  MapPin,
  Search,
  ShieldCheck,
  Tag,
  Zap,
  MessageCircle,
  ChevronRight,
  Check,
  ShoppingBag,
  LayoutDashboard,
} from "lucide-react";
import { age, urgent } from "./filter";
import { postal, shop, formData } from "./client";
export function Mark() {
  return (
    <svg viewBox="0 0 52 52" aria-hidden="true">
      <path
        fill="#df202c"
        d="M26 49C18 42 2 33 2 19 2 4 19 0 26 10 35-1 51 5 51 18c0 14-16 26-25 31Z"
      />
      <g fill="#fff">
        <ellipse
          cx="15"
          cy="21"
          rx="3.5"
          ry="5"
          transform="rotate(-24 15 21)"
        />
        <ellipse cx="22" cy="16" rx="3.4" ry="5" />
        <ellipse cx="31" cy="16" rx="3.4" ry="5" />
        <ellipse cx="38" cy="21" rx="3.3" ry="5" transform="rotate(24 38 21)" />
        <path d="M17 30c2-4 5-9 9-9s8 5 10 9c2 6-4 8-9 5-6 3-12 1-10-5Z" />
      </g>
    </svg>
  );
}
export function Brand() {
  return (
    <Link className="brand" href="/" aria-label="Adopt Don’t Shop home">
      <Mark />
      <span>
        ADOPT<strong>DON’T SHOP</strong>
      </span>
    </Link>
  );
}
export function SearchBar({ pets }: { pets: any[] }) {
  const [species, setSpecies] = useState("");
  return (
    <form className="heroSearch" action="/pets">
      <label>
        Pet type
        <span>
          <PawPrint />
          <select
            name="species"
            value={species}
            onChange={(e) => setSpecies(e.target.value)}
          >
            <option value="">Any pet</option>
            {["Dog", "Cat", "Other"].map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </span>
      </label>
      <label>
        Breed
        <span>
          <PawPrint />
          <select key={species} name="breed">
            <option value="">Any breed</option>
            {[
              ...new Set(
                pets
                  .filter((p) => !species || p.species === species)
                  .map((p) => p.breed),
              ),
            ].map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </span>
      </label>
      <label>
        Location
        <span>
          <MapPin />
          <input name="location" placeholder={"City or " + postal} />
        </span>
      </label>
      <button className="red">
        <Search size={17} />
        Find a Pet
      </button>
    </form>
  );
}
export function Card({
  p,
  fav,
  onFav,
}: {
  p: any;
  fav: boolean;
  onFav: (p: any) => void;
}) {
  return (
    <article className="petCard">
      <Link href={"/pets/" + p.id} aria-label={"Meet " + p.name}>
        <div className="petPhoto">
          <img src={p.photos[0]} alt={p.name + ", " + p.breed} />
          <span className={"status " + (urgent(p) ? "urgent" : "")}>
            <i />
            {urgent(p)
              ? "Urgent"
              : p.status === "available"
                ? "Available"
                : p.status}
          </span>
        </div>
        <div className="petInfo">
          <h3>{p.name}</h3>
          <span>
            <MapPin />
            {p.city}
          </span>
          <small>
            {p.breed} · {age(p.months)}
          </small>
        </div>
      </Link>
      <button
        className={"heart " + (fav ? "liked" : "")}
        aria-label={(fav ? "Unsave " : "Save ") + p.name}
        aria-pressed={fav}
        onClick={() => onFav(p)}
      >
        <Heart size={18} fill={fav ? "currentColor" : "none"} />
      </button>
    </article>
  );
}
const benefits = [
  [
    ShieldCheck,
    "Verified shelters",
    "Connect with approved shelters and rescues.",
  ],
  [PawPrint, "Adoptable pets", "Meet dogs, cats, and other companions."],
  [Tag, "Free to list", "List a pet for adoption with zero listing fees."],
  [MapPin, "Local search", "Find a new friend close to home."],
] as const;
export function Stories({ stories }: { stories: any[] }) {
  return (
    <div className="storyGrid">
      {stories.map((s) => (
        <article key={s.id}>
          <img src={s.photo} alt={s.names} />
          <div>
            <b className="quote">&ldquo;</b>
            <p>{s.quote}</p>
            <strong>{s.names}</strong>
            {s.demo && <small>Demo story</small>}
          </div>
        </article>
      ))}
    </div>
  );
}
export function Countdown({ date }: { date: string }) {
  const [now, set] = useState(Date.now());
  useEffect(() => {
    const timer = setInterval(() => set(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  const seconds = Math.floor((Date.parse(date) - now) / 1000);
  if (seconds <= 0) return null;
  return (
    <div className="countdown">
      {[
        Math.floor(seconds / 86400),
        Math.floor(seconds / 3600) % 24,
        Math.floor(seconds / 60) % 60,
        seconds % 60,
      ].map((x, i) => (
        <span key={i}>
          <b>{String(x).padStart(2, "0")}</b>
          <small>{["Days", "Hours", "Mins", "Secs"][i]}</small>
        </span>
      ))}
    </div>
  );
}
export function Home({
  data,
  card,
}: {
  data: any;
  card: (p: any) => React.ReactNode;
}) {
  const [, tick] = useState(0);
  useEffect(() => {
    const t = setInterval(() => tick((v) => v + 1), 30000);
    return () => clearInterval(t);
  }, []);
  const pets = data.pets.filter((p: any) => p.status === "available");
  const urgentPet = pets
    .filter(urgent)
    .sort(
      (a: any, b: any) => Date.parse(a.deadline) - Date.parse(b.deadline),
    )[0];
  return (
    <>
      <section className="hero">
        <div className="wrap heroInner">
          <div className="heroCopy">
            <h1>
              Every Pet
              <br />
              Deserves a <em>Home</em>
              <Heart className="drawHeart" />
            </h1>
            <p>
              Find adoptable dogs, cats, and other pets near you
              <br className="desktop" /> from trusted shelters and rescues.
            </p>
          </div>
          <SearchBar pets={pets} />
          <div className="listCall">
            <House />
            <span>
              <b>A shelter or pet owner?</b>
              <small>Help a pet find their forever home.</small>
            </span>
            <Link href="/list" className="orange">
              List a Pet <ArrowRight size={15} />
            </Link>
          </div>
        </div>
      </section>
      <main className="wrap homeMain">
        <div className="benefits">
          {benefits.map(([Icon, title, desc]) => (
            <div key={title}>
              <Icon />
              <div>
                <b>{title}</b>
                <small>{desc}</small>
              </div>
            </div>
          ))}
        </div>
        <section>
          <div className="sectionHead">
            <h2>Featured Adoptable Pets</h2>
            <Link href="/pets">
              View all pets <ArrowRight />
            </Link>
          </div>
          <div className="petGrid">{pets.slice(0, 5).map(card)}</div>
          {!pets.length && (
            <p>New companions will appear here as they become available.</p>
          )}
        </section>
        {urgentPet && (
          <section className="urgentBanner">
            <img src={urgentPet.photos[0]} alt={urgentPet.name} />
            <div>
              <h2>
                <Zap fill="#ffb144" /> Urgent Adoptions
              </h2>
              <p>These loving pets need homes soon.</p>
              <small>Meet the companions waiting for a second chance.</small>
            </div>
            <div className="urgentAction">
              {urgentPet.demo ? (
                <small className="demoUrgent">Demo listing</small>
              ) : (
                <Countdown date={urgentPet.deadline} />
              )}
              <Link className="red" href="/pets?urgent=yes">
                View urgent pets <ArrowRight size={16} />
              </Link>
            </div>
          </section>
        )}
        <section>
          <div className="sectionHead">
            <h2>How It Works</h2>
          </div>
          <div className="steps">
            {[
              [
                Search,
                "Search",
                "Explore adoptable pets by type, breed, or location.",
              ],
              [
                MessageCircle,
                "Connect",
                "Reach out to a caregiver and arrange a meet-and-greet.",
              ],
              [
                Heart,
                "Adopt",
                "Complete the adoption and welcome your new friend home.",
              ],
            ].map(([I, t, d], i) => {
              const Icon = I as typeof Search;
              return (
                <div key={i}>
                  <i>
                    <Icon />
                  </i>
                  <span>
                    <b>
                      {i + 1}. {String(t)}
                    </b>
                    <small>{String(d)}</small>
                  </span>
                  {i < 2 && <ChevronRight />}
                </div>
              );
            })}
          </div>
        </section>
        <section className="shelterPromo">
          <div className="laptop">
            <ListingPreview
              pets={pets.filter(
                (p: any) => p.org === pets.find((x: any) => x.org)?.org,
              )}
            />
          </div>
          <div>
            <h2>For Shelters &amp; Rescues</h2>
            <p>Reach more adopters. Find more forever homes.</p>
            {[
              "List pets for free, with no listing fees.",
              "Manage applications and meet-and-greets.",
              "Share your adoptable pets with local families.",
            ].map((t) => (
              <small key={t}>
                <Check />
                {t}
              </small>
            ))}
            <Link href="/organizations/new" className="orange">
              List a Pet <ArrowRight size={16} />
            </Link>
          </div>
        </section>
        {shop && (
          <section className="shopBanner">
            <ShoppingBag />
            <h2>Shop to Support</h2>
            <p>Discover gifts for people who love pets.</p>
            <img
              src="/media/shop.webp"
              alt="Illustration of paw-print and heart-themed gifts"
            />
            <a className="red" href={shop}>
              Shop now <ArrowRight />
            </a>
          </section>
        )}
        <section>
          <div className="sectionHead">
            <h2>
              Happy Tails <Heart />
            </h2>
            <Link href="/stories">
              Read more stories <ArrowRight />
            </Link>
          </div>
          <Stories stories={data.stories.slice(0, 3)} />
        </section>
      </main>
    </>
  );
}
