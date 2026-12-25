"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { api, auth, formData } from "./client";
import { describe, rank, readWish } from "./match";
import { pages } from "./content";

function inline(text: string) {
  // Only site-relative and https links are rendered. Everything else stays plain text.
  return text.split(/(\[[^\]]+\]\((?:\/|https:\/\/)[^)\s]*\))/g).map((part, i) => {
    const m = part.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
    return m ? (
      <Link key={i} href={m[2]}>
        {m[1]}
      </Link>
    ) : (
      part
    );
  });
}
/** Renders headings, lists, links and paragraphs as React text, so markup cannot inject HTML. */
export function Prose({ text }: { text: string }) {
  return (
    <div className="prose">
      {text
        .replace(/\r/g, "")
        .split(/\n{2,}/)
        .map((block, i) => {
          if (block.startsWith("## ")) return <h2 key={i}>{block.slice(3)}</h2>;
          const lines = block.split("\n");
          if (lines.every((l) => l.startsWith("- ")))
            return (
              <ul key={i}>
                {lines.map((l) => (
                  <li key={l}>{inline(l.slice(2))}</li>
                ))}
              </ul>
            );
          return <p key={i}>{inline(block)}</p>;
        })}
    </div>
  );
}

export function InfoPage({ path, text }: { path: string; text?: string }) {
  const [title, , standard] = pages[path];
  const body = text || standard;
  return (
    <main className="wrap inside">
      <h1>{title}</h1>
      <Prose text={body} />
    </main>
  );
}

