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
  MessageCircle,
  ChevronRight,
  Check,
  ShoppingBag,
  Clock,
  Calendar,
  Building2,
  Share2,
  Dog,
  Cat,
  CheckCircle2,
} from "lucide-react";
import { age, urgent, daysLeft } from "./filter";
import { postal, shop } from "./client";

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
  onShare,
  variant = "detailed",
}: {
  p: any;
  fav: boolean;
  onFav: (p: any) => void;
  onShare?: (p: any) => void;
  variant?: "compact" | "detailed";
}) {
  const days = daysLeft(p);
  const isFoster = !days && (p.needs || !p.org);

  if (variant === "compact") {
    return (
      <article className="petCard petCardCompact">
        <div className="compactPhotoCol">
          <Link
            href={"/pets/" + p.id}
            aria-label={"Meet " + p.name}
            className="petPhoto compactPhoto"
          >
            <img src={p.photos[0]} alt={p.name + ", " + p.breed} />
          </Link>
          {days !== null && (
            <span className="daysChip">
              <Clock size={12} />
              {days} {days === 1 ? "Day" : "Days"} Left
            </span>
          )}
        </div>
        <div className="compactInfo">
          {days !== null ? (
            <span className="badgePill badgeUrgent">
              <Clock size={11} /> Urgent
            </span>
          ) : isFoster ? (
            <span className="badgePill badgeFoster">
              <PawPrint size={11} /> Needs Foster
            </span>
          ) : (
            <span className="badgePill badgeSafe">
              <CheckCircle2 size={11} /> Safe Today
            </span>
          )}
          <div className="petTitleRow">
            <Link href={"/pets/" + p.id} className="petNameLink">
              <h3>{p.name}</h3>
            </Link>
            <button
              type="button"
              className={"inlineHeart " + (fav ? "liked" : "")}
              aria-label={(fav ? "Unsave " : "Save ") + p.name}
              aria-pressed={fav}
              onClick={() => onFav(p)}
            >
              <Heart size={16} fill={fav ? "currentColor" : "none"} />
            </button>
          </div>
          <p className="petBreed">{p.breed}</p>
          <div className="petMetaList">
            <span>
              <Calendar size={12} /> {age(p.months)} old
            </span>
            <span>
              <MapPin size={12} /> {p.city}
            </span>
          </div>
          <Link
            href={"/pets/" + p.id}
            className="cardChevron"
            aria-hidden="true"
            tabIndex={-1}
          >
            <ChevronRight size={15} />
          </Link>
        </div>
      </article>
    );
  }

  return (
    <article className="petCard petCardDetailed">
      <div className="detailedTop">
        <Link
          href={"/pets/" + p.id}
          aria-label={"Meet " + p.name}
          className="petPhoto detailedPhoto"
        >
          <img src={p.photos[0]} alt={p.name + ", " + p.breed} />
        </Link>
        <div className="detailedInfo">
          <div className="petTitleRow">
            <Link href={"/pets/" + p.id} className="petNameLink">
              <h3>{p.name}</h3>
            </Link>
            <button
              type="button"
              className={"inlineHeart " + (fav ? "liked" : "")}
              aria-label={(fav ? "Unsave " : "Save ") + p.name}
              aria-pressed={fav}
              onClick={() => onFav(p)}
            >
              <Heart size={17} fill={fav ? "currentColor" : "none"} />
            </button>
          </div>
          <p className="petBreed">{p.breed}</p>
          <div className="petMetaList">
            <span>
              <Calendar size={13} /> {age(p.months)} old
            </span>
            <span>
              <MapPin size={13} /> {p.city}
            </span>
            <span>
              <Building2 size={13} /> {p.caregiver || "Private owner"}
            </span>
          </div>
        </div>
      </div>

      {days !== null ? (
        <div className="detailedStrip stripUrgent">
          <strong>
            <Clock size={14} /> {days} {days === 1 ? "Day" : "Days"} Left
          </strong>
          <span>
            {days <= 5 ? "At risk after countdown" : "Until euthanasia review"}
          </span>
        </div>
      ) : isFoster ? (
        <div className="detailedStrip stripFoster">
          <strong>
            <PawPrint size={14} /> Needs Foster
          </strong>
          <span>Temporary home needed</span>
        </div>
      ) : (
        <div className="detailedStrip stripSafe">
          <strong>
            <CheckCircle2 size={14} /> Safe Today
          </strong>
          <span>Ready for adoption</span>
        </div>
      )}

      <div className="detailedActions">
        <Link href={"/pets/" + p.id} className="orange actionMain">
          <PawPrint size={14} /> Adopt
        </Link>
        <Link
          href={"/pets/" + p.id + "?intent=foster"}
          className="outlineBtn"
        >
          <House size={14} /> Foster
        </Link>
        <button
          type="button"
          className="outlineBtn"
          onClick={() => onShare?.(p)}
        >
          <Share2 size={14} /> Share
        </button>
      </div>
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
  onFav,
  onShare,
}: {
  data: any;
  onFav: (p: any) => void;
  onShare: (p: any) => void;
}) {
  const [, tick] = useState(0);
  useEffect(() => {
    const t = setInterval(() => tick((v) => v + 1), 30000);
    return () => clearInterval(t);
  }, []);

  const pets = data.pets.filter((p: any) => p.status === "available");
  const urgentPets = pets
    .filter(urgent)
    .sort(
      (a: any, b: any) => Date.parse(a.deadline) - Date.parse(b.deadline),
    );
  const featured = urgentPets[0] || pets[0];
  const featuredDays = featured ? daysLeft(featured) : null;
  const featuredFav = featured ? data.favorites.includes(featured.id) : false;

  // Show 4 other pets in the "More Pets Waiting for a Home" row, prioritizing a mix with urgent
  const remaining = featured
    ? pets.filter((p: any) => p.id !== featured.id)
    : pets;
  const morePets = [
    ...remaining.filter(urgent),
    ...remaining.filter((p: any) => !urgent(p)),
  ].slice(0, 4);

  return (
    <>
      <section className="hero">
        <div className="wrap heroInner">
          <div className="heroCopy">
            <h1>
              Every Pet Deserves
              <br />a Home
              <Heart className="drawHeart" />
            </h1>
            <p className="heroSubtitle">
              Help shelter pets get adopted before it&apos;s too late.
            </p>
            <svg
              className="heroUnderline"
              viewBox="0 0 180 12"
              fill="none"
              aria-hidden="true"
            >
              <path
                d="M3 8.5C42 2.5 118 2 177 6"
                stroke="currentColor"
                strokeWidth="3.2"
                strokeLinecap="round"
              />
            </svg>
            <div className="heroCtas">
              <Link href="/pets?species=Dog" className="heroPill">
                <Dog size={18} />
                Find a Dog
                <ChevronRight size={15} />
              </Link>
              <Link href="/pets?species=Cat" className="heroPill">
                <Cat size={18} />
                Find a Cat
                <ChevronRight size={15} />
              </Link>
              <Link href="/pets?urgent=yes" className="heroPill heroPillUrgent">
                <Clock size={17} />
                View Urgent Pets
                <ChevronRight size={15} />
              </Link>
            </div>
          </div>
        </div>
      </section>

      <main className="wrap homeMain">
        {featured && (
          <section className="featuredUrgentWrap" aria-label="Featured urgent pet">
            <article className="featuredUrgent">
              <Link
                href={"/pets/" + featured.id}
                aria-label={"Meet " + featured.name}
                className="petPhoto featuredPhoto"
              >
                <img
                  src={featured.photos[0]}
                  alt={featured.name + ", " + featured.breed}
                />
                {featuredDays !== null && (
                  <span className="urgentCorner">
                    <Clock size={13} /> URGENT: AT RISK
                  </span>
                )}
              </Link>

              <div className="featuredBody">
                <div className="featuredTitleRow">
                  <Link href={"/pets/" + featured.id}>
                    <h2>{featured.name}</h2>
                  </Link>
                  <button
                    type="button"
                    className={"inlineHeart " + (featuredFav ? "liked" : "")}
                    aria-label={
                      (featuredFav ? "Unsave " : "Save ") + featured.name
                    }
                    aria-pressed={featuredFav}
                    onClick={() => onFav(featured)}
                  >
                    <Heart
                      size={21}
                      fill={featuredFav ? "currentColor" : "none"}
                    />
                  </button>
                </div>
                <p className="featuredBreed">{featured.breed}</p>
                <div className="featuredMeta">
                  <span>
                    <Calendar size={14} /> {age(featured.months)} old
                  </span>
                  <span>
                    <MapPin size={14} />{" "}
                    {featured.caregiver
                      ? `${featured.caregiver}, ${featured.city}`
                      : featured.city}
                  </span>
                </div>
                <p className="featuredStory">{featured.story}</p>
              </div>

              <div className="featuredAside">
                {featuredDays !== null ? (
                  <div className="featuredTimer">
                    <div className="featuredTimerHead">
                      <Clock size={34} />
                      <div>
                        <strong>
                          {featuredDays}{" "}
                          {featuredDays === 1 ? "Day" : "Days"} Left
                        </strong>
                        <span>Until Euthanasia Review</span>
                      </div>
                    </div>
                    <p>
                      If {featured.name} isn&apos;t adopted or placed in a
                      foster home within {featuredDays}{" "}
                      {featuredDays === 1 ? "day" : "days"}, they will be{" "}
                      <b>at risk of euthanasia.</b>
                    </p>
                  </div>
                ) : (
                  <div className="featuredTimer featuredTimerSafe">
                    <div className="featuredTimerHead">
                      <CheckCircle2 size={32} />
                      <div>
                        <strong>Ready to Adopt</strong>
                        <span>Waiting for a Forever Home</span>
                      </div>
                    </div>
                    <p>
                      Reach out to{" "}
                      <b>{featured.caregiver || "their caregiver"}</b> to
                      schedule a meet-and-greet with {featured.name}.
                    </p>
                  </div>
                )}

                <div className="featuredActions">
                  <Link href={"/pets/" + featured.id} className="orange">
                    <PawPrint size={15} />
                    Adopt Me Now
                    <ChevronRight size={15} />
                  </Link>
                  <Link
                    href={"/pets/" + featured.id + "?intent=foster"}
                    className="outlineBtn"
                  >
                    <House size={15} />
                    Foster
                  </Link>
                  <button
                    type="button"
                    className="outlineBtn"
                    onClick={() => onShare(featured)}
                  >
                    <Share2 size={15} />
                    Share
                  </button>
                </div>
              </div>
            </article>
          </section>
        )}

        <section className="morePetsSection">
          <div className="sectionHead sectionHeadClean">
            <h2>More Pets Waiting for a Home</h2>
            <Link href="/pets">
              View All Adoptable Pets <ChevronRight size={16} />
            </Link>
          </div>
          <div className="petGrid">
            {morePets.map((p: any) => (
              <Card
                key={p.id}
                p={p}
                fav={data.favorites.includes(p.id)}
                onFav={onFav}
                onShare={onShare}
                variant="compact"
              />
            ))}
          </div>
          {!morePets.length && (
            <p>New companions will appear here as they become available.</p>
          )}
        </section>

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

        <section className="shopBanner">
          <ShoppingBag />
          <div>
            <h2>Shop to Support</h2>
            <p>Discover gifts for people who love pets and help more rescues find homes.</p>
          </div>
          <img
            src="/media/shop.webp"
            alt="Illustration of paw-print and heart-themed gifts"
          />
          {shop ? (
            <a className="red" href={shop}>
              Shop now <ArrowRight size={16} />
            </a>
          ) : (
            <Link className="red" href="/shop">
              Shop now <ArrowRight size={16} />
            </Link>
          )}
        </section>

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
