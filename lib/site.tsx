"use client";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useState, useEffect } from "react";
import {
  UserRound,
  Menu,
  X,
  Heart,
  Bell,
  ArrowRight,
  ShoppingBag,
  PawPrint,
} from "lucide-react";
import { Home, Brand, Card, Stories } from "./home";
import { Profile, Browse } from "./browse";
import { Dashboard } from "./dashboard";
import { AdminDashboard, AdminLogin } from "./admin";
import { api, auth, shop, formData, upload } from "./client";
function buildNav(shopHref: string): [string, string][] {
  return [
    ["Dogs", "/pets?species=Dog"],
    ["Cats", "/pets?species=Cat"],
    ["Other pets", "/pets?species=Other"],
    ["Rehome a pet", "/list"],
    ["Shelters & rescues", "/shelters"],
    ["Happy tails", "/stories"],
    ["Shop now", shopHref],
  ];
}
function Login({
  demo,
  complete,
  message,
}: {
  demo: boolean;
  complete: any;
  message: any;
}) {
  const [register, set] = useState(false);
  const [recovery, setRecovery] = useState(false);
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState("");
  return (
    <main className="wrap inside">
      <div className="login panel">
        <img
          className="loginLogo"
          src="/media/logo.png"
          alt="AdoptDontShop.com"
        />
        <h1>
          {recovery
            ? "Reset your password"
            : register
              ? "Create an account"
              : "Welcome back"}
        </h1>
        {formError && (
          <p role="alert" style={{ color: "#b91c1c", fontWeight: 700, margin: "4px 0 8px" }}>
            {formError}
          </p>
        )}
        {auth && (
          <form
            className="formGrid"
            onSubmit={async (e) => {
              e.preventDefault();
              if (busy) return;
              setFormError("");
              setBusy(true);
              const { email, password } = formData(e.currentTarget);
              try {
                if (recovery) {
                  const res = await auth!.auth.resetPasswordForEmail(email, {
                    redirectTo:
                      typeof window !== "undefined"
                        ? window.location.origin + "/signin"
                        : undefined,
                  });
                  if (res.error) throw res.error;
                  message("Password reset instructions sent to your email.");
                  setRecovery(false);
                  return;
                }
                if (register) {
                  const regRes = await fetch("/api/auth/signup", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ email, password }),
                  });
                  const regData = await regRes.json().catch(() => ({}));
                  if (!regRes.ok) {
                    throw new Error(regData.error || "Unable to create account.");
                  }
                }
                const result = await auth!.auth.signInWithPassword({
                  email,
                  password,
                });
                if (result.error) throw result.error;
                if (result.data.session) complete();
                else message("Check your email to confirm your account.");
              } catch (err: any) {
                const text = err?.message || "Unable to sign in.";
                setFormError(text);
                message(text);
              } finally {
                setBusy(false);
              }
            }}
          >
            <label>
              Email
              <input type="email" required name="email" />
            </label>
            {!recovery && (
              <label>
                Password
                <input type="password" minLength={8} required name="password" />
              </label>
            )}
            <button className="red" disabled={busy}>
              {busy
                ? "Please wait…"
                : recovery
                  ? "Send reset link"
                  : register
                    ? "Create account"
                    : "Sign in"}
            </button>
            {!recovery && (
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  setFormError("");
                  set(!register);
                }}
              >
                {register ? "Sign in instead" : "Create an account"}
              </button>
            )}
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                setFormError("");
                setRecovery(!recovery);
              }}
            >
              {recovery ? "Back to sign in" : "Forgot password?"}
            </button>
          </form>
        )}
        {demo && (
          <>
            <p>Explore the local demo with one of these accounts.</p>
            <div className="formGrid">
              {[
                "Adopter",
                "Private owner",
                "Shelter",
                "Administrator",
                "Moderator",
              ].map((r, i) => (
                <button
                  key={r}
                  onClick={async () => {
                    try {
                      await api({ action: "demo", role: i + 1 });
                      complete();
                    } catch (err: any) {
                      message(err.message);
                    }
                  }}
                >
                  {r}
                  <ArrowRight size={16} />
                </button>
              ))}
            </div>
          </>
        )}
        {!auth && !demo && (
          <p>Sign-in requires a configured Supabase project.</p>
        )}
      </div>
    </main>
  );
}
function Footer({
  message,
  demo,
  nav,
  siteName,
  supportEmail,
}: {
  message: any;
  demo: boolean;
  nav: [string, string][];
  siteName: string;
  supportEmail: string;
}) {
  return (
    <footer>
      <div className="wrap footGrid">
        <div>
          <Brand dark />
          <p>
            Connecting loving people with adoptable pets. Because every pet
            deserves a home. <Heart size={13} fill="#e43a43" />
          </p>
        </div>
        <div>
          <b>Explore</b>
          {nav.map(([t, l]) => (
            <Link key={t} href={l}>
              {t}
            </Link>
          ))}
        </div>
        <div>
          <b>For caregivers</b>
          <Link href="/list">List a pet</Link>
          <Link href="/organizations/new">Register a rescue</Link>
          <Link href="/dashboard">My dashboard</Link>
        </div>
        <div>
          <b>About us</b>
          <Link href="/stories">Happy tails</Link>
          <Link href="/shelters">Partner rescues</Link>
          <Link href="/privacy">Privacy</Link>
          <Link href="/terms">Terms of use</Link>
        </div>
        <div>
          <b>
            Stay in the loop <Heart size={13} fill="#e43a43" />
          </b>
          <p>Get adoption stories and news in your inbox.</p>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const f = e.currentTarget;
              try {
                await api({ action: "newsletter", ...formData(f) });
                message("You’re subscribed to the newsletter.");
                f.reset();
              } catch (err: any) {
                message(err.message);
              }
            }}
          >
            <input
              aria-label="Newsletter email"
              type="email"
              name="email"
              required
              placeholder="Your email address"
            />
            <button>Subscribe</button>
          </form>
        </div>
      </div>
      <div className="wrap socialLinks">
        {[
          ["Instagram", process.env.NEXT_PUBLIC_INSTAGRAM_URL],
          ["Facebook", process.env.NEXT_PUBLIC_FACEBOOK_URL],
        ]
          .filter(([, url]) => url)
          .map(([name, url]) => (
            <a key={name} href={url}>
              {name}
            </a>
          ))}
      </div>
      <div className="wrap footEnd">
        <span>
          © {siteName} {demo ? " · Demo pets and stories" : ""}
        </span>
        {supportEmail && (
          <a href={"mailto:" + supportEmail}>Contact: {supportEmail}</a>
        )}
        <Link href="/privacy">Privacy</Link>
        <Link href="/terms">Terms of use</Link>
        <Link href="/accessibility">Accessibility</Link>
      </div>
    </footer>
  );
}
const info: Record<string, [string, string]> = {
  "/privacy": [
    "Privacy",
    "Public profiles display a pet’s approximate location. Applications, meeting arrangements and adoption agreements are accessible to the people involved in the adoption. You can manage new pet alerts in your dashboard.",
  ],
  "/terms": [
    "Terms of use",
    "Provide accurate information about pets and your organization. Only upload photographs and documents you have permission to share. Caregivers review applications and coordinate meetings directly with applicants.",
  ],
  "/accessibility": [
    "Accessibility",
    "Search, listings, and application forms support keyboard navigation. Use the labeled controls to filter pets and follow application updates in your dashboard.",
  ],
};
export default function Site({ initial }: { initial?: any }) {
  const path = usePathname(),
    router = useRouter(),
    params = useSearchParams();
  const [data, set] = useState<any>(initial),
    [error, setError] = useState(""),
    [version, reload] = useState(0),
    [menu, setMenu] = useState(false),
    [account, setAccount] = useState(false),
    [shelterQuery, setShelterQuery] = useState(""),
    [msg, message] = useState("");
  useEffect(() => {
    let alive = true;
    api()
      .then((d) => {
        if (alive) {
          set(d);
          setError("");
        }
      })
      .catch((e) => alive && setError(e.message));
    return () => {
      alive = false;
    };
  }, [version, path]);
  useEffect(() => {
    setMenu(false);
    setAccount(false);
  }, [path, params]);
  useEffect(() => {
    if (!msg) return;
    const t = setTimeout(() => message(""), 5200);
    return () => clearTimeout(t);
  }, [msg]);
  const externalShop = data?.settings?.shop_url || shop || "";
  const shopHref = externalShop || "/shop";
  const siteName = data?.settings?.site_name || "Adopt Don’t Shop";
  const supportEmail = data?.settings?.support_email || "";
  const nav = buildNav(shopHref);
  useEffect(() => {
    if (siteName && typeof document !== "undefined") {
      document.title = `${siteName} | Find your pet`;
    }
  }, [siteName]);
  const login = () =>
    router.push(
      "/signin?next=" +
        encodeURIComponent(path + (params.size ? "?" + params : "")),
    );
  const action = async (body: any, success: string) => {
    if (!data?.user) {
      login();
      return false;
    }
    try {
      await api(body);
      message(success);
      reload((n) => n + 1);
      return true;
    } catch (e: any) {
      message(e.message);
      return false;
    }
  };
  const fav = (p: any) =>
    action(
      { action: "favorite", pet: p.id, on: !data.favorites.includes(p.id) },
      data.favorites.includes(p.id)
        ? "Pet removed from favorites."
        : "Pet saved to favorites.",
    );
  const sharePet = async (p: any) => {
    const url =
      typeof window !== "undefined"
        ? `${window.location.origin}/pets/${p.id}`
        : `/pets/${p.id}`;
    try {
      await navigator.clipboard.writeText(url);
      message(`Link for ${p.name} copied.`);
    } catch {
      message(url);
    }
  };
  const card = (p: any) => (
    <Card
      key={p.id}
      p={p}
      fav={data.favorites.includes(p.id)}
      onFav={fav}
      onShare={sharePet}
    />
  );
  const complete = () => {
    reload((n) => n + 1);
    const next = params.get("next") || "/dashboard";
    router.replace(
      next.startsWith("/") && !next.startsWith("//") && !next.includes("\\")
        ? next
        : "/dashboard",
    );
  };
  let content;
  if (error)
    content = (
      <main className="inside wrap">
        <h1>Unable to load pets</h1>
        <p>{error}</p>
        <button onClick={() => reload((n) => n + 1)}>Try again</button>
      </main>
    );
  else if (!data)
    content = (
      <main className="inside wrap" aria-busy="true">
        Loading adoptable pets…
      </main>
    );
  else if (path === "/")
    content = <Home data={data} onFav={fav} onShare={sharePet} />;
  else if (path === "/pets")
    content = <Browse data={data} card={card} action={action} />;
  else if (path.startsWith("/pets/")) {
    const p = data.pets.find((x: any) => x.id === path.split("/")[2]);
    content = p ? (
      <Profile
        key={p.id}
        p={p}
        fav={data.favorites.includes(p.id)}
        onFav={fav}
        action={action}
        message={message}
      />
    ) : (
      <main className="wrap inside">
        <h1>Pet unavailable</h1>
        <Link href="/pets">Browse adoptable pets</Link>
      </main>
    );
  } else if (path === "/signin")
    content = <Login demo={data.demo} complete={complete} message={message} />;
  else if (path === "/admin/login")
    content = (
      <AdminLogin
        onSuccess={() => {
          reload((n) => n + 1);
          router.replace("/admin");
        }}
      />
    );
  else if (path === "/admin")
    content = data.user ? (
      <AdminDashboard
        version={version}
        action={action}
        message={message}
        onReload={() => reload((n) => n + 1)}
        onSignOut={async () => {
          try {
            await fetch("/api/admin/auth", { method: "DELETE" });
            if (data.demo) await api({ action: "demo", role: 0 });
            else await auth?.auth.signOut();
          } finally {
            reload((n) => n + 1);
            router.replace("/admin/login");
          }
        }}
      />
    ) : (
      <AdminLogin
        onSuccess={() => {
          reload((n) => n + 1);
          router.replace("/admin");
        }}
      />
    );
  else if (
    ["/dashboard", "/notifications", "/list", "/organizations/new"].includes(
      path,
    )
  )
    content = data.user ? (
      <Dashboard
        key={path + params.toString() + data.user}
        path={path}
        version={version}
        action={action}
        message={message}
        card={card}
      />
    ) : (
      <main className="wrap inside">
        <h1>
          {path === "/list"
            ? "List a pet"
            : path === "/organizations/new"
              ? "Register your organization"
              : "Your dashboard"}
        </h1>
        <p>Sign in to continue.</p>
        <button className="red" onClick={login}>
          Sign in
        </button>
      </main>
    );
  else if (path === "/shelters") {
    const q = shelterQuery.trim().toLowerCase();
    const matchedOrgs = data.organizations.filter((o: any) =>
      !q
        ? true
        : `${o.name || ""} ${o.city || ""} ${o.description || ""}`
            .toLowerCase()
            .includes(q),
    );
    content = (
      <main className="wrap inside">
        <h1>Shelters &amp; rescues</h1>
        <p>
          Search approved animal shelters and foster rescues to view their
          available pets.
        </p>
        <div className="panel actions">
          <input
            aria-label="Search shelters by name or city"
            placeholder="Search shelters by name or city…"
            value={shelterQuery}
            onChange={(e) => setShelterQuery(e.target.value)}
          />
          {shelterQuery && (
            <button type="button" onClick={() => setShelterQuery("")}>
              Clear
            </button>
          )}
        </div>
        {matchedOrgs.length === 0 ? (
          <p className="empty">No approved shelters match your search.</p>
        ) : (
          matchedOrgs.map((o: any) => {
            const orgPets = data.pets.filter(
              (p: any) => p.org === o.id && p.status === "available",
            );
            return (
              <section className="panel" key={o.id}>
                <div className="resultHead">
                  <div>
                    <h2>{o.name}</h2>
                    {o.city && <small className="crumb">{o.city}</small>}
                  </div>
                  <small className="pill">
                    {orgPets.length} available{" "}
                    {orgPets.length === 1 ? "pet" : "pets"}
                  </small>
                </div>
                <p>{o.description}</p>
                {o.website && (
                  <p>
                    <a href={o.website} target="_blank" rel="noreferrer">
                      Visit shelter website →
                    </a>
                  </p>
                )}
                <div className="resultGrid">{orgPets.map(card)}</div>
              </section>
            );
          })
        )}
        <Link className="orange" href="/organizations/new">
          Register a shelter <ArrowRight size={16} />
        </Link>
      </main>
    );
  } else if (path === "/stories")
    content = (
      <main className="wrap inside">
        <h1>Happy Tails</h1>
        <p>Meet the people and pets behind our adoption stories.</p>
        <Stories stories={data.stories} />
        <form
          className="panel formGrid"
          onSubmit={async (e) => {
            e.preventDefault();
            const f = e.currentTarget;
            const vals = formData(f);
            const file = new FormData(f).get("photo") as File;
            try {
              const photo = file?.size
                ? await upload(file)
                : "/media/story0.webp";
              if (
                await action(
                  {
                    action: "submitStory",
                    names: vals.names,
                    quote: vals.quote,
                    photo,
                    consent: true,
                  },
                  "Story submitted for moderation review.",
                )
              ) {
                f.reset();
              }
            } catch (err: any) {
              message(err.message);
            }
          }}
        >
          <h2>Share your Happy Tails story</h2>
          <label>
            Your names (e.g. Alex &amp; Bella)
            <input name="names" required />
          </label>
          <label>
            Your story
            <textarea name="quote" required />
          </label>
          <label>
            Photo (optional)
            <input
              name="photo"
              type="file"
              accept="image/png,image/jpeg,image/webp"
            />
          </label>
          <label className="check">
            <input type="checkbox" name="consent" required />I give permission
            to publish this story and photo.
          </label>
          <button className="red">Submit story for review</button>
        </form>
      </main>
    );
  else if (path === "/shop")
    content = (
      <main className="wrap inside">
        <h1>Shop to Support</h1>
        <section className="shopBanner">
          <ShoppingBag />
          <div>
            <h2>Gifts for people who love pets</h2>
            <p>
              Every purchase helps support local shelters, rescues, and
              adoptable pets finding their forever homes.
            </p>
          </div>
          <img
            src="/media/shop.webp"
            alt="Illustration of paw-print and heart-themed gifts"
          />
          {externalShop ? (
            <a className="red" href={externalShop}>
              Visit store <ArrowRight size={16} />
            </a>
          ) : (
            <Link className="red" href="/pets">
              Browse pets <ArrowRight size={16} />
            </Link>
          )}
        </section>
      </main>
    );
  else
    content = (
      <main className="wrap inside">
        <h1>{info[path]?.[0] || "Page not found"}</h1>
        <p>{info[path]?.[1]}</p>
        <Link href="/">Back to home</Link>
      </main>
    );
  const isAdminRoute = path === "/admin" || path === "/admin/login";
  if (isAdminRoute) {
    return (
      <>
        <div id="content">{content}</div>
        {msg && (
          <div className="toast" role="status">
            {msg}
            <button aria-label="Dismiss" onClick={() => message("")}>
              <X size={16} />
            </button>
          </div>
        )}
      </>
    );
  }
  return (
    <>
      <a className="skip" href="#content">
        Skip to content
      </a>
      <header>
        <div className="wrap head">
          <Brand />
          <nav className={"mainNav " + (menu ? "open" : "")}>
            {nav.map(([t, l]) => (
              <Link key={t} href={l}>
                {l === shopHref && <ShoppingBag size={16} />} {t}
              </Link>
            ))}
          </nav>
          <div className="accountArea">
            {data?.user ? (
              <>
                <Link
                  href="/notifications"
                  aria-label={"Notifications, " + data.unread + " unread"}
                >
                  <Bell size={19} />
                </Link>
                <button
                  className="sign"
                  aria-expanded={account}
                  onClick={() => setAccount(!account)}
                >
                  <UserRound size={16} />
                  Account
                </button>
                {account && (
                  <div className="dropdown">
                    <Link href="/dashboard">My dashboard</Link>
                    {(data.account?.admin ||
                      data.account?.role === "admin" ||
                      data.account?.role === "moderator") && (
                      <Link href="/admin">Admin dashboard</Link>
                    )}
                    <button
                      onClick={async () => {
                        try {
                          if (data.demo) await api({ action: "demo", role: 0 });
                          else await auth?.auth.signOut();
                          setAccount(false);
                          reload((n) => n + 1);
                          router.push("/");
                        } catch (e: any) {
                          message(e.message);
                        }
                      }}
                    >
                      Sign out
                    </button>
                  </div>
                )}
              </>
            ) : (
              <button className="sign" onClick={login}>
                <UserRound size={15} /> Sign in
              </button>
            )}
            <button
              className="menuBtn"
              aria-label="Toggle navigation"
              aria-expanded={menu}
              onClick={() => setMenu(!menu)}
            >
              {menu ? <X /> : <Menu />}
            </button>
          </div>
        </div>
      </header>
      <div id="content">{content}</div>
      <Footer
        message={message}
        demo={!!data?.demo}
        nav={nav}
        siteName={siteName}
        supportEmail={supportEmail}
      />
      {msg && (
        <div className="toast" role="status">
          {msg}
          <button aria-label="Dismiss" onClick={() => message("")}>
            <X size={16} />
          </button>
        </div>
      )}
    </>
  );
}
