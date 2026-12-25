// Static page copy. Each entry is [title, description, body]. Body uses the small markup in Prose.
export const pages: Record<string, [string, string, string]> = {
  "/about": [
    "About us",
    "Why Adopt Don’t Shop exists and how listings are reviewed.",
    "Adopt Don’t Shop connects people who want a pet with the shelters, rescues and owners who care for them.\n\n## What we do\n\n- Review every listing before it is published\n- Review each organization before it can publish listings\n- Give caregivers one place to manage applications, meetings, agreements and handovers\n\n## What we don’t do\n\nWe don’t sell animals, and we don’t allow commercial breeders or wildlife listings. Caregivers choose the adopter. An approved listing or organization is not a guarantee, so always meet the pet and ask questions first.",
  ],
  "/how-adoption-works": [
    "How adoption works",
    "The steps from finding a pet to bringing them home.",
    "## 1. Find a pet\n\nSearch by location, breed, age and compatibility, or describe your home and see [suggested matches](/match).\n\n## 2. Ask and apply\n\nSend the caregiver a question, then submit an application about your home and experience.\n\n## 3. Meet\n\nThe caregiver may ask for more information, shortlist you and propose a meeting. Some caregivers also arrange a home check.\n\n## 4. Accept the agreement\n\nWhen a caregiver accepts you, the pet goes on hold. You both read and accept an agreement.\n\n## 5. Bring them home\n\nThe caregiver records the handover. We invite you to share updates after one week, one month and three months.",
  ],
  "/how-rehoming-works": [
    "How rehoming works",
    "Find a new home for a pet you can no longer keep.",
    "## Before you list\n\nTalk to your vet or a local rescue. Training, short-term fostering or help with costs may let your pet stay with you.\n\n## Create a listing\n\n- Add clear, recent photos\n- Be honest about health and behaviour\n- Describe the home your pet needs\n\nA moderator reviews the listing before it is published. If something needs to change, you will see their notes in your dashboard.\n\n## Choose an adopter\n\nRead each application, ask questions and meet in person before you accept anyone. Accepting one applicant puts the pet on hold.\n\n## Hand over safely\n\nBoth of you accept the agreement. Then pass on medical records, food and familiar items, and record the handover.\n\n[List a pet](/list)",
  ],
  "/guidelines": [
    "Adoption guidelines",
    "Responsible adoption, safe meetings and what is not allowed.",
    "## Before you adopt\n\n- Make sure everyone at home agrees\n- Check your lease or building rules\n- Plan for food, vet care, training and time away\n\n## Meet safely\n\n- Meet at the shelter or in a public place first\n- Bring someone with you\n- Never send money to reserve a pet you have not met\n\n## Not allowed\n\n- Selling pets or breeding for sale\n- Wildlife or animals that are illegal to keep\n- False health, vaccination or ownership information\n- Harassment, or sharing someone’s private details\n\n## Fees\n\nAny adoption fee is shown on the pet’s profile. If someone asks for more, [report it](/report-abuse).",
  ],
  "/faq": [
    "Frequently asked questions",
    "Answers about applications, listings, privacy and fostering.",
    "## Does it cost anything to list a pet?\n\nNo. Listing is free.\n\n## Can I apply for more than one pet?\n\nYes. You can have one active application for each pet.\n\n## Who sees my application?\n\nYou, the pet’s caregiver and our moderators.\n\n## Is my exact address shown?\n\nNo. Profiles show a city, not a street address.\n\n## What if I change my mind?\n\nYou can withdraw an application at any time before the handover is recorded.\n\n## How is fostering different?\n\nFostering is temporary. The caregiver keeps ownership and the pet returns when the placement ends.\n\n## Do donations go through this site?\n\nNo. We record a pledge and take no payment. The organization arranges the donation with you.",
  ],
  "/foster": [
    "Foster a pet",
    "Give a pet a temporary home while they wait for adoption.",
    "Fostering gives a pet a calm place to stay and frees space for another rescue.\n\n## How it works\n\n- Open a pet’s profile and choose Foster Me\n- Tell the caregiver when you are available and for how long\n- Meet the pet and accept a foster agreement\n- The pet returns to the caregiver when the placement ends\n\nAsk the caregiver who pays for food and vet care before you agree.\n\n[Browse pets](/pets)",
  ],
  "/donate": [
    "Donate",
    "Pledge support to a pet’s rescue.",
    "Open a pet’s profile and choose Donate to My Rescue to record a pledge.\n\n## No payment is taken here\n\nA pledge tells the team you would like to help. Online payments are not switched on, so we never ask for card details. If someone asks you to pay through this site, [report it](/report-abuse).\n\n[Find a pet to support](/pets) or [see our shelters](/shelters)",
  ],
  "/privacy": [
    "Privacy",
    "What we store, who can see it and how to remove it.",
    "This summary describes how the site works. It needs review by a qualified professional before launch.\n\n## What is public\n\nPublished listings, including photos, story and city. Approved organizations and published stories are also public.\n\n## What is private\n\n- Your profile, applications and meeting details are visible to you, the caregivers you apply to and our moderators\n- Messages are visible to the people in the conversation\n- Verification files and signed documents are kept in private storage\n\n## Emails\n\nAdoption updates, new pet alerts and the newsletter are separate. Manage the first two in your dashboard.\n\n## Your choices\n\nDownload your data or delete your account under Profile in your [dashboard](/dashboard). Completed adoption records and accepted agreements are kept after deletion.",
  ],
  "/terms": [
    "Terms of use",
    "The rules for using this site.",
    "These terms are a starting point and need review by a qualified professional before launch.\n\n## Listings\n\nProvide accurate information about pets and your organization. Only upload photographs and documents you have permission to share. Do not list animals for sale.\n\n## Applications\n\nCaregivers review applications and arrange meetings directly with applicants. We do not own, inspect or guarantee any pet.\n\n## Agreements\n\nThe agreement on this site is a template. Its legal effect depends on where you live.\n\n## Moderation\n\nWe may decline, suspend or archive listings and accounts that break the [guidelines](/guidelines).",
  ],
  "/accessibility": [
    "Accessibility",
    "How we support keyboard and screen reader use.",
    "Search, listings and application forms support keyboard navigation. Animations are reduced when your device asks for less motion.\n\nIf something is hard to use, please [contact us](/contact).",
  ],
};
/** Pages with their own component. */
export const customPages: Record<string, [string, string]> = {
  "/pets": ["Find a pet", "Search adoptable dogs, cats and other pets by location, breed, age and compatibility."],
  "/match": ["Find my perfect companion", "Describe your home and see adoptable pets that may suit it."],
  "/shelters": ["Shelters & rescues", "Meet the approved shelters and rescues listing pets here."],
  "/stories": ["Happy Tails", "Stories from people who adopted, and a place to share yours."],
  "/resources": ["Pet care resources", "Guides to adopting, settling in and caring for a pet."],
  "/volunteer": ["Volunteer", "Open volunteer opportunities at approved shelters and rescues."],
  "/contact": ["Contact us", "Send our team a message."],
  "/report-abuse": ["Report abuse", "Tell us about animal abuse, a scam or a suspicious listing."],
  "/shop": ["Shop to Support", "Gifts for people who love pets."],
};
/** Admin sections by web address, for example /admin/listings. */
export const adminSections: Record<string, string> = {
  "": "Overview",
  analytics: "Analytics report",
  listings: "Pet listings",
  shelters: "Shelters & rescues",
  reports: "Reports",
  contact: "Contact inbox",
  applications: "Applications & adoptions",
  users: "Users",
  email: "Notification delivery",
  content: "Homepage & content",
  articles: "Articles",
  pages: "Website text",
  settings: "Settings & audit logs",
};
/** Reachable pages that search engines should skip. */
export const privatePages: Record<string, string> = {
  "/signin": "Sign in",
  "/signup": "Create account",
  "/reset-password": "Choose a new password",
  "/unsubscribe": "Unsubscribe",
  "/dashboard": "Dashboard",
  "/notifications": "Notifications",
  "/list": "List a pet",
  "/organizations/new": "Register your organization",
  "/admin": "Admin dashboard",
  "/admin/login": "Admin sign in",
};
