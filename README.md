# Adopt Don’t Shop

A responsive pet adoption and rehoming site built with Next.js App Router, TypeScript, Tailwind CSS and PostgreSQL. The local demo runs the application’s SQL schema, row-level security policies and transactional adoption workflow in PGlite. Hosted mode uses Supabase Auth, PostgreSQL and Storage, with Resend for email.

## Run the local demo

Use Node.js 22.17 or newer and npm.

```sh
npm ci
npm run dev
```

Open http://127.0.0.1:3000. Select **Sign in** and choose an adopter, private owner, shelter or administrator. Use **Account → Sign out** to switch roles. The six seeded pets, three stories and generated photographs are fictional. The demo database and uploads persist in `.adopt-demo/`. Set `DEMO_DIR` to a new directory to start a fresh demo. Run one server per demo directory.

The production build defaults to hosted mode. To preview that build locally in PowerShell:

```powershell
npm run build
$env:ALLOW_LOCAL_DEMO = 'true'
npx next start -H 127.0.0.1
```

Demo account selection is for loopback use on a trusted development machine. Keep this mode off on public deployments.

## Connect Supabase and Resend

1. Create a Supabase project. Run **all** migrations in order in its SQL editor as the database owner:
   - `supabase/migrations/001_platform.sql`
   - `supabase/migrations/002_storage.sql`
   - `supabase/migrations/003_catalog.sql`
   - `supabase/migrations/004_full_platform.sql`
   - `supabase/migrations/005_signoff_fixes.sql`
   - `supabase/migrations/006_review_fixes.sql`
   - `supabase/migrations/007_adoption_workflow_sync.sql`
   - `supabase/migrations/008_donations.sql`
   - `supabase/migrations/009_community.sql`

   The migrations create the private `adoption` schema, restricted `adoption_api` role, row-level security policies, storage buckets (`pet-photos` and `adoption-private`), moderation/audit tables, independent alert preferences, and email retry queue. Keep the `adoption` schema outside the exposed Data API schemas.
2. Copy `.env.example` to `.env.local`. Set the database connection string, Supabase URL, public anon key and server-only service-role key. Use the project’s session pooler connection (`*.pooler.supabase.com`). The direct `db.<ref>.supabase.co` host is IPv6-only, so it fails on many networks and on Vercel. Connections to Supabase use TLS. Set `DATABASE_CA_CERT` to also verify the server certificate. The database login needs permission to assume `adoption_api`. Use the same database owner that applied the migration. Keep the database and service-role credentials server-side.
3. Enable email/password authentication and configure the Site URL and confirmation redirects in Supabase Auth. Create a user and sign in once. To grant administrator access, run the following in the SQL editor with that user’s real UUID.

   ```sql
   update adoption.accounts set admin = true where id = 'YOUR-USER-UUID';
   ```

