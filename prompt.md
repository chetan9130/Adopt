Build a standalone pet adoption and rehoming website with the working brand name “Adopt Don’t Shop.” Use the attached screenshot as the visual reference for the homepage and carry its design language into the rest of the site. Build a responsive full-stack website using Next.js App Router, TypeScript, Tailwind CSS, Supabase Auth, PostgreSQL, Supabase Storage, and Resend for email.

DESIGN DIRECTION

Create a warm, approachable site with realistic pet photography, bold black headings, red primary buttons, orange shelter actions, warm cream and blush panels, and a charcoal footer. Use a clean sans-serif font, rounded cards, subtle shadows, and small heart and paw accents. Use original or appropriately licensed images and an original paw-heart brand mark. Build the layout with HTML and CSS so text, controls, and links are accessible and interactive.

Use this homepage section order:

1. Header — Brand mark and name on the left. Navigation for Dogs, Cats, Other Pets, Shelters & Rescues, Happy Tails, and Shop to Support. Put Sign In on the right. For signed-in users, show the notification bell and account menu. Create a compact mobile menu.

2. Hero — Place “Every Pet Deserves a Home” on the left, with “Home” highlighted in red. Use a warm photograph of a dog and a cat together on the right. Add a white search panel with Pet Type, Breed, Location, and a red “Find a Pet” button. Add a secondary “List a Pet” action for shelters and private owners. Make country and postal terminology configurable so the site can use ZIP code or PIN code for the launch region.

3. Benefits strip — Use four compact icon blocks based on the reference. Show accurate copy about approved shelters, adoptable pets, listing fees, and location search. Read numeric claims from real data or use neutral copy during development.

4. Featured Adoptable Pets — Show five photo-led cards across on desktop where space allows, then adapt the grid for tablet and mobile. Each card shows a favorite button, availability, pet name, city, breed, and age. Link the card to its profile. Add a “View All Adoptable Pets” link.

5. Urgent Adoptions — Use a soft peach banner with a pet photo, short supporting copy, and a “View Urgent Pets” button. Show a countdown only when a reviewed listing has a real deadline. Hide the countdown after expiry and hide the section when there are no active urgent listings.

6. How It Works — Use the reference’s three-step layout with icons: Search → Connect → Adopt. Stack the steps vertically on mobile.

7. For Shelters & Rescues — Use a split layout with a preview of the actual shelter dashboard on one side and benefits plus a “List a Pet” CTA on the other. Route the CTA to organization onboarding.

8. Shop to Support — Build the merchandise banner from the reference as an optional section. Render it when shop products or an external shop URL are configured. Display donation percentages only when real program details are provided.

9. Happy Tails — Show adoption stories as photo-and-quote cards with a “Read More” link. Publish real stories with consent. Label any seeded stories as demo content.

10. Footer — Use a charcoal background with brand information, adoption links, shelter resources, legal links, social links, and a working “Stay in the Loop” email signup. Keep newsletter signup separate from saved-search alerts.

CORE FEATURES

- Pet search with city or postal code, distance, species, breed, age, sex, size, compatibility, special needs, and listing source filters. Include loading, empty, and error states. Keep selected filters in the URL.
- Pet profiles with photo gallery, pet story, health and compatibility information, approximate location, caregiver information, availability, and Apply, Favorite, Share, and Report actions.
- Adopter dashboard with favorites, saved searches, application history, meeting details, adoption records, and a notification inbox.
- Private-owner rehoming dashboard with listing drafts, image uploads, moderation status, applicant review, meeting scheduling, and handover recording.
- Shelter dashboard with organization onboarding, organization profile, staff roles, multiple listings, application queue, and adoption history.
- Admin dashboard with organization approvals, listing moderation, report handling, and audit history.

ADOPTION WORKFLOW

Support the complete flow: publish a reviewed listing → submit an application → review or request more information → propose and confirm a meeting → accept an applicant → complete the handover.

When a caregiver accepts an applicant, place the pet on hold and pause new applications. When they confirm the handover, mark the pet adopted, complete the selected application, and close the remaining applications. Support withdrawal before handover and let the caregiver reopen the listing. Use database transactions to prevent duplicate acceptances or completed adoptions.

ALERTS

- Add in-app notifications and Resend emails for application updates, listing decisions, meeting changes, and completed adoptions.
- Add New Pet Alerts. Users can save search filters and opt into email when a newly published, available pet matches. Let users edit, pause, resume, or unsubscribe from each alert.
- Store notifications with recipient, event type, destination link, read status, and timestamp. Deduplicate deliveries when several saved searches match the same pet or a background job retries.
- Keep private application details, home addresses, and documents inside authenticated pages. Emails should link users to the relevant record.

DATA, ACCESS, AND TESTING

Create Supabase migrations, row-level security policies, and clearly labeled demo data. Scope shelter staff to their own organization, owners to their own listings, and adopters to their own applications. Use private storage for verification files and adoption agreements. Include setup instructions and an environment variable example file.

Test the homepage at mobile, tablet, and desktop widths. Verify search and filters, favorites, role permissions, listing review, application submission, meeting scheduling, adoption completion, and saved-search alerts. Ensure visible buttons lead to working actions or routes.

Build the homepage and pet search first to establish the design, then implement the dashboards and end-to-end adoption workflow. Deliver the working code, database setup, demo data, and a short summary of what was tested. use the pasted image for reference also generate the images and logos as need