export function Resources({ articles }: { articles: any[] }) {
  const params = useSearchParams(),
    router = useRouter();
  const q = (params.get("q") || "").toLowerCase(),
    category = params.get("category") || "";
  const shown = articles.filter(
    (a) =>
      (!category || a.category === category) &&
      (!q || (a.title + a.excerpt + a.body).toLowerCase().includes(q)),
  );
  return (
    <main className="wrap inside">
      <h1>Pet care resources</h1>
      <form
        key={params.toString()}
        className="actions"
        onSubmit={(e) => {
          e.preventDefault();
          const v = Object.entries(formData(e.currentTarget)).filter(([, x]) => x);
          router.push("/resources?" + new URLSearchParams(v));
        }}
      >
        <label>
          Search articles
          <input name="q" defaultValue={params.get("q") || ""} />
        </label>
        <label>
          Topic
          <select name="category" defaultValue={category}>
            <option value="">All topics</option>
            {[...new Set(articles.map((a) => a.category))].map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </label>
        <button className="red">Search</button>
      </form>
      <div className="articleGrid">
        {shown.map((a) => (
          <Link className="articleCard" key={a.slug} href={"/resources/" + a.slug}>
            {a.photo && <img src={a.photo} alt="" loading="lazy" />}
            <small>
              {a.category}
              {a.demo ? " · Demo article" : ""}
            </small>
            <h2>{a.title}</h2>
            <p>{a.excerpt}</p>
          </Link>
        ))}
      </div>
      {!shown.length && <p className="empty">No articles found.</p>}
      <h2>Guides</h2>
      <ul>
        {["/how-adoption-works", "/how-rehoming-works", "/guidelines", "/foster", "/faq"].map((p) => (
          <li key={p}>
            <Link href={p}>{pages[p][0]}</Link>
          </li>
        ))}
      </ul>
    </main>
  );
}

export function Article({ a, articles }: { a: any; articles: any[] }) {
  const related = articles
    .filter((x) => x.slug !== a.slug)
    .sort((x, y) => Number(y.category === a.category) - Number(x.category === a.category))
    .slice(0, 3);
  return (
    <main className="wrap inside">
      <Link className="crumb" href="/resources">
        Back to resources
      </Link>
      <h1>{a.title}</h1>
      <p>
        <small>
          {a.category} · Updated {new Date(a.updated).toLocaleDateString()}
          {a.demo ? " · Demo article" : ""}
        </small>
      </p>
      {a.photo && <img className="articlePhoto" src={a.photo} alt="" />}
      <Prose text={a.body} />
      {related.length > 0 && (
        <>
          <h2>Related articles</h2>
          <ul>
            {related.map((x) => (
              <li key={x.slug}>
                <Link href={"/resources/" + x.slug}>{x.title}</Link>
              </li>
            ))}
          </ul>
        </>
      )}
    </main>
  );
}

function VolunteerForm({ o, action }: { o: any; action: any }) {
  const [open, setOpen] = useState(false);
  return (
    <article className="record">
      <small className="pill">{o.org_name}</small>
      <h2>{o.title}</h2>
      <p>{o.description}</p>
      <p>
        <small>{[o.city, o.skills].filter(Boolean).join(" · ")}</small>
      </p>
      {open ? (
        <form
          className="formGrid"
          onSubmit={async (e) => {
            e.preventDefault();
            if (
              await action(
                { action: "volunteer", opportunity: o.id, ...formData(e.currentTarget) },
                "Your interest was sent to " + o.org_name + ".",
              )
            )
              setOpen(false);
          }}
        >
          <label>
            Why would you like to help?
            <textarea name="message" required />
          </label>
          <label>
            When are you available?
            <input name="availability" />
          </label>
          <small>{o.org_name} will see your name and email so they can reply.</small>
          <div className="actions">
            <button className="red">Send</button>
            <button type="button" onClick={() => setOpen(false)}>
              Cancel
            </button>
          </div>
        </form>
      ) : (
        <button className="orange" onClick={() => setOpen(true)}>
          I’m interested
        </button>
      )}
    </article>
  );
}

export function Volunteer({ data, action }: { data: any; action: any }) {
  return (
    <main className="wrap inside">
      <h1>Volunteer</h1>
      <p>Shelters and rescues post these opportunities and reply to you directly.</p>
      {data.opportunities.map((o: any) => (
        <VolunteerForm key={o.id} o={o} action={action} />
      ))}
      {!data.opportunities.length && (
        <p className="empty">No open opportunities right now. Please check back soon.</p>
      )}
    </main>
  );
}

export function Shelter({ o, data, card, action }: { o: any; data: any; card: any; action: any }) {
  const pets = data.pets.filter((p: any) => p.org === o.id && p.status === "available");
  const roles = data.opportunities.filter((x: any) => x.org === o.id);
  return (
    <main className="wrap inside">
      <Link className="crumb" href="/shelters">
        All shelters & rescues
      </Link>
      <h1>{o.name}</h1>
      <p>
        <small className="pill">Reviewed organization</small> {o.city}
      </p>
      <p>{o.description}</p>
      {/^https?:\/\//.test(o.website || "") && (
        <p>
          <a href={o.website} rel="noopener noreferrer nofollow" target="_blank">
            Visit website
          </a>
        </p>
      )}
      <h2>Adoptable pets ({pets.length})</h2>
      <div className="resultGrid">{pets.map(card)}</div>
      {!pets.length && <p>No pets are available right now.</p>}
      {roles.length > 0 && <h2>Volunteer with us</h2>}
      {roles.map((x: any) => (
        <VolunteerForm key={x.id} o={x} action={action} />
      ))}
    </main>
  );
}

export function Contact({ abuse, message }: { abuse: boolean; message: any }) {
  const [sent, setSent] = useState(false);
  return (
    <main className="wrap inside">
      <h1>{abuse ? "Report abuse" : "Contact us"}</h1>
      <p>
        {abuse
          ? "If an animal is in immediate danger, contact your local animal control or police first. Then tell us what you saw."
          : "Questions, corrections or feedback? Send us a message."}
      </p>
      {sent ? (
        <p className="panel" role="status">
          Thank you. Our team will read your message.
        </p>
      ) : (
        <form
          className="panel formGrid"
          onSubmit={async (e) => {
            e.preventDefault();
            try {
              await api({
                action: "contact",
                kind: abuse ? "abuse" : "contact",
                ...formData(e.currentTarget),
              });
              setSent(true);
            } catch (err: any) {
              message(err.message);
            }
          }}
        >
          <label>
            Your name
            <input name="name" required maxLength={120} autoComplete="name" />
          </label>
          <label>
            Email
            <input name="email" type="email" required autoComplete="email" />
          </label>
          <label>
            {abuse ? "What happened, and where? Include a link if you have one." : "Message"}
            <textarea name="message" required maxLength={3000} />
          </label>
          <button className="red">{abuse ? "Send report" : "Send message"}</button>
        </form>
      )}
    </main>
  );
}

