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
import { api, auth, endSession, isStaff, recovering, shop, formData, upload } from "./client";
import { pages } from "./content";
import { PrintAgreement } from "./community-ui";
import {
  Article,
  Contact,
  InfoPage,
  Match,
  ResetPassword,
  Resources,
  Shelter,
  Unsubscribe,
  Volunteer,
} from "./pages";
function buildNav(shopHref: string): [string, string][] {
  return [
    ["Dogs", "/pets?species=Dog"],
    ["Cats", "/pets?species=Cat"],
    ["Other pets", "/pets?species=Other"],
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
  complete: () => Promise<string>;
  message: any;
}) {
  const [register, set] = useState(false);
  const [recovery, setRecovery] = useState(false);
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState("");
  const google = Boolean(auth) && process.env.NEXT_PUBLIC_GOOGLE_AUTH === "true";
  // Finishes sign-in after Google or an email confirmation link returns here.
  useEffect(() => {
    if (!/access_token|type=signup/.test(location.hash) || recovering) return;
    auth?.auth.getSession().then(async ({ data }) => data.session && setFormError(await complete()));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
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
                        ? window.location.origin + "/reset-password"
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
                  if (regData.confirm) {
                    message("Check your email to confirm your account, then sign in.");
                    set(false);
                    return;
                  }
                }
                const result = await auth!.auth.signInWithPassword({
                  email,
                  password,
                });
                if (result.error) throw result.error;
                if (result.data.session) setFormError(await complete());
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
            {google && !recovery && (
              <button
                type="button"
                onClick={() =>
                  auth!.auth
                    .signInWithOAuth({
                      provider: "google",
                      options: { redirectTo: location.href.split("#")[0] },
                    })
                    .then(({ error }) => error && setFormError(error.message))
                }
              >
                Continue with Google
              </button>
            )}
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
              ].map((r, i) => (
                <button
                  key={r}
                  onClick={async () => {
                    try {
                      await api({ action: "demo", role: i + 1 });
                      setFormError(await complete());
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
        <p>
          Work on the site team? <Link href="/admin/login">Admin sign in</Link>
        </p>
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
          <Link href="/how-rehoming-works">How rehoming works</Link>
          <Link href="/organizations/new">Register a rescue</Link>
          <Link href="/dashboard">My dashboard</Link>
        </div>
        <div>
          <b>Help &amp; advice</b>
          <Link href="/match">Find my match</Link>
          <Link href="/how-adoption-works">How adoption works</Link>
          <Link href="/resources">Pet care resources</Link>
          <Link href="/foster">Foster a pet</Link>
          <Link href="/volunteer">Volunteer</Link>
          <Link href="/donate">Donate</Link>
          <Link href="/faq">FAQs</Link>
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
        {supportEmail && !supportEmail.endsWith(".example") && (
          <a href={"mailto:" + supportEmail}>Contact: {supportEmail}</a>
        )}
        <Link href="/about">About us</Link>
        <Link href="/contact">Contact us</Link>
        <Link href="/guidelines">Guidelines</Link>
        <Link href="/report-abuse">Report abuse</Link>
        <Link href="/privacy">Privacy</Link>
        <Link href="/terms">Terms of use</Link>
        <Link href="/accessibility">Accessibility</Link>
        <Link href="/admin/login">Admin sign in</Link>
      </div>
    </footer>
  );
}
export default function Site({ initial }: { initial?: any }) {
  const path = usePathname(),
    router = useRouter(),
    params = useSearchParams();
  const [data, set] = useState<any>(initial),
    [error, setError] = useState(""),
    [version, reload] = useState(0),
    [menu, setMenu] = useState(false),
    [account, setAccount] = useState(false),
    [msg, message] = useState(""),
    // The page arrives signed out. This turns true once the visitor's own session is known.
    [checked, setChecked] = useState(false),
    [entering, setEntering] = useState(false),
    [adminIn, setAdminIn] = useState(false);
  const signedIn = Boolean(data?.user) || adminIn;
  const isAdminRoute = path === "/admin" || path.startsWith("/admin/");
  useEffect(() => {
    let alive = true;
    api()
      .then((d) => {
        if (alive) {
          set(d);
          setError("");
          setChecked(true);
          // From here the server's answer decides whether the admin panel is open.
          setAdminIn(false);
        }
      })
      .catch((e) => alive && setError(e.message));
    return () => {
      alive = false;
    };
  // Moving between admin sections does not need the public catalog again.
  }, [version, path.startsWith("/admin") ? "/admin" : path]);
  useEffect(() => {
    setMenu(false);
    setAccount(false);
    setEntering(false);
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
    // Supabase falls back to the site URL when a redirect is not allow-listed.
    if (recovering && path !== "/reset-password") router.replace("/reset-password");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const login = (next?: any) =>
    router.push(
      "/signin?next=" +
        encodeURIComponent(
          typeof next === "string"
            ? next
            : path + (params.size ? "?" + params : ""),
        ),
    );
  const action = async (body: any, success: string) => {
    if (!signedIn) {
      if (!isAdminRoute) login();
      return false;
    }
    message("Saving…");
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
  /** Finishes a member sign-in. Returns the reason when it is refused. */
  const complete = async () => {
    try {
      // An admin session in this browser would otherwise hide the member account.
      await fetch("/api/admin/auth", { method: "DELETE" });
      const d = await api();
      if (isStaff(d.account)) {
        await endSession(d.demo);
        set({ ...d, user: null, account: null });
        setChecked(true);
        return "This is an administrator account. Please use the admin sign-in page.";
      }
      setEntering(true);
      set(d);
      setError("");
      setChecked(true);
      const next = params.get("next") || "";
      router.replace(
        next.startsWith("/") && !next.startsWith("//") && !next.includes("\\") && !next.startsWith("/admin")
          ? next
          : "/dashboard",
      );
      return "";
    } catch (e: any) {
      setEntering(false);
      return e.message as string;
    }
  };
  const adminSignedIn = () => {
    // Open the panel straight away. It loads its own data and reports any access problem.
    setAdminIn(true);
    reload((n) => n + 1);
    if (path === "/admin/login") router.replace("/admin");
  };
  const staffRole = data?.account?.suspended
    ? ""
    : data?.account?.admin || data?.account?.role === "admin"
      ? "admin"
      : data?.account?.role === "moderator"
        ? "moderator"
        : "";
  const [, area, record] = path.split("/");
  // Where an administrator edits what this page shows.
  const editLink =
    area === "pets" && record
      ? "/admin/listings?edit=" + record
      : area === "shelters" && record
        ? "/admin/shelters?edit=" + record
        : area === "resources" && record
          ? "/admin/articles?edit=" + record
          : area === "stories"
            ? "/admin/content"
            : path === "/" || pages[path]
              ? "/admin/pages" + (pages[path] ? "?edit=" + path : "")
              : "";
  // Members never see the panel, only its sign-in page. The server checks this as well.
  const showAdmin = isAdminRoute && (adminIn || !!staffRole);
  let content;
  if (showAdmin)
    content = (
      <AdminDashboard
        section={path.split("/")[2] || ""}
        version={version}
        action={action}
        message={message}
        onReload={() => reload((n) => n + 1)}
        onSignOut={async () => {
          try {
            await endSession(data?.demo);
          } finally {
            setAdminIn(false);
            set((d: any) => d && { ...d, user: null, account: null });
            reload((n) => n + 1);
            router.replace("/admin/login");
          }
        }}
      />
    );
  else if (path === "/admin/login" || (isAdminRoute && checked))
    content = <AdminLogin demo={!!data?.demo} onSuccess={adminSignedIn} />;
  else if (error && !(data && checked))
    content = (
      <main className="inside wrap">
        <h1>{isAdminRoute ? "Unable to open the admin dashboard" : "Unable to load pets"}</h1>
        <p>{error}</p>
        <button onClick={() => reload((n) => n + 1)}>Try again</button>
      </main>
    );
  else if (!data)
    content = (
      <main className="inside wrap" aria-busy="true">
        {isAdminRoute ? "Opening the admin dashboard…" : "Loading adoptable pets…"}
      </main>
    );
  else if (entering)
    content = (
      <main className="inside wrap" aria-busy="true">
        Signing you in…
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
        account={data.account}
        login={login}
        similar={data.pets
          .filter(
            (x: any) =>
              x.id !== p.id && x.status === "available" && x.species === p.species,
          )
          .sort(
            (a: any, b: any) =>
              Number(b.city === p.city) - Number(a.city === p.city) ||
              Number(b.size === p.size) - Number(a.size === p.size),
          )
          .slice(0, 3)
          .map(card)}
      />
    ) : (
      <main className="wrap inside">
        <h1>Pet unavailable</h1>
        <Link href="/pets">Browse adoptable pets</Link>
      </main>
    );
  } else if (path === "/signin")
    content = <Login demo={data.demo} complete={complete} message={message} />;
  else if (
    ["/dashboard", "/notifications", "/list", "/organizations/new"].includes(
      path,
    )
  )
    content = !checked ? (
      <main className="wrap inside" aria-busy="true">
        Opening your dashboard…
      </main>
    ) : data.user ? (
      <Dashboard
        key={path + params.toString() + data.user}
        path={path}
        version={version}
        action={action}
        message={message}
        card={card}
        onDeleted={async () => {
          await auth?.auth.signOut();
          if (data.demo) await api({ action: "demo", role: 0 });
          message("Your account was deleted.");
          reload((n) => n + 1);
          router.replace("/");
        }}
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
  else if (path === "/shelters")
    content = (
      <main className="wrap inside">
        <h1>Shelters & rescues</h1>
        {data.organizations.map((o: any) => (
          <section className="panel" key={o.id}>
            <h2>
              <Link href={"/shelters/" + o.id}>{o.name}</Link>
            </h2>
            <p>{o.description}</p>
            <div className="resultGrid">
              {data.pets
                .filter((p: any) => p.org === o.id && p.status === "available")
                .map(card)}
            </div>
          </section>
        ))}
        <Link className="orange" href="/organizations/new">
          Register a shelter <ArrowRight size={16} />
        </Link>
      </main>
    );
  else if (path === "/stories")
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
  else if (pages[path]) content = (
      <InfoPage path={path} text={data.settings["page:" + path]} />
    );
  else if (path === "/match") content = <Match data={data} card={card} />;
  else if (path === "/volunteer")
    content = <Volunteer data={data} action={action} />;
  else if (path === "/resources")
    content = <Resources articles={data.articles} />;
  else if (path === "/contact" || path === "/report-abuse")
    content = (
      <Contact key={path} abuse={path === "/report-abuse"} message={message} />
    );
  else if (path === "/reset-password")
    content = <ResetPassword message={message} />;
  else if (path === "/unsubscribe") content = <Unsubscribe message={message} />;
  else if (path.startsWith("/agreement/"))
    content = <PrintAgreement id={path.split("/")[2]} />;
  else {
    const [, section, key] = path.split("/");
    const article =
      section === "resources" && data.articles.find((a: any) => a.slug === key);
    const org =
      section === "shelters" && data.organizations.find((o: any) => o.id === key);
    content = article ? (
      <Article a={article} articles={data.articles} />
    ) : org ? (
      <Shelter o={org} data={data} card={card} action={action} />
    ) : (
      <main className="wrap inside">
        <h1>Page not found</h1>
        <Link href="/">Back to home</Link>
      </main>
    );
  }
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
      {staffRole && (
        <div className="staffBar">
          <div className="wrap">
            <span>
              Signed in as {staffRole === "admin" ? "administrator" : "moderator"}
            </span>
            {staffRole === "admin" && editLink && (
              <Link href={editLink}>Edit this page</Link>
            )}
            <Link href="/admin">Admin dashboard</Link>
          </div>
        </div>
      )}
      {data?.settings?.announcement && (
        <p className="announcement">{data.settings.announcement}</p>
      )}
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
                  aria-label="Account"
                  aria-expanded={account}
                  onClick={() => setAccount(!account)}
                >
                  <UserRound size={16} />
                  <span className="signLabel">Account</span>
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
                          await endSession(data.demo);
                          setAdminIn(false);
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
              <button
                className="sign"
                style={checked || error ? undefined : { visibility: "hidden" }}
                onClick={login}
              >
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