4. Configure a verified sender in Resend. Set `RESEND_API_KEY`, `EMAIL_FROM`, `SITE_URL` and a strong `CRON_SECRET` (and unset `EMAIL_TEST_MODE` or set it to `false`). Schedule an HTTPS `GET` or `POST` to `/api/deliver` with `Authorization: Bearer <CRON_SECRET>`. Note: the included `vercel.json` cron runs daily (`0 9 * * *`) to stay compatible with the Vercel Hobby plan; for timely delivery (e.g. every minute), use a Vercel Pro plan with `"* * * * *"` or an external scheduler calling `POST /api/deliver` with `Authorization: Bearer <CRON_SECRET>`. Each run processes up to 20 queued notifications. Delivery failures automatically retry with exponential backoff (`2^attempts` minutes) up to 5 attempts before moving to `failed`.
5. On Vercel production, set `DATABASE_URL` (Supabase session pooler), `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `ADMIN_EMAIL`, a strong `ADMIN_PASSWORD`, and a 32+ character `ADMIN_SESSION_SECRET`, and **delete** `ALLOW_LOCAL_DEMO`. In Supabase Auth, enable email/password sign-in and set the Site URL to your production URL.
6. For a disposable hosted development project, the optional `supabase/seed.sql` and `supabase/seed_content.sql` scripts add fictional content and fixture records. Those UUIDs are local demo identities. Real hosted users authenticate through Supabase and receive their own accounts.

## Content and behavior

- **Search** keeps filters in the URL. Radius search uses city or postal centroids in `adoption.places` and approximate coordinates supplied with listings. Populate the places table with licensed centroids for the launch country to cover places without listings. Distances are in miles.
- **Listing review** supports private owners, organization onboarding, private verification files, organization owners and staff. An organization needs approval before a reviewer can publish its listings.
- **Adoptions** move from application to information requests, meetings, acceptance and recorded handover. Acceptance places the listing on hold. A withdrawn accepted application allows the caregiver to reopen it. A completed handover closes competing applications. Mutations lock the pet row and use database transactions plus unique indexes.
- **New pet alerts** are opt-in per saved search. Duplicate matches create one notification per person and pet. In-app notifications and email link back to the site. Newsletter signup has its own subscriber table.
- **Stories** live in `adoption.stories`. To publish a real story, enter its names, quote and authorized photo URL, record `consent_at`, then set `published` to true. Demo stories carry their own label. Use trusted database administration for editorial changes.
- **Shop** appears when `NEXT_PUBLIC_SHOP_URL` is configured. Urgent listings appear until their reviewed deadline. The local demo identifies its simulated urgency and omits a live deadline countdown.
- **Assets** are stored in `public/media`. The original paw-heart mark renders as vector artwork. Fonts are bundled locally.

- **Agreements** are created when a caregiver accepts an applicant. Both parties accept before the handover can be recorded.
- **Fostering** ends with a placement, not an adoption. The pet stays on hold until the caregiver ends the placement.
- **Reminders** for meetings and follow-ups are queued each time `/api/deliver` runs.

See [IMPLEMENTATION_PROGRESS.md](IMPLEMENTATION_PROGRESS.md) for what is built, what needs configuration and what is missing.

## API Inventory

- `GET /api/platform` — Public catalog (pets, approved shelters, published Happy Tails stories, places, site settings, user favorites & unread count).
- `GET /api/platform?view=dashboard` — Authenticated user/owner/shelter dashboard (profile, listings, applications, events, meetings, adoption records, favorites, saved searches, notifications, organizations, staff & invites).
- `GET /api/platform?view=admin` — Moderator/Admin dashboard (real DB counters, all listings, organizations, staff, users, applications, events, adoption records, reports, stories, subscribers, email outbox, site settings, audit logs, moderation decisions).
- `GET /api/platform?view=export` — The signed-in person’s own data.
- `POST /api/platform` — Validated, RLS-enforced actions (`profile`, `favorite`, `saveSearch`, `editSearch`, `deleteSearch`, `read`, `readAll`, `newsletter`, `unsubscribeNewsletter`, `report`, `submitStory`, `organization`, `orgProfile`, `staff`, `inviteStaff`, `updateStaff`, `removeStaff`, `revokeInvite`, `listing`, `listingStatus`, `apply`, `requestInfo`, `respond`, `meeting`, `cancelMeeting`, `confirm`, `accept`, `withdraw`, `reopen`, `handover`, `listingDecision`, `orgDecision`, `reportDecision`, `resolve`, `storyDecision`, `userRole`, `userSuspend`, `userEdit`, `storyEdit`, `siteSettings`, `retryEmail`, `shortlist`, `homeCheck`, `signAgreement`, `endFoster`, `followup`, `message`, `readConversation`, `blockConversation`, `reportConversation`, `opportunity`, `volunteer`, `volunteerDecision`, `article`, `contact`, `handleContact`, `deleteAccount`). Rate-limited on `report`, `newsletter`, `apply`, and `submitStory`.
- `POST /api/upload` — Authenticated image/PDF upload (public pet photos vs private verification/agreement documents, 5 MB limit).
- `GET /api/document?key=...` — Authorized private document download.
- `GET /api/media/[key]` — Local demo media serving.
- `POST /api/deliver` — Persistent email outbox worker (`Authorization: Bearer <CRON_SECRET>` or local admin test mode). Rechecks pet availability & user `email_alerts` preference, tracks `attempts`/`status`/`last_error`, and supports local test mode (`EMAIL_TEST_MODE=true`).

## Verification

```sh
npm run build
npx playwright install chromium
npm test
```

Build with the hosted variables empty when you run the tests, because `NEXT_PUBLIC_` values are fixed at build time. Set `TEST_PORT` to run spec files side by side.

The Playwright suite launches a production server on loopback port 3207 and uses an isolated temporary database. It checks homepage rendering at desktop, tablet and phone widths, URL-backed search, profile navigation, permissions and the adoption workflow. Responsive screenshots are saved under `test-results/`. Hosted Auth confirmation, object storage and live email delivery require configured service credentials.

