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
  Mail,
  Lock,
  Eye,
  EyeOff,
  Phone,
  ShieldCheck,
} from "lucide-react";
import { Home, Brand, Card, Stories } from "./home";
import { Profile, Browse } from "./browse";
import { Dashboard } from "./dashboard";
import { AdminDashboard, AdminLogin } from "./admin";
import { api, auth, endSession, headers, isStaff, recovering, shop, formData, upload } from "./client";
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
function GoogleMark() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.3h6.45a5.52 5.52 0 0 1-2.39 3.62v3h3.87c2.26-2.08 3.56-5.15 3.56-8.65Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.07 7.93-2.91l-3.87-3a7.17 7.17 0 0 1-10.67-3.77H1.4v3.09A12 12 0 0 0 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.39 14.32a7.2 7.2 0 0 1 0-4.64V6.59H1.4a12 12 0 0 0 0 10.82l3.99-3.09Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.4 6.59l3.99 3.09A7.16 7.16 0 0 1 12 4.75Z"
      />
    </svg>
  );
}
function Login({
  demo,
  complete,
  message,
  initialRegister = false,
}: {
  demo: boolean;
  complete: () => Promise<string>;
  message: any;
  initialRegister?: boolean;
}) {
  const [register, set] = useState(initialRegister);
  const [recovery, setRecovery] = useState(false);
  const [showPw, setShowPw] = useState(false);
  const [agreed, setAgreed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState("");
  useEffect(() => {
    set(initialRegister);
    setRecovery(false);
    setFormError("");
  }, [initialRegister]);
  // Finishes sign-in after Google or an email confirmation link returns here.
  useEffect(() => {
    if (!/access_token|type=signup/.test(location.hash) || recovering) return;
    auth?.auth.getSession().then(async ({ data }) => data.session && setFormError(await complete()));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const handleGoogle = async () => {
    if (!auth) {
      setFormError("Google sign-in requires a configured Supabase project.");
      return;
    }
    setFormError("");
    const { error } = await auth.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: location.href.split("#")[0] },
    });
    if (error) setFormError(error.message);
  };
  return (
    <main className="authShell">
      <div className={"authCard " + (register ? "authCardWide" : "")}>
        <Link href="/" className="authBrand" aria-label="AdoptDontShop.com home">
          <img
            className="authLogo"
            src="/media/logo.png"
            alt="AdoptDontShop.com"
          />
        </Link>
        <h1 className="authTitle">
          {recovery
            ? "Reset Password"
            : register
              ? "Create Account"
              : "Member Sign In"}
        </h1>
        <p className="authSub">
          {recovery
            ? "Enter your email address and we’ll send you a secure password reset link."
            : register
              ? "Save favorite pets, apply to adopt or foster, and message rescues directly."
              : "Access your saved pets, adoption applications, and caregiver messages."}
        </p>

        {formError && (
          <p className="authError" role="alert">
            {formError}
          </p>
        )}

        {auth && !recovery && (
          <>
            <button
              type="button"
              className="googleBtn"
              disabled={busy}
              onClick={handleGoogle}
            >
              <GoogleMark />
              {register ? "Sign up with Google" : "Continue with Google"}
            </button>
            <div className="authDivider" role="separator">
              <span>
                {register ? "OR SIGN UP WITH EMAIL" : "OR SIGN IN WITH EMAIL"}
              </span>
            </div>
          </>
        )}

        {auth && (
          <form
            className="authForm"
            onSubmit={async (e) => {
              e.preventDefault();
              if (busy) return;
              setFormError("");
              const values = formData(e.currentTarget);
              const {
                email,
                password,
                confirmPassword,
                firstName,
                lastName,
                phone,
              } = values;
              if (register) {
                if (password !== confirmPassword) {
                  setFormError("Passwords do not match. Please re-enter them.");
                  return;
                }
                if (!agreed) {
                  setFormError(
                    "Please agree to the Terms of Use and Privacy Policy to continue.",
                  );
                  return;
                }
              }
              setBusy(true);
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
                    body: JSON.stringify({
                      email,
                      password,
                      firstName,
                      lastName,
                      phone,
                    }),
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
            {register && !recovery && (
              <div className="authRowTwo">
                <label className="authField">
                  <span className="authLabel">FIRST NAME *</span>
                  <span className="authInputWrap">
                    <UserRound size={16} />
                    <input
                      type="text"
                      name="firstName"
                      required
                      placeholder="Jane"
                      autoComplete="given-name"
                    />
                  </span>
                </label>
                <label className="authField">
                  <span className="authLabel">LAST NAME</span>
                  <span className="authInputWrap">
                    <UserRound size={16} />
                    <input
                      type="text"
                      name="lastName"
                      placeholder="Doe"
                      autoComplete="family-name"
                    />
                  </span>
                </label>
              </div>
            )}

            <label className="authField">
              <span className="authLabel">
                {register ? "EMAIL ADDRESS *" : "EMAIL ADDRESS"}
              </span>
              <span className="authInputWrap">
                <Mail size={16} />
                <input
                  type="email"
                  name="email"
                  required
                  placeholder={register ? "jane.doe@example.com" : "name@example.com"}
                  autoComplete="email"
                />
              </span>
            </label>

            {register && !recovery && (
              <label className="authField">
                <span className="authLabel">PHONE NUMBER (OPTIONAL)</span>
                <span className="authInputWrap">
                  <Phone size={16} />
                  <input
                    type="tel"
                    name="phone"
                    placeholder="+1 (812) 595-4033"
                    autoComplete="tel"
                  />
                </span>
              </label>
            )}

            {!recovery && (
              <label className="authField">
                <span className="authLabelRow">
                  <span className="authLabel">
                    {register ? "PASSWORD *" : "PASSWORD"}
                  </span>
                  {!register && (
                    <button
                      type="button"
                      className="authInlineLink"
                      onClick={() => {
                        setFormError("");
                        setRecovery(true);
                      }}
                    >
                      Forgot Password?
                    </button>
                  )}
                </span>
                <span className="authInputWrap">
                  <Lock size={16} />
                  <input
                    type={showPw ? "text" : "password"}
                    name="password"
                    minLength={8}
                    required
                    placeholder={register ? "Min. 8 characters" : "••••••••"}
                    autoComplete={register ? "new-password" : "current-password"}
                  />
                  <button
                    type="button"
                    className="authEyeBtn"
                    aria-label={showPw ? "Hide password" : "Show password"}
                    onClick={() => setShowPw((v) => !v)}
                  >
                    {showPw ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </span>
              </label>
            )}

            {register && !recovery && (
              <label className="authField">
                <span className="authLabel">CONFIRM PASSWORD *</span>
                <span className="authInputWrap">
                  <Lock size={16} />
                  <input
                    type={showPw ? "text" : "password"}
                    name="confirmPassword"
                    minLength={8}
                    required
                    placeholder="Re-enter your password"
                    autoComplete="new-password"
                  />
                </span>
              </label>
            )}

            {register && !recovery && (
              <label className="authTerms">
                <input
                  type="checkbox"
                  checked={agreed}
                  onChange={(e) => setAgreed(e.target.checked)}
                />
                <span>
                  I agree to the <Link href="/terms">Terms of Use</Link> and{" "}
                  <Link href="/privacy">Privacy Policy</Link>. I understand
                  adoption applications are reviewed directly by shelters and
                  caregivers.
                </span>
              </label>
            )}

            <button className="red authSubmit" disabled={busy}>
              {busy
                ? "Please wait…"
                : recovery
                  ? "Send Reset Link"
                  : register
                    ? "Create Account"
                    : "Sign In to Portal"}
              {!busy && <ArrowRight size={17} />}
            </button>

            {recovery && (
              <button
                type="button"
                className="authBackBtn"
                onClick={() => {
                  setFormError("");
                  setRecovery(false);
                }}
              >
                Back to Sign In
              </button>
            )}
          </form>
        )}

        {demo && (
          <div className="authDemoBox">
            <div className="authDivider" role="separator">
              <span>LOCAL DEMO ACCOUNTS</span>
            </div>
            <div className="authDemoGrid">
              {["Adopter", "Private owner", "Shelter"].map((r, i) => (
                <button
                  key={r}
                  type="button"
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
                  <ArrowRight size={15} />
                </button>
              ))}
            </div>
          </div>
        )}

        {!auth && !demo && (
          <p className="authError">
            Sign-in requires a configured Supabase project.
          </p>
        )}

        {!recovery && (
          <div className="authFooter">
            <p className="authSwitch">
              {register ? (
                <>
                  Already have an account?{" "}
                  <button
                    type="button"
                    className="authInlineLink"
                    onClick={() => {
                      setFormError("");
                      set(false);
                    }}
                  >
                    Sign in here →
                  </button>
                </>
              ) : (
                <>
                  Don&apos;t have an account yet?{" "}
                  <button
                    type="button"
                    className="authInlineLink"
                    onClick={() => {
                      setFormError("");
                      set(true);
                    }}
                  >
                    Create Account →
                  </button>
                </>
              )}
            </p>
            <p className="authTrust">
              <ShieldCheck size={15} />
              {register
                ? "256-Bit SSL Encrypted & Protected Account"
                : "Secure 256-Bit Encrypted Member Session"}
            </p>
            <p className="authTeamLink">
              Work on the site team? <Link href="/admin/login">Admin sign in</Link>
            </p>
          </div>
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
      // Persist the member session in Postgres (adoption.user_sessions) + httpOnly cookie.
      await fetch("/api/auth/session", {
        method: "POST",
        headers: await headers(),
      }).catch(() => {});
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
  } else if (path === "/signin" || path === "/signup")
    content = (
      <Login
        demo={data.demo}
        complete={complete}
        message={message}
        initialRegister={path === "/signup"}
      />
    );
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