export function Match({ data, card }: { data: any; card: any }) {
  const [text, setText] = useState("");
  const [asked, setAsked] = useState("");
  const wish = asked ? readWish(asked, data.pets) : null;
  const results = wish ? rank(wish, data.pets) : [];
  const read = wish ? describe(wish) : [];
  return (
    <main className="wrap inside">
      <h1>Find my perfect companion</h1>
      <p>Describe your home and the pet you have in mind.</p>
      <form
        className="panel formGrid"
        onSubmit={(e) => {
          e.preventDefault();
          setAsked(text.trim());
        }}
      >
        <label>
          Your home and preferences
          <textarea
            required
            maxLength={1000}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="I live in a small apartment and want a calm dog that is comfortable around children."
          />
        </label>
        <button className="red">Find matches</button>
      </form>
      {wish && (
        <section aria-live="polite">
          <h2>
            {!read.length
              ? "We couldn’t pick out any preferences"
              : results.length
                ? "Pets to consider"
                : "No matching pets right now"}
          </h2>
          <p>
            {read.length
              ? "We looked for: " + read.join(", ") + "."
              : "Try naming the type of pet, a city, or who lives with you."}{" "}
            <Link href="/pets">Use the full search</Link>
          </p>
          {read.length > 0 && (
            <div className="resultGrid">
              {results.map(({ pet, reasons, unknown, differs }) => (
                <div key={pet.id}>
                  {card(pet)}
                  <p className="matchWhy">
                    {reasons.length > 0 && <>Matches: {reasons.join(", ")}. </>}
                    {differs.length > 0 && <>Different: {differs.join(", ")}. </>}
                    {unknown.length > 0 && <>Ask about {unknown.join(" and ")}.</>}
                  </p>
                </div>
              ))}
            </div>
          )}
          <small>
            Suggestions use only what caregivers wrote in their listings. Meet the pet and
            confirm the details with the caregiver before you decide.
          </small>
        </section>
      )}
    </main>
  );
}

export function ResetPassword({ message }: { message: any }) {
  const router = useRouter();
  const [error, setError] = useState("");
  return (
    <main className="wrap inside">
      <form
        className="login panel formGrid"
        onSubmit={async (e) => {
          e.preventDefault();
          setError("");
          const { password, again } = formData(e.currentTarget);
          if (password !== again) return setError("The passwords don’t match.");
          const result = await auth?.auth.updateUser({ password });
          if (!result || result.error)
            return setError(
              /session/i.test(result?.error?.message || "session")
                ? "This reset link has expired. Request a new one from the sign-in page."
                : result!.error!.message,
            );
          message("Password updated.");
          router.replace("/dashboard");
        }}
      >
        <h1>Choose a new password</h1>
        {error && <p role="alert">{error}</p>}
        <label>
          New password
          <input name="password" type="password" minLength={8} required autoComplete="new-password" />
        </label>
        <label>
          Repeat new password
          <input name="again" type="password" minLength={8} required autoComplete="new-password" />
        </label>
        <button className="red">Save password</button>
        <Link href="/signin">Back to sign in</Link>
      </form>
    </main>
  );
}

export function Unsubscribe({ message }: { message: any }) {
  const token = useSearchParams().get("token") || "";
  const [done, setDone] = useState(false);
  return (
    <main className="wrap inside">
      <h1>{done ? "You’re unsubscribed" : "Unsubscribe from the newsletter"}</h1>
      {!done && (
        <button
          className="red"
          onClick={() =>
            api({ action: "unsubscribeNewsletter", token })
              .then(() => setDone(true))
              .catch((e) => message(e.message))
          }
        >
          Unsubscribe
        </button>
      )}
    </main>
  );
}
