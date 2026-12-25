"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  LayoutDashboard,
  PawPrint,
  Building2,
  Users,
  FileCheck2,
  Flag,
  Sparkles,
  Mail,
  Settings,
  ShieldCheck,
  Search,
  RefreshCw,
  ExternalLink,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Star,
  Download,
  X,
  ArrowRight,
  RotateCcw,
  Send,
  FileText,
  Lock,
  LogOut,
  Eye,
  EyeOff,
  ChevronRight,
  ArrowUpRight,
  Plus,
  Globe,
} from "lucide-react";
import { api, auth, download, endSession, formData, headers, isStaff, localInput } from "./client";
import { adminSections } from "./content";
import { Listing, ShelterForm, Team, Workflow } from "./dashboard";
import { Opportunities } from "./community-ui";
import { AddApplication } from "./admin-extra";
import { AnalyticsReport, QuickEdit, WebsiteText } from "./admin-extra";
import { canApplyListingDecision } from "./moderation";
import { ArticlesAdmin, ContactInbox } from "./admin-content";
import { money } from "./region";

export function AdminLogin({ demo, onSuccess }: { demo: boolean; onSuccess: () => void }) {
  const loginReason = useSearchParams().get("reason") || "";
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(
    loginReason === "timeout"
      ? "Signed out automatically after 60 minutes of inactivity."
      : loginReason === "unauthorized"
        ? "Please sign in with an authorized administrator account."
        : "",
  );

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr("");
    setBusy(true);
    try {
      const res = await fetch("/api/admin/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      if (res.ok) {
        // One identity at a time: a member session in this browser ends here.
        await auth?.auth.signOut({ scope: "local" });
        onSuccess();
        return;
      }
      // Other administrators and moderators use their own account. Members are refused.
      if (auth && res.status === 401) {
        const supa = await auth.auth.signInWithPassword({ email, password });
        if (!supa.error && supa.data.session) {
          if (isStaff((await api()).account)) {
            onSuccess();
            return;
          }
          await endSession();
          setErr("This account does not have admin access. Please use the member sign-in page.");
          return;
        }
      }
      const data = await res.json().catch(() => ({}));
      setErr(data.error || "Invalid administrator credentials.");
    } catch {
      setErr("Unable to sign in. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="execLoginShell">
      <div className="execLoginTopRule" aria-hidden="true" />

      <header className="execLoginHeader">
        <Link href="/" className="execLoginBrand" aria-label="AdoptDontShop.com home">
          <img src="/media/logo.png" alt="AdoptDontShop.com" />
        </Link>
        <div className="execLoginStatus">
          <span className="execLoginLiveDot" />
          <span>Production Live</span>
          <span className="execLoginSep">·</span>
          <span className="execLoginVer">v2.4.0</span>
        </div>
      </header>

      <main className="execLoginGrid">
        <section className="execLoginIntro">
          <span className="execEnginePill">
            <ShieldCheck size={14} /> AdoptDontShop Executive Engine
          </span>
          <h1>
            Enterprise Control &amp; Shelter Operations CMS
          </h1>
          <p className="execIntroLead">
            Centralized administrative gateway for adoptable pet listings,
            verified rescue partners, adoption &amp; foster workflows, and live
            site content distribution.
          </p>

          <div className="execFeatureRow">
            <div className="execFeatureCard">
              <strong>
                <PawPrint size={15} /> Live Pet &amp; Rescue Catalog
              </strong>
              <p>
                Real-time listing moderation, urgent deadlines, and partner
                shelter verification.
              </p>
            </div>
            <div className="execFeatureCard">
              <strong>
                <FileCheck2 size={15} /> Adoption Pipeline Engine
              </strong>
              <p>
                End-to-end application tracking, meeting coordination, and
                immutable audit trails.
              </p>
            </div>
          </div>

          <p className="execIntroTrust">
            <CheckCircle2 size={16} />
            <span>Role authorization with cryptographic session signatures.</span>
          </p>
        </section>

        <section className="execLoginCardCol">
          <div className="execLoginCard">
            <div className="execCardTopAccent" aria-hidden="true" />
            <div className="execCardHeadRow">
              <span className="execConsoleTag">
                <Lock size={12} /> ADMIN CONSOLE
              </span>
              <span className="execSslTag">
                <i /> 256-bit SSL
              </span>
            </div>

            <h2>Executive Sign In</h2>
            <p className="execCardSub">
              Enter administrator credentials to manage pets, shelters, and
              adoptions.
            </p>

            {err && (
              <div className="adminLoginError" role="alert">
                <AlertTriangle size={16} />
                <span>{err}</span>
              </div>
            )}

            <form className="execLoginForm" onSubmit={submit}>
              <label className="authField">
                <span className="authLabel">ADMINISTRATOR EMAIL</span>
                <span className="authInputWrap">
                  <Mail size={16} />
                  <input
                    type="email"
                    name="email"
                    required
                    autoComplete="username"
                    placeholder="admin@adoptdontshop.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </span>
              </label>

              <label className="authField">
                <span className="authLabelRow">
                  <span className="authLabel">MASTER PASSWORD</span>
                  <span className="execSessionNote">1-Hour Session</span>
                </span>
                <span className="authInputWrap">
                  <Lock size={16} />
                  <input
                    type={showPw ? "text" : "password"}
                    name="password"
                    required
                    autoComplete="current-password"
                    placeholder="••••••••••••"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                  <button
                    type="button"
                    className="authEyeBtn"
                    aria-label={showPw ? "Hide password" : "Show password"}
                    onClick={() => setShowPw(!showPw)}
                  >
                    {showPw ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </span>
              </label>

              <button
                type="submit"
                disabled={busy}
                className="red execLoginSubmit"
              >
                {busy ? "Verifying Credentials…" : "Sign In to Management Console"}
                {!busy && <ArrowRight size={16} />}
              </button>
            </form>

            <p className="execCardTrust">
              <ShieldCheck size={14} />
              Encrypted TLS session · Rate limited · Audit logged
            </p>

            {demo && (
              <div className="execLoginDemo">
                <span>Local demo:</span>
                {["Administrator", "Moderator"].map((r, i) => (
                  <button
                    key={r}
                    type="button"
                    className="adminBtn"
                    onClick={() =>
                      api({ action: "demo", role: 4 + i })
                        .then(onSuccess)
                        .catch((e) => setErr(e.message))
                    }
                  >
                    {r}
                  </button>
                ))}
              </div>
            )}
          </div>

          <Link href="/" className="execReturnLink">
            ← Return to AdoptDontShop.com
          </Link>
        </section>
      </main>

      <footer className="execLoginFooter">
        <span>
          © {new Date().getFullYear()} AdoptDontShop.com. All rights reserved.
          Executive Management System.
        </span>
        <div className="execFooterMeta">
          <span>SSL 256-Bit</span>
          <span>·</span>
          <span>Zero Trust Architecture</span>
          <span>·</span>
          <span>Audit Logged</span>
        </div>
      </footer>
    </div>
  );
}

type ModuleKey =
  | "Overview"
  | "Analytics report"
  | "Website text"
  | "Pet listings"
  | "Shelters & rescues"
  | "Users"
  | "Applications & adoptions"
  | "Reports"
  | "Contact inbox"
  | "Articles"
  | "Homepage & content"
  | "Notification delivery"
  | "Settings & audit logs";

const NAV_GROUPS: {
  label: string;
  items: { key: ModuleKey; Icon: any; badgeKey?: string }[];
}[] = [
  {
    label: "Workspace",
    items: [
      { key: "Overview", Icon: LayoutDashboard },
      { key: "Analytics report", Icon: FileText },
    ],
  },
  {
    label: "Moderation",
    items: [
      { key: "Pet listings", Icon: PawPrint, badgeKey: "pendingPets" },
      { key: "Shelters & rescues", Icon: Building2, badgeKey: "pendingOrgs" },
      { key: "Reports", Icon: Flag, badgeKey: "openReports" },
      { key: "Contact inbox", Icon: Mail, badgeKey: "openContacts" },
    ],
  },
  {
    label: "Operations",
    items: [
      { key: "Applications & adoptions", Icon: FileCheck2 },
      { key: "Users", Icon: Users },
      {
        key: "Notification delivery",
        Icon: Mail,
        badgeKey: "failedEmails",
      },
    ],
  },
  {
    label: "Publishing & System",
    items: [
      { key: "Homepage & content", Icon: Sparkles, badgeKey: "pendingStories" },
      { key: "Articles", Icon: FileText },
      { key: "Website text", Icon: FileText },
      { key: "Settings & audit logs", Icon: Settings },
    ],
  },
];

const MODULE_META: Record<ModuleKey, string> = {
  Overview: "Live platform health, moderation queues, and recent activity.",
  "Pet listings":
    "Review submissions, inspect photos, manage featured status, and moderate listings.",
  "Shelters & rescues":
    "Verify rescue documents, inspect staff memberships, and manage organization standing.",
  Users:
    "Search member accounts, review organization memberships, and manage roles or access.",
  "Applications & adoptions":
    "Audit adoption workflow timelines, handover records, and signed agreements.",
  Reports:
    "Triage user-submitted listing reports with internal notes and documented outcomes.",
  "Analytics report":
    "Listings, applications and adoptions over time, with printing and spreadsheet export.",
  "Website text": "Edit the homepage wording, announcement and information pages.",
  "Contact inbox": "Read messages and abuse reports sent from the public site.",
  Articles: "Write, schedule and publish pet care resources.",
  "Homepage & content":
    "Curate featured pets, verified urgent deadlines, Happy Tails stories, and subscribers.",
  "Notification delivery":
    "Monitor the persistent email queue, inspect failures, and retry eligible deliveries.",
  "Settings & audit logs":
    "Configure public site settings and review the immutable administrative audit trail.",
};

function badgeTone(status: string): string {
  const s = (status || "").toLowerCase();
  if (
    [
      "available",
      "approved",
      "published",
      "completed",
      "sent",
      "resolved",
      "active",
      "accepted",
    ].includes(s)
  )
    return "adminBadge success";
  if (
    [
      "pending",
      "hold",
      "queued",
      "reviewing",
      "submitted",
      "info requested",
      "meeting proposed",
      "meeting confirmed",
      "changes_requested",
      "moderator",
    ].includes(s)
  )
    return "adminBadge warn";
  if (
    ["declined", "rejected", "suspended", "failed", "open", "admin"].includes(s)
  )
    return "adminBadge danger";
  return "adminBadge neutral";
}

export function AdminDashboard({
  section,
  version,
  action,
  message,
  onReload,
  onSignOut,
}: {
  section: string;
  version: number;
  action: (body: any, success: string) => Promise<boolean>;
  message: (msg: string) => void;
  onReload: () => void;
  onSignOut?: () => void;
}) {
  const [data, setData] = useState<any>(null);
  const [error, setError] = useState("");
  const mod = (adminSections[section] || "Overview") as ModuleKey;
  const edit = useSearchParams().get("edit") || "";
  // pushState changes the address without a server round trip. Next keeps its hooks in sync.
  const go = (slug: string, record = "") => {
    window.history.pushState(
      null,
      "",
      "/admin" +
        (slug && "/" + slug) +
        (record && "?edit=" + encodeURIComponent(record)),
    );
    window.scrollTo(0, 0);
  };
  const setMod = (key: ModuleKey) =>
    go(Object.keys(adminSections).find((s) => adminSections[s] === key) || "");
  const [manage, setManage] = useState("");
  const [delivering, setDelivering] = useState(false);

  // 60-minute inactivity auto-logout & live countdown pill
  const SESSION_LIMIT_MS = 60 * 60 * 1000;
  const [sessionSecs, setSessionSecs] = useState(3600);
  const touchSession = () => {
    try {
      localStorage.setItem("admin_last_activity", String(Date.now()));
    } catch {}
    setSessionSecs(3600);
  };
  useEffect(() => {
    const now = Date.now();
    try {
      const prev = Number(localStorage.getItem("admin_last_activity") || "0");
      if (!prev || now - prev >= SESSION_LIMIT_MS) {
        localStorage.setItem("admin_last_activity", String(now));
      }
    } catch {}
    let lastTouch = now;
    const onActivity = () => {
      const t = Date.now();
      if (t - lastTouch > 10_000) {
        lastTouch = t;
        try {
          localStorage.setItem("admin_last_activity", String(t));
        } catch {}
      }
    };
    window.addEventListener("click", onActivity);
    window.addEventListener("keydown", onActivity);
    const timer = setInterval(() => {
      let last = lastTouch;
      try {
        last = Number(localStorage.getItem("admin_last_activity") || lastTouch);
      } catch {}
      const remaining = Math.max(0, Math.floor((SESSION_LIMIT_MS - (Date.now() - last)) / 1000));
      setSessionSecs(remaining);
      if (remaining === 0 && onSignOut) {
        clearInterval(timer);
        onSignOut();
      }
    }, 1000);
    return () => {
      clearInterval(timer);
      window.removeEventListener("click", onActivity);
      window.removeEventListener("keydown", onActivity);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const sessionLabel = `${String(Math.floor(sessionSecs / 60)).padStart(2, "0")}m ${String(sessionSecs % 60).padStart(2, "0")}s Session`;

  // Filters
  const [petQuery, setPetQuery] = useState("");
  const [petStatus, setPetStatus] = useState("");
  const [petSpecies, setPetSpecies] = useState("");
  const [orgStatus, setOrgStatus] = useState("");
  const [userQuery, setUserQuery] = useState("");
  const [reportFilter, setReportFilter] = useState("open");
  const [auditQuery, setAuditQuery] = useState("");
  const [appQuery, setAppQuery] = useState("");
  const [appStage, setAppStage] = useState("");

  // Moderation confirmation modal state
  const [pendingAction, setPendingAction] = useState<{
    title: string;
    subtitle?: string;
    payload: Record<string, any>;
    success: string;
    requireReason?: boolean;
  } | null>(null);
  const [reason, setReason] = useState("");
  const [notes, setNotes] = useState("");

  useEffect(() => {
    let alive = true;
    api(undefined, "admin")
      .then((d) => {
        if (alive) {
          setData(d);
          setError("");
        }
      })
      .catch((e) => alive && setError(e.message));
    return () => {
      alive = false;
    };
  }, [version]);

  useEffect(() => {
    if (!pendingAction) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setPendingAction(null);
        setReason("");
        setNotes("");
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [pendingAction]);

  if (error && !data) {
    return (
      <main className="wrap inside">
        <div className="adminErrorCard">
          <ShieldCheck size={32} color="#d71f30" />
          <h1>Admin dashboard</h1>
          <p>{error}</p>
          <div className="actions">
            <button className="red" onClick={onReload}>
              Try again
            </button>
            {onSignOut && (
              <button onClick={onSignOut}>Sign in with another account</button>
            )}
            <Link href="/dashboard">Back to my dashboard</Link>
          </div>
        </div>
      </main>
    );
  }

  if (!data) {
    return (
      <main className="wrap inside">
        <div className="adminLoading">Loading operations console…</div>
      </main>
    );
  }

  const isAdmin = Boolean(
    data.currentUser?.admin || data.currentUser?.role === "admin",
  );
  const c = data.counts;

  const confirmAndRun = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pendingAction) return;
    const payload = {
      ...pendingAction.payload,
      ...(reason ? { reason } : {}),
      ...(notes ? { notes } : {}),
    };
    const ok = await action(payload, pendingAction.success);
    if (ok) {
      setPendingAction(null);
      setReason("");
      setNotes("");
    }
  };

  const filteredPets = data.pets.filter((p: any) => {
    if (petStatus && p.status !== petStatus) return false;
    if (petSpecies && p.species !== petSpecies) return false;
    if (petQuery) {
      const q = petQuery.toLowerCase();
      const hay =
        `${p.name} ${p.breed} ${p.city} ${p.owner_email || ""} ${p.org_name || ""}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const filteredOrgs = data.organizations.filter((o: any) =>
    orgStatus ? o.status === orgStatus : true,
  );

  const filteredUsers = data.users.filter((u: any) => {
    if (!userQuery) return true;
    const q = userQuery.toLowerCase();
    return `${u.email} ${u.display_name || ""} ${u.role}`
      .toLowerCase()
      .includes(q);
  });

  const filteredReports = data.reports.filter((r: any) =>
    reportFilter ? r.status === reportFilter : true,
  );

  const filteredApps = (data.applications || []).filter((a: any) => {
    if (appStage === "submitted" && a.status !== "submitted") return false;
    if (
      appStage === "reviewing" &&
      !["reviewing", "info requested", "shortlisted"].includes(a.status)
    )
      return false;
    if (
      appStage === "meeting" &&
      !["meeting proposed", "meeting confirmed", "home verification"].includes(a.status)
    )
      return false;
    if (appStage === "accepted" && a.status !== "accepted") return false;
    if (appStage === "completed" && a.status !== "completed") return false;
    if (
      appStage === "closed" &&
      !["declined", "withdrawn", "closed"].includes(a.status)
    )
      return false;
    if (appQuery) {
      const q = appQuery.toLowerCase();
      const hay =
        `${a.pet_name || ""} ${a.applicant_email || ""} ${a.caregiver_email || ""} ${a.status || ""} ${a.applicant_details?.full_name || ""}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const filteredAudit = data.audit.filter((a: any) => {
    if (!auditQuery) return true;
    const q = auditQuery.toLowerCase();
    return `${a.actor_email || ""} ${a.action || ""} ${a.target_type || ""} ${a.details || ""} ${a.record || ""}`
      .toLowerCase()
      .includes(q);
  });

  const runDeliveryQueue = async () => {
    setDelivering(true);
    try {
      const res = await fetch("/api/deliver", {
        method: "POST",
        headers: {
          ...(await headers()),
          "Content-Type": "application/json",
        },
        body: JSON.stringify({}),
      });
      const out = await res.json();
      if (!res.ok) throw new Error(out.error || "Delivery failed.");
      message(
        `Processed queue: ${out.sent} sent, ${out.failed} failed, ${out.skipped} skipped.`,
      );
      onReload();
    } catch (e: any) {
      message(e.message);
    } finally {
      setDelivering(false);
    }
  };

  return (
    <div className="adminShell execAdmin">
      <aside className="adminSidebar execSidebar" aria-label="Admin navigation">
        <div className="execLogoWrap">
          <Link href="/admin" className="execLogoPill" onClick={(e) => { e.preventDefault(); setMod("Overview"); }}>
            <img src="/media/logo.png" alt="AdoptDontShop.com" />
          </Link>
        </div>

        <nav className="adminNav execNav" aria-label="Admin sections">
          {NAV_GROUPS.map((group) => (
            <div key={group.label} className="adminNavGroup">
              <div className="adminNavGroupLabel">{group.label}</div>
              {group.items.map(({ key, Icon, badgeKey }) => {
                const count = badgeKey ? Number(c[badgeKey] || 0) : 0;
                const active = mod === key;
                return (
                  <button
                    key={key}
                    type="button"
                    className={"adminNavItem " + (active ? "active" : "")}
                    onClick={() => setMod(key)}
                  >
                    <Icon size={16} />
                    <span>{key === "Overview" ? "Dashboard" : key}</span>
                    {count > 0 && <em className="adminNavBadge">{count}</em>}
                    {active && <ChevronRight size={15} className="execActiveChev" />}
                  </button>
                );
              })}
            </div>
          ))}
        </nav>

        <div className="execUserCard">
          <div className="execUserAvatar">
            {(data.currentUser.display_name || data.currentUser.email || "A")[0].toUpperCase()}
          </div>
          <div className="execUserInfo">
            <strong title={data.currentUser.email}>
              {data.currentUser.display_name || "AdoptDontShop Admin"}
            </strong>
            <span className="execRoleDot">
              <i /> {isAdmin ? "SUPER_ADMIN" : "MODERATOR"}
            </span>
          </div>
          {onSignOut && (
            <button
              type="button"
              className="execLogoutIcon"
              title="Sign out"
              aria-label="Sign out"
              onClick={onSignOut}
            >
              <LogOut size={16} />
            </button>
          )}
        </div>
      </aside>

      <div className="execRightCol">
        <header className="execTopHeader">
          <div className="execHeaderTitle">
            <h1>{mod === "Overview" ? "Dashboard" : mod}</h1>
          </div>
          <div className="execHeaderActions">
            <button
              type="button"
              className="execSessionPill"
              onClick={touchSession}
              title="Click to reset 60-minute inactivity timer"
            >
              <Clock size={14} />
              <span>{sessionLabel}</span>
              <RefreshCw size={13} />
            </button>
            <a
              href="/"
              target="_blank"
              rel="noopener noreferrer"
              className="execLiveBtn"
            >
              View Live Website <ExternalLink size={14} />
            </a>
          </div>
        </header>

        <main className="adminMain execMain">

        {mod === "Analytics report" && <AnalyticsReport data={data} open={go} />}
        {mod === "Website text" &&
          (isAdmin ? (
            <WebsiteText
              settings={data.settings}
              action={action}
              edit={edit}
              setEdit={(page) => go("pages", page)}
            />
          ) : (
            <p className="adminEmpty">Only administrators can edit website text.</p>
          ))}
        {isAdmin && edit === "new" && mod === "Pet listings" && (
          <Listing
            admin
            orgs={data.organizations.filter((o: any) => o.status === "approved")}
            pet={null}
            action={action}
            message={message}
            done={() => go("listings")}
          />
        )}
        {isAdmin && edit === "new" && mod === "Shelters & rescues" && (
          <ShelterForm
            admin
            action={action}
            message={message}
            done={() => go("shelters")}
          />
        )}
        {isAdmin && edit === "new" && mod === "Applications & adoptions" && (
          <AddApplication
            pets={data.pets.filter((p: any) => p.status === "available")}
            action={action}
            done={() => go("applications")}
          />
        )}
        {mod === "Pet listings" &&
          isAdmin &&
          data.pets
            .filter((p: any) => p.id === edit)
            .map((p: any) => (
              <Listing
                key={p.id}
                admin
                orgs={[]}
                pet={p}
                action={action}
                message={message}
                done={() => go("listings")}
              />
            ))}
        {mod === "Overview" && (
          <div className="adminSectionStack">
            <section className="execHeroBanner">
              <div className="execHeroCopy">
                <span className="execHeroBadge">
                  ADOPTDONTSHOP CMS • ONLINE &amp; CONNECTED
                </span>
                <h2>Executive Control Center</h2>
                <p>
                  Manage your adoptable pet catalog, verified rescue partners,
                  adoption &amp; foster applications, donations, and live site
                  content.
                </p>
              </div>
              <div className="execHeroActions">
                <button
                  type="button"
                  className="execHeroGhost"
                  onClick={onReload}
                >
                  <RefreshCw size={14} /> REFRESH
                </button>
                {isAdmin && (
                  <>
                    <button
                      type="button"
                      className="execHeroPrimary"
                      onClick={() => go("listings", "new")}
                    >
                      <Plus size={15} /> ADD NEW PET
                    </button>
                    <button
                      type="button"
                      className="execHeroGhost"
                      onClick={() => go("shelters", "new")}
                    >
                      <Building2 size={14} /> ADD SHELTER
                    </button>
                  </>
                )}
                <button
                  type="button"
                  className="execHeroGhost"
                  onClick={() => setMod("Settings & audit logs")}
                >
                  <Globe size={14} /> SITE SETTINGS
                </button>
              </div>
            </section>

            <section className="execKpiGrid" aria-label="Platform metrics">
              <button
                type="button"
                className="execKpiCard"
                onClick={() => {
                  setPetStatus("available");
                  setMod("Pet listings");
                }}
              >
                <div className="execKpiTop">
                  <span className="execKpiIcon warm">
                    <PawPrint size={18} />
                  </span>
                  <ArrowUpRight size={16} className="execKpiArrow" />
                </div>
                <strong className="execKpiValue">{c.availablePets}</strong>
                <span className="execKpiLabel">AVAILABLE PETS</span>
                <span className="execKpiSub">
                  {data.pets.length} total listings in DB
                </span>
              </button>

              <button
                type="button"
                className="execKpiCard"
                onClick={() => setMod("Shelters & rescues")}
              >
                <div className="execKpiTop">
                  <span className="execKpiIcon slate">
                    <Building2 size={18} />
                  </span>
                  <ArrowUpRight size={16} className="execKpiArrow" />
                </div>
                <strong className="execKpiValue">
                  {data.organizations.length}
                </strong>
                <span className="execKpiLabel">SHELTERS &amp; RESCUES</span>
                <span className="execKpiSub">
                  {c.pendingOrgs} awaiting verification
                </span>
              </button>

              <button
                type="button"
                className="execKpiCard"
                onClick={() => setMod("Applications & adoptions")}
              >
                <div className="execKpiTop">
                  <span className="execKpiIcon amber">
                    <FileCheck2 size={18} />
                  </span>
                  <ArrowUpRight size={16} className="execKpiArrow" />
                </div>
                <strong className="execKpiValue">{c.totalApplications}</strong>
                <span className="execKpiLabel">ADOPTION PIPELINE</span>
                <span className="execKpiSub">
                  {c.completedAdoptions} completed handovers
                </span>
              </button>

              <button
                type="button"
                className="execKpiCard"
                onClick={() => setMod("Users")}
              >
                <div className="execKpiTop">
                  <span className="execKpiIcon green">
                    <Users size={18} />
                  </span>
                  <ArrowUpRight size={16} className="execKpiArrow" />
                </div>
                <strong className="execKpiValue">{c.totalUsers}</strong>
                <span className="execKpiLabel">REGISTERED MEMBERS</span>
                <span className="execKpiSub">
                  Adopters, owners &amp; rescue staff
                </span>
              </button>

              <button
                type="button"
                className="execKpiCard"
                onClick={() => {
                  setPetStatus("pending");
                  setMod("Pet listings");
                }}
              >
                <div className="execKpiTop">
                  <span className="execKpiIcon blue">
                    <Clock size={18} />
                  </span>
                  <ArrowUpRight size={16} className="execKpiArrow" />
                </div>
                <strong className="execKpiValue">
                  {c.pendingPets + c.openReports}
                </strong>
                <span className="execKpiLabel">MODERATION QUEUE</span>
                <span className="execKpiSub">
                  {c.pendingPets} pets · {c.openReports} open reports
                </span>
              </button>

              <button
                type="button"
                className="execKpiCard"
                onClick={() => setMod("Homepage & content")}
              >
                <div className="execKpiTop">
                  <span className="execKpiIcon indigo">
                    <Sparkles size={18} />
                  </span>
                  <ArrowUpRight size={16} className="execKpiArrow" />
                </div>
                <strong className="execKpiValue">
                  {data.stories?.length || 0}
                </strong>
                <span className="execKpiLabel">CONTENT &amp; STORIES</span>
                <span className="execKpiSub">
                  {c.totalDonations} recorded rescue pledges
                </span>
              </button>
            </section>

            <div className="adminTwoCol">
              <section className="adminCard">
                <div className="adminCardHead">
                  <h2>Attention required</h2>
                  <small>Priority queues</small>
                </div>
                <div className="adminQueueList">
                  <div className="adminQueueRow">
                    <div>
                      <strong>Pet listing approvals</strong>
                      <p>{c.pendingPets} listing(s) waiting for review</p>
                    </div>
                    <button
                      type="button"
                      className="adminBtn"
                      onClick={() => {
                        setPetStatus("pending");
                        setMod("Pet listings");
                      }}
                    >
                      Review <ArrowRight size={14} />
                    </button>
                  </div>
                  <div className="adminQueueRow">
                    <div>
                      <strong>Shelter verifications</strong>
                      <p>{c.pendingOrgs} organization(s) pending verification</p>
                    </div>
                    <button
                      type="button"
                      className="adminBtn"
                      onClick={() => {
                        setOrgStatus("pending");
                        setMod("Shelters & rescues");
                      }}
                    >
                      Review <ArrowRight size={14} />
                    </button>
                  </div>
                  <div className="adminQueueRow">
                    <div>
                      <strong>Open safety reports</strong>
                      <p>{c.openReports} unresolved report(s)</p>
                    </div>
                    <button
                      type="button"
                      className="adminBtn"
                      onClick={() => {
                        setReportFilter("open");
                        setMod("Reports");
                      }}
                    >
                      Triage <ArrowRight size={14} />
                    </button>
                  </div>
                  <div className="adminQueueRow">
                    <div>
                      <strong>Happy Tails submissions</strong>
                      <p>{c.pendingStories} story submission(s) pending</p>
                    </div>
                    <button
                      type="button"
                      className="adminBtn"
                      onClick={() => setMod("Homepage & content")}
                    >
                      Review <ArrowRight size={14} />
                    </button>
                  </div>
                </div>
              </section>

              <section className="adminCard">
                <div className="adminCardHead">
                  <h2>Recent audit activity</h2>
                  <button
                    type="button"
                    className="adminLinkBtn"
                    onClick={() => setMod("Settings & audit logs")}
                  >
                    View all →
                  </button>
                </div>
                {data.audit.length === 0 ? (
                  <p className="adminEmpty">No administrative actions recorded yet.</p>
                ) : (
                  <ul className="adminTimeline">
                    {data.audit.slice(0, 6).map((a: any) => (
                      <li key={a.id}>
                        <span className="adminTimelineDot" />
                        <div>
                          <div className="adminTimelineHead">
                            <strong>{a.action}</strong>
                            <time>{new Date(a.created).toLocaleString()}</time>
                          </div>
                          <p>
                            {a.actor_email || "system"}
                            {a.target_type ? ` · ${a.target_type}` : ""}
                            {a.details ? ` — ${a.details}` : ""}
                          </p>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </div>
          </div>
        )}

        {mod === "Pet listings" && (
          <div className="adminSectionStack">
            <div className="adminToolbar">
              <div className="adminSearchBox">
                <Search size={16} />
                <input
                  aria-label="Search listings"
                  placeholder="Search name, breed, owner, shelter…"
                  value={petQuery}
                  onChange={(e) => setPetQuery(e.target.value)}
                />
              </div>
              <select
                aria-label="Filter status"
                value={petStatus}
                onChange={(e) => setPetStatus(e.target.value)}
              >
                <option value="">All statuses</option>
                {[
                  "draft",
                  "pending",
                  "changes_requested",
                  "available",
                  "hold",
                  "adopted",
                  "declined",
                  "suspended",
                  "archived",
                ].map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
              <select
                aria-label="Filter species"
                value={petSpecies}
                onChange={(e) => setPetSpecies(e.target.value)}
              >
                <option value="">All species</option>
                {["Dog", "Cat", "Other"].map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
              <button
                type="button"
                className="adminBtn"
                onClick={() => {
                  setPetQuery("");
                  setPetStatus("");
                  setPetSpecies("");
                }}
              >
                Reset
              </button>
              <span className="adminCountPill">
                {filteredPets.length} of {data.pets.length}
              </span>
              {isAdmin && (
                <button
                  type="button"
                  className="adminBtn primary"
                  onClick={() => go("listings", "new")}
                >
                  <Plus size={15} /> Add Pet
                </button>
              )}
            </div>

            {filteredPets.length === 0 ? (
              <div className="adminCard">
                <p className="adminEmpty">No pet listings match these filters.</p>
              </div>
            ) : (
              <div className="adminRecordList">
                {filteredPets.map((p: any) => (
                  <article className="adminCard adminListingRow" key={p.id}>
                    <div className="adminListingMedia">
                      {p.photos?.[0] ? (
                        <img src={p.photos[0]} alt={p.name} />
                      ) : (
                        <div className="adminImgPlaceholder">
                          <PawPrint size={24} />
                        </div>
                      )}
                    </div>
                    <div className="adminListingBody">
                      <div className="adminRowHeader">
                        <h3>{p.name}</h3>
                        <span className={badgeTone(p.status)}>{p.status}</span>
                        {p.possible_duplicate && (
                          <span className="adminBadge danger">Possible duplicate</span>
                        )}
                        {p.featured && (
                          <span className="adminBadge warn">
                            <Star size={12} /> Featured
                          </span>
                        )}
                        {p.deadline && (
                          <span className="adminBadge danger">
                            <Clock size={12} />{" "}
                            {new Date(p.deadline).toLocaleDateString()}
                          </span>
                        )}
                      </div>
                      <p className="adminMetaLine">
                        {p.species} · {p.breed} · {p.city} · Owner:{" "}
                        <strong>{p.owner_email || p.owner}</strong>
                        {p.org_name
                          ? ` · Shelter: ${p.org_name}`
                          : " · Private owner"}
                      </p>
                      {p.story && <p className="adminExcerpt">{p.story}</p>}
                      {p.review_notes && (
                        <div className="adminNoteBox">
                          <strong>Moderation note:</strong> {p.review_notes}
                        </div>
                      )}
                      <div className="adminActionBar">
                        {canApplyListingDecision(p.status, "approve") && (
                          <button
                            type="button"
                            className="adminBtn primary"
                            onClick={() =>
                              action(
                                {
                                  action: "listingDecision",
                                  id: p.id,
                                  decision: "approve",
                                },
                                `${p.name} approved and published.`,
                              )
                            }
                          >
                            Approve &amp; Publish
                          </button>
                        )}
                        {isAdmin && ["draft", "archived"].includes(p.status) && (
                          <button
                            type="button"
                            className="adminBtn primary"
                            onClick={() =>
                              action(
                                {
                                  action: "listingDecision",
                                  id: p.id,
                                  decision: "approve",
                                  asAdmin: true,
                                },
                                `${p.name} published.`,
                              )
                            }
                          >
                            Publish
                          </button>
                        )}
                        {canApplyListingDecision(
                          p.status,
                          "request_changes",
                        ) && (
                          <button
                            type="button"
                            className="adminBtn"
                            onClick={() =>
                              setPendingAction({
                                title: `Request changes for ${p.name}`,
                                subtitle:
                                  "The caregiver will be notified and can edit and resubmit.",
                                payload: {
                                  action: "listingDecision",
                                  id: p.id,
                                  decision: "request_changes",
                                },
                                success: "Changes requested.",
                                requireReason: true,
                              })
                            }
                          >
                            Request changes
                          </button>
                        )}
                        {canApplyListingDecision(p.status, "decline") && (
                          <button
                            type="button"
                            className="adminBtn"
                            onClick={() =>
                              setPendingAction({
                                title: `Reject ${p.name}`,
                                subtitle:
                                  "Declines the listing and records the reason in the audit log.",
                                payload: {
                                  action: "listingDecision",
                                  id: p.id,
                                  decision: "decline",
                                },
                                success: "Listing declined.",
                                requireReason: true,
                              })
                            }
                          >
                            Reject
                          </button>
                        )}
                        {canApplyListingDecision(p.status, "suspend") && (
                          <button
                            type="button"
                            className="adminBtn danger"
                            onClick={() =>
                              setPendingAction({
                                title: `Suspend ${p.name}`,
                                subtitle:
                                  "Immediately removes this listing from public visibility.",
                                payload: {
                                  action: "listingDecision",
                                  id: p.id,
                                  decision: "suspend",
                                },
                                success: "Listing suspended.",
                                requireReason: true,
                              })
                            }
                          >
                            Suspend
                          </button>
                        )}
                        {canApplyListingDecision(p.status, "archive") && (
                          <button
                            type="button"
                            className="adminBtn"
                            onClick={() =>
                              setPendingAction({
                                title: `Archive ${p.name}`,
                                payload: {
                                  action: "listingDecision",
                                  id: p.id,
                                  decision: "archive",
                                },
                                success: "Listing archived.",
                                requireReason: true,
                              })
                            }
                          >
                            Archive
                          </button>
                        )}
                        <button
                          type="button"
                          className="adminBtn"
                          onClick={() =>
                            action(
                              {
                                action: "listingDecision",
                                id: p.id,
                                decision: p.featured ? "unfeature" : "feature",
                              },
                              p.featured
                                ? "Removed from featured."
                                : "Marked as featured.",
                            )
                          }
                        >
                          <Star size={14} />
                          {p.featured ? "Unfeature" : "Feature"}
                        </button>
                        {isAdmin && (
                          <button
                            type="button"
                            className="adminBtn"
                            aria-label={"Edit " + p.name}
                            onClick={() => go("listings", p.id)}
                          >
                            Edit
                          </button>
                        )}
                        <Link
                          className="adminLinkBtn"
                          href={`/pets/${p.id}`}
                        >
                          Preview <ExternalLink size={13} />
                        </Link>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>
        )}

        {mod === "Shelters & rescues" && (
          <div className="adminSectionStack">
            <div className="adminToolbar">
              <select
                aria-label="Filter organization status"
                value={orgStatus}
                onChange={(e) => setOrgStatus(e.target.value)}
              >
                <option value="">All statuses</option>
                {[
                  "pending",
                  "approved",
                  "changes_requested",
                  "declined",
                  "suspended",
                ].map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
              <span className="adminCountPill">
                {filteredOrgs.length} organization(s)
              </span>
              {isAdmin && (
                <button
                  type="button"
                  className="adminBtn primary"
                  onClick={() => go("shelters", "new")}
                >
                  <Plus size={15} /> Add Shelter
                </button>
              )}
            </div>

            {filteredOrgs.length === 0 ? (
              <div className="adminCard">
                <p className="adminEmpty">
                  No organizations match this filter.
                </p>
              </div>
            ) : (
              <div className="adminRecordList">
                {[...filteredOrgs].sort((x: any, y: any) => Number(y.id === edit) - Number(x.id === edit)).map((o: any) => {
                  const members = data.staff.filter((s: any) => s.org === o.id);
                  return (
                    <article className="adminCard" key={o.id}>
                      <div className="adminRowHeader">
                        <h3>{o.name}</h3>
                        <span className={badgeTone(o.status)}>{o.status}</span>
                      </div>
                      <p className="adminMetaLine">
                        Owner: <strong>{o.owner_email || o.owner}</strong>
                        {o.city ? ` · ${o.city}` : ""}
                        {o.website ? ` · ${o.website}` : ""}
                      </p>
                      <p className="adminExcerpt">{o.description}</p>
                      {o.review_notes && (
                        <div className="adminNoteBox">
                          <strong>Review notes:</strong> {o.review_notes}
                        </div>
                      )}
                      <div className="adminChips">
                        <span className="adminChipLabel">
                          Team ({members.length}):
                        </span>
                        {members.length === 0 ? (
                          <span className="adminChip">Owner only</span>
                        ) : (
                          members.map((m: any) => (
                            <span className="adminChip" key={m.person}>
                              {m.email || m.person} ({m.role})
                            </span>
                          ))
                        )}
                      </div>
                      <div className="adminActionBar">
                        {isAdmin && (
                          <QuickEdit
                            label={"Edit " + o.name}
                            fields={[
                              ["name", "Name", o.name],
                              ["description", "Description", o.description, true],
                              ["city", "City", o.city],
                              ["website", "Website", o.website],
                            ]}
                            send={(v) =>
                              action(
                                { action: "orgProfile", id: o.id, ...v },
                                "Organization updated.",
                              )
                            }
                          />
                        )}
                        {isAdmin && (
                          <QuickEdit
                            label="Change owner"
                            fields={[["owner_email", "New owner’s account email", ""]]}
                            send={(v) =>
                              action(
                                { action: "orgOwner", id: o.id, ...v },
                                "Owner changed.",
                              )
                            }
                          />
                        )}
                        {isAdmin && (
                          <button
                            type="button"
                            className="adminBtn"
                            aria-expanded={manage === o.id}
                            onClick={() => setManage(manage === o.id ? "" : o.id)}
                          >
                            {manage === o.id ? "Hide team & volunteers" : "Team & volunteers"}
                          </button>
                        )}
                        {o.verification && (
                          <button
                            type="button"
                            className="adminBtn"
                            onClick={() =>
                              download(o.verification).catch((e) =>
                                message(e.message),
                              )
                            }
                          >
                            <Download size={14} /> Verification doc
                          </button>
                        )}
                        {o.status !== "approved" && (
                          <button
                            type="button"
                            className="adminBtn primary"
                            onClick={() =>
                              action(
                                {
                                  action: "orgDecision",
                                  id: o.id,
                                  decision: "approve",
                                },
                                `${o.name} verified and approved.`,
                              )
                            }
                          >
                            Verify &amp; Approve
                          </button>
                        )}
                        <button
                          type="button"
                          className="adminBtn"
                          onClick={() =>
                            setPendingAction({
                              title: `Request corrections for ${o.name}`,
                              payload: {
                                action: "orgDecision",
                                id: o.id,
                                decision: "request_changes",
                              },
                              success: "Corrections requested.",
                              requireReason: true,
                            })
                          }
                        >
                          Request corrections
                        </button>
                        <button
                          type="button"
                          className="adminBtn danger"
                          onClick={() =>
                            setPendingAction({
                              title: `Suspend ${o.name}`,
                              payload: {
                                action: "orgDecision",
                                id: o.id,
                                decision: "suspend",
                              },
                              success: "Organization suspended.",
                              requireReason: true,
                            })
                          }
                        >
                          Suspend
                        </button>
                      </div>
                      {manage === o.id && (
                        <>
                          <h3>Team</h3>
                          <Team o={o} d={data} action={action} />
                          {o.status === "approved" && (
                            <>
                              <h3>Volunteering</h3>
                              <Opportunities o={o} d={data} action={action} />
                            </>
                          )}
                        </>
                      )}
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {mod === "Users" && (
          <div className="adminSectionStack">
            <div className="adminToolbar">
              <div className="adminSearchBox">
                <Search size={16} />
                <input
                  aria-label="Search accounts"
                  placeholder="Search email, name, or role…"
                  value={userQuery}
                  onChange={(e) => setUserQuery(e.target.value)}
                />
              </div>
              <span className="adminCountPill">
                {filteredUsers.length} account(s)
              </span>
            </div>

            <div className="adminCard adminTableWrap">
              <table className="adminTable">
                <thead>
                  <tr>
                    <th>Account</th>
                    <th>Role</th>
                    <th>Organizations</th>
                    <th>Alerts</th>
                    <th>Status</th>
                    {isAdmin && <th>Actions</th>}
                  </tr>
                </thead>
                <tbody>
                  {filteredUsers.map((u: any) => {
                    const memberships = data.staff.filter(
                      (s: any) => s.person === u.id,
                    );
                    const ownedOrgs = data.organizations.filter(
                      (o: any) => o.owner === u.id,
                    );
                    const orgList = [
                      ...ownedOrgs.map((o: any) => `${o.name} (owner)`),
                      ...memberships.map((m: any) => `${m.org_name} (${m.role})`),
                    ];
                    return (
                      <tr key={u.id}>
                        <td>
                          <strong>{u.email}</strong>
                          {u.display_name && (
                            <div className="adminSubCell">{u.display_name}</div>
                          )}
                        </td>
                        <td>
                          <span className={badgeTone(u.role)}>{u.role}</span>
                        </td>
                        <td>
                          {orgList.length ? orgList.join(", ") : "—"}
                        </td>
                        <td>{u.email_alerts ? "Enabled" : "Muted"}</td>
                        <td>
                          <span
                            className={badgeTone(
                              u.suspended ? "suspended" : "active",
                            )}
                          >
                            {u.suspended ? "Suspended" : "Active"}
                          </span>
                        </td>
                        {isAdmin && (
                          <td>
                            {u.id === data.currentUser.id ? (
                              <span className="adminSubCell">Current user</span>
                            ) : (
                              <div className="adminInlineControls">
                                <QuickEdit
                                  label="Edit"
                                  fields={[
                                    ["display_name", "Name", u.display_name],
                                    ["phone", "Phone", u.phone],
                                    ["city", "City", u.city],
                                  ]}
                                  send={(v) =>
                                    action(
                                      { action: "userEdit", id: u.id, ...v },
                                      "Account updated.",
                                    )
                                  }
                                />
                                <select
                                  aria-label={`Role for ${u.email}`}
                                  value={u.role}
                                  onChange={(e) =>
                                    action(
                                      {
                                        action: "userRole",
                                        id: u.id,
                                        role: e.target.value,
                                      },
                                      `Role updated for ${u.email}.`,
                                    )
                                  }
                                >
                                  <option value="user">user</option>
                                  <option value="moderator">moderator</option>
                                  <option value="admin">admin</option>
                                </select>
                                {u.suspended ? (
                                  <button
                                    type="button"
                                    className="adminBtn"
                                    onClick={() =>
                                      action(
                                        {
                                          action: "userSuspend",
                                          id: u.id,
                                          suspended: false,
                                        },
                                        `${u.email} restored.`,
                                      )
                                    }
                                  >
                                    Restore
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    className="adminBtn danger"
                                    onClick={() =>
                                      setPendingAction({
                                        title: `Suspend ${u.email}`,
                                        subtitle:
                                          "Suspending prevents sign-in mutations across the platform.",
                                        payload: {
                                          action: "userSuspend",
                                          id: u.id,
                                          suspended: true,
                                        },
                                        success: `${u.email} suspended.`,
                                        requireReason: true,
                                      })
                                    }
                                  >
                                    Suspend
                                  </button>
                                )}
                              </div>
                            )}
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {mod === "Applications & adoptions" && (
          <div className="adminSectionStack">
            <div className="adminToolbar">
              <div className="adminSearchBox">
                <Search size={16} />
                <input
                  aria-label="Search applications"
                  placeholder="Search pet, applicant, caregiver…"
                  value={appQuery}
                  onChange={(e) => setAppQuery(e.target.value)}
                />
              </div>
              <div className="adminSegTabs">
                {[
                  ["", `All (${data.applications.length})`],
                  ["submitted", `Submitted (${data.appCounts?.submitted ?? 0})`],
                  ["reviewing", `In Review (${data.appCounts?.reviewing ?? 0})`],
                  ["meeting", `Meeting (${data.appCounts?.meeting ?? 0})`],
                  ["accepted", `Accepted (${data.appCounts?.accepted ?? 0})`],
                  ["completed", `Completed (${data.appCounts?.completed ?? 0})`],
                  ["closed", `Closed (${data.appCounts?.closed ?? 0})`],
                ].map(([val, label]) => (
                  <button
                    key={label}
                    type="button"
                    className={
                      "adminSegBtn " + (appStage === val ? "active" : "")
                    }
                    onClick={() => setAppStage(val)}
                  >
                    {label}
                  </button>
                ))}
              </div>
              {isAdmin && (
                <button
                  type="button"
                  className="adminBtn primary"
                  onClick={() => go("applications", "new")}
                >
                  <Plus size={15} /> Add Application
                </button>
              )}
            </div>

            <section className="adminCard adminTableWrap">
              <div className="adminCardHead">
                <h2>Completed adoptions ({data.adoptions.length})</h2>
                <small>Verified handover records synced with adopted pets</small>
              </div>
              {data.adoptions.length === 0 ? (
                <p className="adminEmpty">
                  No completed adoptions recorded yet.
                </p>
              ) : (
                <table className="adminTable">
                  <thead>
                    <tr>
                      <th>Pet</th>
                      <th>Adopter</th>
                      <th>Caregiver</th>
                      <th>Completed</th>
                      <th>Agreement</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.adoptions.map((ar: any) => (
                      <tr key={ar.id}>
                        <td>
                          <strong>{ar.pet_name}</strong>
                        </td>
                        <td>{ar.adopter_email || ar.adopter}</td>
                        <td>{ar.caregiver_email || ar.caregiver}</td>
                        <td>{new Date(ar.completed_at).toLocaleString()}</td>
                        <td>
                          {ar.agreement ? (
                            <button
                              type="button"
                              className="adminBtn"
                              onClick={() =>
                                download(ar.agreement).catch((e) =>
                                  message(e.message),
                                )
                              }
                            >
                              <FileText size={14} /> Download
                            </button>
                          ) : (
                            "—"
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </section>

            <section className="adminCard adminTableWrap">
              <div className="adminCardHead">
                <h2>
                  Donation pledges ({(data.donations || []).length} ·{" "}
                  {money(c.donationTotalCents || 0)})
                </h2>
                <small>Recorded rescue support pledges</small>
              </div>
              {!(data.donations || []).length ? (
                <p className="adminEmpty">No donation pledges recorded yet.</p>
              ) : (
                <table className="adminTable">
                  <thead>
                    <tr>
                      <th>Amount</th>
                      <th>Pet / Rescue</th>
                      <th>Donor</th>
                      <th>Status</th>
                      <th>Date</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(data.donations || []).map((d: any) => (
                      <tr key={d.id}>
                        <td>
                          <strong>
                            {money(Number(d.amount_cents || 0))}
                          </strong>
                        </td>
                        <td>
                          {d.pet_name || "General"}
                          {d.org_name ? ` · ${d.org_name}` : ""}
                        </td>
                        <td>{d.donor_email || "Guest"}</td>
                        <td>
                          <span className={badgeTone(d.status)}>
                            {d.status}
                          </span>
                        </td>
                        <td>{new Date(d.created).toLocaleString()}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </section>

            <section className="adminCard">
              <div className="adminCardHead">
                <h2>
                  Application pipeline ({filteredApps.length} of{" "}
                  {data.applications.length})
                </h2>
                <small>Live pet-status sync, screening details &amp; timeline</small>
              </div>
              {filteredApps.length === 0 ? (
                <p className="adminEmpty">
                  No applications match this filter.
                </p>
              ) : (
                <div className="adminRecordList">
                  {filteredApps.map((a: any) => {
                    const history = data.events.filter(
                      (e: any) => e.application === a.id,
                    );
                    const info = a.applicant_details || {};
                    return (
                      <article className="adminSubCard" key={a.id}>
                        <div className="adminRowHeader">
                          <h3>{a.pet_name}</h3>
                          <span className={badgeTone(a.status)}>
                            App: {a.status}
                          </span>
                          <span className={badgeTone(a.pet_status)}>
                            Pet: {a.pet_status}
                          </span>
                          {info.intent && (
                            <span className="adminBadge neutral">
                              {info.intent}
                            </span>
                          )}
                        </div>
                        <p className="adminMetaLine">
                          Applicant:{" "}
                          <strong>
                            {info.full_name
                              ? `${info.full_name} (${a.applicant_email || a.person})`
                              : a.applicant_email || a.person}
                          </strong>{" "}
                          · Caregiver: {a.caregiver_email || "—"}
                        </p>
                        {(info.phone ||
                          info.housing ||
                          info.own_or_rent ||
                          info.other_pets) && (
                          <div className="adminNoteBox">
                            <strong>Screening details:</strong>{" "}
                            {[
                              info.phone,
                              info.housing,
                              info.own_or_rent,
                              info.other_pets
                                ? `Other pets/home: ${info.other_pets}`
                                : "",
                            ]
                              .filter(Boolean)
                              .join(" · ")}
                          </div>
                        )}
                        <p className="adminExcerpt">{a.message}</p>
                        {a.meeting && (
                          <div className="adminNoteBox">
                            <strong>Meeting:</strong>{" "}
                            {new Date(a.meeting).toLocaleString()} · {a.details}
                          </div>
                        )}
                        {isAdmin && (
                          <button
                            type="button"
                            className="adminBtn"
                            aria-expanded={manage === a.id}
                            onClick={() => setManage(manage === a.id ? "" : a.id)}
                          >
                            {manage === a.id ? "Hide steps" : "Manage application"}
                          </button>
                        )}
                        {manage === a.id && (
                          <Workflow
                            key={a.id + a.status}
                            a={{ ...a, name: a.pet_name, caregiver: true, adminView: true }}
                            d={data}
                            events={[]}
                            action={action}
                            message={message}
                          />
                        )}
                        {a.status !== "completed" && (
                          <div className="adminActionBar">
                            {["meeting proposed", "meeting confirmed"].includes(
                              a.status,
                            ) && (
                              <button
                                type="button"
                                className="adminBtn"
                                onClick={() =>
                                  setPendingAction({
                                    title: `Cancel meeting for ${a.pet_name}`,
                                    subtitle:
                                      "Reverts application to reviewing and notifies both parties.",
                                    payload: {
                                      action: "adminAppAction",
                                      id: a.id,
                                      op: "cancel_meeting",
                                    },
                                    success: "Meeting cancelled.",
                                    requireReason: true,
                                  })
                                }
                              >
                                Cancel meeting
                              </button>
                            )}
                            {a.status === "accepted" &&
                              a.pet_status === "hold" && (
                                <button
                                  type="button"
                                  className="adminBtn"
                                  onClick={() =>
                                    setPendingAction({
                                      title: `Release hold on ${a.pet_name}`,
                                      subtitle:
                                        "Reopens the pet to available and moves the application back to reviewing.",
                                      payload: {
                                        action: "adminAppAction",
                                        id: a.id,
                                        op: "reopen_hold",
                                      },
                                      success: "Pet hold released.",
                                      requireReason: true,
                                    })
                                  }
                                >
                                  Release hold &amp; reopen pet
                                </button>
                              )}
                            {!["closed", "withdrawn", "declined"].includes(
                              a.status,
                            ) && (
                              <button
                                type="button"
                                className="adminBtn danger"
                                onClick={() =>
                                  setPendingAction({
                                    title: `Close application for ${a.pet_name}`,
                                    subtitle:
                                      "Closes this application (and releases pet hold if accepted) with an audit entry.",
                                    payload: {
                                      action: "adminAppAction",
                                      id: a.id,
                                      op: "close_application",
                                    },
                                    success: "Application closed.",
                                    requireReason: true,
                                  })
                                }
                              >
                                Close application
                              </button>
                            )}
                          </div>
                        )}
                        {history.length > 0 && (
                          <ul className="adminTimeline compact">
                            {history.map((ev: any) => (
                              <li key={ev.id}>
                                <span className="adminTimelineDot" />
                                <div>
                                  <div className="adminTimelineHead">
                                    <strong>{ev.event}</strong>
                                    <time>
                                      {new Date(ev.created).toLocaleString()}
                                    </time>
                                  </div>
                                  <p>
                                    {ev.actor_email || ev.actor_id}
                                    {ev.note ? ` — ${ev.note}` : ""}
                                  </p>
                                </div>
                              </li>
                            ))}
                          </ul>
                        )}
                      </article>
                    );
                  })}
                </div>
              )}
            </section>
          </div>
        )}

        {mod === "Reports" && (
          <div className="adminSectionStack">
            <div className="adminToolbar">
              <div className="adminSegTabs">
                {[
                  ["open", "Open"],
                  ["resolved", "Resolved"],
                  ["dismissed", "Dismissed"],
                  ["", "All"],
                ].map(([val, label]) => (
                  <button
                    key={label}
                    type="button"
                    className={
                      "adminSegBtn " + (reportFilter === val ? "active" : "")
                    }
                    onClick={() => setReportFilter(val)}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <span className="adminCountPill">
                {filteredReports.length} report(s)
              </span>
            </div>

            {filteredReports.length === 0 ? (
              <div className="adminCard">
                <p className="adminEmpty">No reports in this queue.</p>
              </div>
            ) : (
              <div className="adminRecordList">
                {filteredReports.map((r: any) => (
                  <article className="adminCard" key={r.id}>
                    <div className="adminRowHeader">
                      <h3>
                        <Link href={`/pets/${r.pet}`}>
                          {r.pet_name || "Reported listing"}
                        </Link>
                      </h3>
                      <span className={badgeTone(r.status)}>{r.status}</span>
                    </div>
                    <p className="adminMetaLine">
                      Reporter: <strong>{r.reporter_email || r.person}</strong> ·{" "}
                      {new Date(r.created).toLocaleString()}
                    </p>
                    <p className="adminExcerpt">{r.reason}</p>
                    {r.notes && (
                      <div className="adminNoteBox">
                        <strong>Private moderator notes:</strong> {r.notes}
                      </div>
                    )}
                    {r.decision_reason && (
                      <div className="adminNoteBox">
                        <strong>Decision reason:</strong> {r.decision_reason}
                      </div>
                    )}
                    {r.status === "open" && (
                      <div className="adminActionBar">
                        <button
                          type="button"
                          className="adminBtn primary"
                          onClick={() =>
                            setPendingAction({
                              title: "Resolve report",
                              subtitle:
                                "Document the resolution reason and optional private notes.",
                              payload: {
                                action: "reportDecision",
                                id: r.id,
                                status: "resolved",
                              },
                              success: "Report resolved.",
                              requireReason: true,
                            })
                          }
                        >
                          Resolve
                        </button>
                        <button
                          type="button"
                          className="adminBtn"
                          onClick={() =>
                            setPendingAction({
                              title: "Dismiss report",
                              payload: {
                                action: "reportDecision",
                                id: r.id,
                                status: "dismissed",
                              },
                              success: "Report dismissed.",
                              requireReason: true,
                            })
                          }
                        >
                          Dismiss
                        </button>
                      </div>
                    )}
                  </article>
                ))}
              </div>
            )}
          </div>
        )}

        {mod === "Contact inbox" && (
          <ContactInbox contacts={data.contacts} action={action} />
        )}
        {mod === "Articles" && (
          <ArticlesAdmin
            key={edit}
            open={edit}
            articles={data.articles}
            action={action}
            message={message}
          />
        )}
        {mod === "Homepage & content" && (
          <div className="adminSectionStack">
            <section className="adminCard adminTableWrap">
              <div className="adminCardHead">
                <h2>Featured &amp; urgent placements</h2>
                <small>Only verified future deadlines display countdowns</small>
              </div>
              <table className="adminTable">
                <thead>
                  <tr>
                    <th>Pet</th>
                    <th>Featured</th>
                    <th>Urgent deadline</th>
                  </tr>
                </thead>
                <tbody>
                  {data.pets
                    .filter((p: any) => p.status === "available")
                    .map((p: any) => (
                      <tr key={p.id}>
                        <td>
                          <strong>{p.name}</strong>
                          <div className="adminSubCell">
                            {p.species} · {p.city}
                          </div>
                        </td>
                        <td>
                          <button
                            type="button"
                            className={
                              "adminBtn " + (p.featured ? "primary" : "")
                            }
                            onClick={() =>
                              action(
                                {
                                  action: "listingDecision",
                                  id: p.id,
                                  decision: p.featured
                                    ? "unfeature"
                                    : "feature",
                                },
                                p.featured
                                  ? "Unfeatured."
                                  : "Featured on homepage.",
                              )
                            }
                          >
                            <Star size={14} />
                            {p.featured ? "Featured" : "Feature"}
                          </button>
                        </td>
                        <td>
                          <form
                            className="adminInlineControls"
                            onSubmit={(e) => {
                              e.preventDefault();
                              const vals = formData(e.currentTarget);
                              action(
                                {
                                  action: "listingDecision",
                                  id: p.id,
                                  decision: "deadline",
                                  deadline: vals.deadline
                                    ? new Date(vals.deadline).toISOString()
                                    : null,
                                },
                                "Urgent deadline updated.",
                              );
                            }}
                          >
                            <input
                              aria-label={`Urgent deadline for ${p.name}`}
                              type="datetime-local"
                              name="deadline"
                              defaultValue={localInput(p.deadline)}
                            />
                            <button className="adminBtn">Save</button>
                          </form>
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </section>

            <div className="adminTwoCol">
              <section className="adminCard">
                <div className="adminCardHead">
                  <h2>Happy Tails stories ({data.stories.length})</h2>
                  <small>Community submissions</small>
                </div>
                <div className="adminRecordList">
                  {data.stories.map((s: any) => (
                    <article className="adminSubCard" key={s.id}>
                      <div className="adminRowHeader">
                        <h3>{s.names}</h3>
                        <span className={badgeTone(s.status)}>{s.status}</span>
                      </div>
                      <p className="adminExcerpt">{s.quote}</p>
                      <div className="adminActionBar">
                        {isAdmin && (
                          <QuickEdit
                            label="Edit"
                            fields={[
                              ["names", "Names", s.names],
                              ["quote", "Story", s.quote, true],
                            ]}
                            send={(v) =>
                              action(
                                { action: "storyEdit", id: s.id, ...v },
                                "Story updated.",
                              )
                            }
                          />
                        )}
                        {s.status !== "published" && (
                          <button
                            type="button"
                            className="adminBtn primary"
                            onClick={() =>
                              action(
                                {
                                  action: "storyDecision",
                                  id: s.id,
                                  decision: "publish",
                                },
                                "Story published.",
                              )
                            }
                          >
                            Publish
                          </button>
                        )}
                        {s.status !== "rejected" && (
                          <button
                            type="button"
                            className="adminBtn"
                            onClick={() =>
                              action(
                                {
                                  action: "storyDecision",
                                  id: s.id,
                                  decision: "reject",
                                },
                                "Story rejected.",
                              )
                            }
                          >
                            Reject
                          </button>
                        )}
                        {isAdmin && (
                          <button
                            type="button"
                            className="adminBtn danger"
                            onClick={() =>
                              action(
                                {
                                  action: "storyDecision",
                                  id: s.id,
                                  decision: "delete",
                                },
                                "Story deleted.",
                              )
                            }
                          >
                            Delete
                          </button>
                        )}
                      </div>
                    </article>
                  ))}
                </div>
              </section>

              <section className="adminCard adminTableWrap">
                <div className="adminCardHead">
                  <h2>Newsletter subscribers ({data.subscribers.length})</h2>
                  <small>Independent of search alerts</small>
                </div>
                {data.subscribers.length === 0 ? (
                  <p className="adminEmpty">No newsletter subscribers yet.</p>
                ) : (
                  <table className="adminTable">
                    <thead>
                      <tr>
                        <th>Email</th>
                        <th>Status</th>
                        <th>Subscribed</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.subscribers.map((sub: any) => (
                        <tr key={sub.email}>
                          <td>{sub.email}</td>
                          <td>
                            <span
                              className={badgeTone(
                                sub.unsubscribed_at ? "archived" : "active",
                              )}
                            >
                              {sub.unsubscribed_at ? "Unsubscribed" : "Active"}
                            </span>
                          </td>
                          <td>
                            {new Date(sub.created).toLocaleDateString()}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </section>
            </div>
          </div>
        )}

        {mod === "Notification delivery" && (
          <div className="adminSectionStack">
            <div className="adminToolbar">
              <div className="adminQueueMetrics">
                <span className="adminBadge warn">
                  Queued: {c.queuedEmails}
                </span>
                <span className="adminBadge danger">
                  Failed: {c.failedEmails}
                </span>
              </div>
              {isAdmin && (
                <button
                  type="button"
                  className="adminBtn primary"
                  disabled={delivering}
                  onClick={runDeliveryQueue}
                >
                  <Send size={14} />
                  {delivering ? "Processing…" : "Run delivery queue now"}
                </button>
              )}
            </div>

            <div className="adminCard adminTableWrap">
              {data.outbox.length === 0 ? (
                <p className="adminEmpty">No email jobs queued yet.</p>
              ) : (
                <table className="adminTable">
                  <thead>
                    <tr>
                      <th>Event</th>
                      <th>Recipient</th>
                      <th>Status</th>
                      <th>Attempts</th>
                      <th>Details</th>
                      {isAdmin && <th>Action</th>}
                    </tr>
                  </thead>
                  <tbody>
                    {data.outbox.map((job: any) => (
                      <tr key={job.id}>
                        <td>
                          <strong>{job.event}</strong>
                        </td>
                        <td>{job.recipient}</td>
                        <td>
                          <span className={badgeTone(job.status)}>
                            {job.status}
                          </span>
                        </td>
                        <td>{job.attempts}</td>
                        <td>
                          <div className="adminSubCell">
                            {job.sent
                              ? `Sent ${new Date(job.sent).toLocaleString()}`
                              : `Queued ${new Date(job.created).toLocaleString()}`}
                          </div>
                          {job.last_error && (
                            <div className="adminErrorText">
                              {job.last_error}
                            </div>
                          )}
                        </td>
                        {isAdmin && (
                          <td>
                            {job.status === "failed" ? (
                              <button
                                type="button"
                                className="adminBtn"
                                onClick={() =>
                                  action(
                                    { action: "retryEmail", id: job.id },
                                    "Email job re-queued for retry.",
                                  )
                                }
                              >
                                <RotateCcw size={13} /> Retry
                              </button>
                            ) : (
                              "—"
                            )}
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        )}

        {mod === "Settings & audit logs" && (
          <div className="adminSectionStack">
            {isAdmin && (
              <form
                className="adminCard formGrid two"
                onSubmit={(e) => {
                  e.preventDefault();
                  const vals = formData(e.currentTarget);
                  action(
                    { action: "siteSettings", ...vals },
                    "Site settings saved.",
                  );
                }}
              >
                <div className="adminCardHead full">
                  <h2>Public site settings</h2>
                  <small>Changes are recorded in the audit log</small>
                </div>
                <label>
                  Site name
                  <input
                    name="site_name"
                    defaultValue={data.settings.site_name || "Adopt Don’t Shop"}
                  />
                </label>
                <label>
                  Shop to Support URL (optional)
                  <input
                    name="shop_url"
                    type="url"
                    placeholder="https://…"
                    defaultValue={data.settings.shop_url || ""}
                  />
                </label>
                <label>
                  Support email
                  <input
                    name="support_email"
                    type="email"
                    defaultValue={data.settings.support_email || ""}
                  />
                </label>
                <label>
                  Show urgent banner
                  <select
                    name="urgent_banner_enabled"
                    defaultValue={
                      data.settings.urgent_banner_enabled || "true"
                    }
                  >
                    <option value="true">Enabled</option>
                    <option value="false">Hidden</option>
                  </select>
                </label>
                <div className="full">
                  <button className="adminBtn primary">Save settings</button>
                </div>
              </form>
            )}

            <section className="adminCard adminTableWrap">
              <div className="adminCardHead">
                <h2>Audit log ({filteredAudit.length})</h2>
                <div className="adminSearchBox compact">
                  <Search size={15} />
                  <input
                    aria-label="Filter audit logs"
                    placeholder="Filter actor, action, target, details…"
                    value={auditQuery}
                    onChange={(e) => setAuditQuery(e.target.value)}
                  />
                </div>
              </div>
              {filteredAudit.length === 0 ? (
                <p className="adminEmpty">
                  No audit records match this filter.
                </p>
              ) : (
                <table className="adminTable">
                  <thead>
                    <tr>
                      <th>Time</th>
                      <th>Actor</th>
                      <th>Action</th>
                      <th>Target</th>
                      <th>Details</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredAudit.map((a: any) => (
                      <tr key={a.id}>
                        <td className="adminNoWrap">
                          {new Date(a.created).toLocaleString()}
                        </td>
                        <td>{a.actor_email || a.actor_id || "system"}</td>
                        <td>
                          <strong>{a.action}</strong>
                        </td>
                        <td>
                          {a.target_type && (
                            <span className="adminBadge neutral">
                              {a.target_type}
                            </span>
                          )}{" "}
                          <code className="adminMono">
                            {String(a.record || "").slice(0, 8)}
                          </code>
                        </td>
                        <td>{a.details || "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </section>
          </div>
        )}
      </main>
      </div>

      {pendingAction && (
        <div
          className="adminModalBackdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="admin-modal-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setPendingAction(null);
              setReason("");
              setNotes("");
            }
          }}
        >
          <form className="adminModal formGrid" onSubmit={confirmAndRun}>
            <div className="adminModalHead">
              <div>
                <h2 id="admin-modal-title">{pendingAction.title}</h2>
                {pendingAction.subtitle && <p>{pendingAction.subtitle}</p>}
              </div>
              <button
                type="button"
                className="adminIconBtn"
                aria-label="Close modal"
                onClick={() => {
                  setPendingAction(null);
                  setReason("");
                  setNotes("");
                }}
              >
                <X size={18} />
              </button>
            </div>
            <label>
              Moderation reason{" "}
              {pendingAction.requireReason ? "(required)" : "(optional)"}
              <textarea
                required={pendingAction.requireReason}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Explain why this action is being taken…"
              />
            </label>
            {pendingAction.payload.action === "reportDecision" && (
              <label>
                Private moderator notes (optional)
                <textarea
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Internal notes visible only to moderators…"
                />
              </label>
            )}
            <div className="adminModalFoot">
              <button
                type="button"
                className="adminBtn"
                onClick={() => {
                  setPendingAction(null);
                  setReason("");
                  setNotes("");
                }}
              >
                Cancel
              </button>
              <button className="adminBtn primary">Confirm action</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
