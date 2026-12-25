# Implementation progress

Status against the platform specification, as of 25 December 2026.

## Working

| Area | What exists |
| --- | --- |
| Discovery | URL-backed filters, keyword, radius, sorting, saved searches, alerts, similar pets, rule-based companion matching (`/match`) |
| Accounts | Email sign-up and sign-in, password reset, optional Google sign-in, optional email verification, data download, account deletion |
| Adoption | Application, information requests, shortlist, meeting, home check, acceptance, two-party agreement, handover, follow-ups at 7, 30 and 90 days |
| Fostering | Separate foster agreement and placement. The pet stays on hold and returns to available when the placement ends |
| Rehoming | Draft, review, changes requested, publish, archive, relist, applicant comparison |
| Organizations | Review, public profile, staff roles and permissions, invitations, volunteer opportunities |
| Communication | Private messages with unread counts, block and report; in-app and email notifications; meeting and follow-up reminders |
| Admin | Listings, organizations, users, reports, possible duplicates, stories, articles with scheduling, contact inbox, email queue, settings, audit log |
| Admin control of the site | Administrators can edit any listing, shelter profile, story, account profile, article, information page and homepage wording, and act for a caregiver in an application. They cannot accept an agreement, act for an applicant or read private messages |
| Reporting | `/admin/analytics`: figures by period, trends, items needing attention, printing and CSV export |
| Site | Page metadata, Open Graph, sitemap, robots, 404 status, help and policy pages |

## Needs configuration

| Feature | Requirement |
| --- | --- |
| Email delivery | `RESEND_API_KEY`, `EMAIL_FROM`, `CRON_SECRET`, and `EMAIL_TEST_MODE=false`. Until then a live site keeps messages queued. `EMAIL_TEST_MODE=true` marks them sent without delivering them |
| Password reset | Allow `<site>/reset-password` as a redirect URL in Supabase Auth |
| Email verification | An SMTP sender in Supabase Auth, `<site>/signin` as a redirect URL, then `REQUIRE_EMAIL_VERIFICATION=true` |
| Google sign-in | The Google provider in Supabase Auth, then `NEXT_PUBLIC_GOOGLE_AUTH=true` |
| India launch | `NEXT_PUBLIC_COUNTRY=India` and `NEXT_PUBLIC_POSTAL_LABEL=PIN code` switch to rupees, kilometres and six-digit PIN codes. Add Indian cities to `adoption.places` |

## Not built

- Online payments, receipts and refunds (Razorpay). Donations are recorded as pledges only
- Phone OTP
- AI-provider matching. Matching uses fixed rules
- Hindi and Marathi translations
- Map view, pet video, image cropping and structured medical records
- Bulk pet upload, organization announcements and per-shelter analytics for shelter staff
- Message attachments and push-based realtime. Open conversations refresh every 8 seconds
- Server-side search and pagination. The browser currently receives the full public catalog, which suits hundreds of pets rather than many thousands
- Strict TypeScript mode

## Needs professional review

Privacy policy, terms of use and the agreement template.

## Admin access and sign-in (25 December 2026)

- Members sign in at `/signin`. Administrators and moderators sign in at `/admin/login`. Each page refuses the other kind of account, and a browser holds one identity at a time.
- Administrators can add approved shelters, change owners, run teams, invitations and volunteering, add and publish pets, start applications, and record every adoption step.
- Administrators cannot accept the online agreement in someone's name. A handover without both online acceptances needs the signed paper copy attached.
- Database queries for a page are sent together (`pipeline` in `lib/db.ts`). Use `privilegedQuery` for one query outside row-level security, and `elevate` only after an administrator check.
