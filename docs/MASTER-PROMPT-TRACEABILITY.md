> **Superseded:** the authoritative audit against the full 38-section master prompt is `docs/ACCEPTANCE-REPORT.md`. This 24-section register is kept for history.

# 24-section master-prompt traceability register

**Project:** MR FOP FASHIONS COMPANY NIGERIA LIMITED  
**Repository:** https://github.com/Scholar94/mrfob  
**Assessment date:** 16 November 2026  
**Purpose:** Track implementation honestly against every section of the supplied master prompt. A source-code implementation is not considered production-verified until its Firebase rules, external setup and real-user workflow have been tested.

## Status definitions

- **Implemented in source:** a usable code path exists, but may still need owner configuration or live verification.
- **Partial:** some requirements exist, while other named workflows or modules remain missing.
- **Placeholder / deferred:** explicitly not implemented; the application must not claim it is available.
- **Not verified:** source exists but end-to-end behaviour, deployment, permissions or external integration has not been tested with real accounts.

## Section-by-section assessment

| Section | Requirement area | Current status | Evidence / remaining work |
|---|---|---|---|
| 1 | Role and development objective | Partial | React/Vite application with public site, customer portal, staff workspace and Institute workspace. Still not a complete implementation of every requested business workflow. |
| 2 | Company information | Partial | Official company details are used in the site. Public company profile can be edited by Super Admin. Two supplied bank accounts (Loma Bank and FCMB) are prefilled in the Super Admin payment settings; customer display is withheld until the exact registered account names are entered and validated. |
| 3 | Brand identity and design | Partial | Wine/gold premium visual system and supplied approved logos are integrated. Homepage still uses some stock imagery where no approved company media has been supplied; replace those with approved company photographs when available. Official opening hours, mission, vision and business scope are prefilled in the editable profile. The public FAQ can now use manager-managed Firestore entries with a built-in fallback. Newsletter subscriptions require explicit consent, and subscriber records are private to Super Admin. |
| 4 | Homepage experience | Partial | Responsive one-page homepage, collections, services, Institute section, contact/location, public media, theme-music player, reviews and fabric gallery and a guided preference-based style recommendation tool exist. The style tool produces deterministic starting suggestions and WhatsApp consultation briefs; it is not AI and does not verify stock or pricing. Dedicated public route layouts now exist for the main company, collection, fabric, Institute, course, admissions, contact and FAQ pages. Unknown paths now render a branded 404 recovery view instead of silently falling back to the homepage; the Chromium smoke suite checks this behaviour. The institutional enquiry WhatsApp brief now uses actual line breaks for readability. The animated welcome experience now displays the full registered company name and the homepage-only overlay does not block account routes. The Enable Music control opens the Drive-hosted theme-song player; playback remains user-initiated and the player preference can be remembered. A consent-based newsletter sign-up and Super Admin subscriber export/preference controls are present; automated email delivery and self-service unsubscribe links remain incomplete. |
| 5 | Customer registration and dashboard | Partial | Firebase email/password authentication, customer profile, orders, measurements, appointments, payment history, refund requests, notifications, support, privacy requests, benefits and referrals are present in the account portal. Full dashboard metrics and all requested customer self-service routes are not separate pages. |
| 6 | Online clothing ordering | Partial | Customer order form, reference designs, favourites, quotation/payment workflow, order progress, production media and delivery/collection arrangements exist. Product records now support up to nine views, available colours, fabric options and customisation options; product cards allow image-view selection. A complete standalone product-detail and checkout experience remains incomplete. |
| 7 | Body measurement management | Partial | Garment-specific measurement profiles, units, manual entry, measurement guidance, customer records and designer verification are present. Full illustrated diagram coverage for every measurement and every specialized garment remains incomplete. |
| 8 | AI smart measurement | Implemented in source; live-device verification outstanding | The customer assistant now loads an on-device MediaPipe Pose Landmarker in the browser after explicit consent. A selected full-length photo is processed locally and is not uploaded or stored. It produces clearly labelled approximate shoulder-span, sleeve-path and hip-to-ankle estimates using entered height, and can copy them into the manual form as unverified drafts. Circumferences are not estimated; no image-based result is approved for production. Model/CDN availability, supported-device performance, privacy behaviour and end-to-end customer acceptance still require testing. |
| 9 | Appointment and delivery scheduling | Partial | Appointment requests, admin status updates, alternative proposals, customer acceptance, designer/order assignment and calendar component exist. Conflict-free scheduling across every designer and every appointment type requires live verification and further capacity logic. |
| 10 | Production and tracking | Partial | Production stages, progress updates, expected delivery dates, designer assignment, photos/videos and in-app notifications exist. Complete event audit, automated customer alerts for every transition and all fitting/alteration/delivery scenarios remain to be verified. |
| 11 | Pricing, invoices and payments | Partial | Itemized quotations, customer acceptance, configurable Loma Bank and FCMB transfer instructions with account-name validation, customer bank selection and one-tap account-number copying, manual bank-transfer declarations, private Drive evidence, Finance review, ledger and printable invoices/receipts exist. Customers can request refunds against verified payments and Finance can record review and completed transfer references. Finance now sees paid-refund totals and open refund exposure separately. The application does not move money or automatically net customer-order refunds into POS revenue; full reconciliation and statutory reporting remain incomplete. |
| 12 | Fashion Institute | Partial | Course/application/enrolment, training windows, lessons, Drive materials, attendance, assignments, objective assessments and instructor assignment/profile workflows exist. Institute Admin/Manager/Super Admin can withdraw an admitted paid learner in a Firestore transaction, release intake capacity and disable Firestore lesson, progress, attendance and completion/certificate eligibility. Direct Google Drive permission removal is attempted across published and unpublished lesson records and can be retried; inherited permissions or unreferenced Drive files may still require owner review. The Apps Script objective grader requires owner configuration and live verification. Full learning lifecycle and all requested reports/certificate controls need end-to-end testing. |
| 13 | Administrator dashboard | Partial | Role-aware portal includes Super Admin, Manager, Tailor, Finance, Institute and Instructor workflows. Customer, order, inventory, payment, expense, website media, company profile, reviews, benefits and support tools exist. Super Admin overview now includes customer growth over 30 days, completed/delivered orders, verified customer-order payments and outstanding quoted balances alongside operational counts. Full overview charts, complete student/admission/revenue KPIs and every role-specific dashboard summary remain incomplete. A Super Admin-only audit viewer and append-only records for selected privileged actions are now present, including payment, staff role, settings, appointment, order assignment/production, inventory, customer privacy, referral, fabric, FAQ, bulk order, loyalty, Institute admission/payment and Drive lesson permission actions, Institute enrolment withdrawal and atomic Institute intake-capacity reservation; coverage is not exhaustive. |
| 14 | Communication and notifications | Partial | Firestore in-app notifications, customer support, WhatsApp links and a consent-based newsletter subscriber register with Super Admin-only access/export exist. Newsletter emails, SMS and automated WhatsApp delivery are not enabled; no paid messaging provider is introduced. Notification coverage for every listed event needs testing. |
| 15 | Media and Google Drive | Partial | Direct Drive upload, shared-folder integration, media publishing, private customer/payment evidence and Institute lesson files are implemented in source. Super Admin can now save the OAuth Web Client ID and shared folder ID in a restricted Firestore settings record; optional GitHub Actions environment values override these runtime defaults. Staff Google authorization, OAuth origin, Apps Script and per-file permissions still require owner setup and real-account verification. Drive is not DRM. |
| 16 | Installable PWA | Partial | Manifest, service worker, offline fallback and app icons exist. Chromium CI now verifies the GitHub Pages manifest base path, service-worker registration and cached offline navigation. Native installability and device-level offline behaviour on Android/iOS/desktop still require owner acceptance. |
| 17 | Additional features | Partial | Fabric catalogue, interactive rule-based style recommender, manually administered loyalty/VIP benefits, referral workflow, bulk/corporate order enquiries, verified reviews, CSV/print reports, search and support are present to varying degrees. Automated purchase/referral points and broader personalised recommendations remain incomplete. |
| 18 | Database architecture | Partial | Firestore collections and security rules cover users, roles, orders, measurements, appointments, payments, Institute, reviews, benefits, referrals, fabrics, media and support. Not every proposed collection exists, and a focused Firestore Emulator regression suite now tests cross-customer profile/order/payment privacy, self-role escalation denial, assigned-tailor isolation, non-negative inventory stock, movement-to-stock consistency, immutable inventory ledger and atomic POS sale/stock/movement writes, POS/expense role permissions, refund lifecycle, appointment ownership and slot reservation, Institute schedule-lock privacy and withdrawal, newsletter consent and subscriber privacy, Drive configuration, referral ownership, fabric visibility, product gallery writes and deny-by-default in CI; broader role-by-role Emulator coverage and publication to the live Firebase project remain outstanding. |
| 19 | Zero-cost technology | Implemented as a source constraint; owner verification required | Firebase Storage and Cloud Functions are not used by the application workflow. Google Drive is the media store, GitHub Pages is hosting, and the objective grader is an optional Apps Script integration. Owner must monitor quotas and must not enable billing. |
| 20 | Security and data protection | Partial | Firestore rules implement owner/role checks, private evidence, private customer records, assigned Tailor access, review moderation and restricted settings. A targeted Firestore Emulator suite runs in CI and has passed for synthetic Customer, Finance, Manager, Tailor and Super Admin contexts, including cross-customer profile/order/payment privacy, self-role escalation denial, assigned-Tailor isolation, non-negative inventory stock, movement-to-stock consistency and atomic POS sale/stock/movement writes, POS/expense role permissions, refunds, appointment ownership and slot reservation, Institute schedule-lock privacy and withdrawal, newsletter consent and subscriber privacy, Drive configuration, referrals, fabrics and products. It does not cover every collection, role or production account. The source verifier also checks balanced Firestore rule delimiters, a single catch-all deny rule and uniqueness of several high-risk collection rule blocks; this is a structural check, not a substitute for Emulator or live testing. An append-only application audit log now records selected privileged actions across customer benefits, referrals, corporate enquiries, fabric and FAQ changes, privacy requests, payments, appointments, order assignment/production, staff roles, inventory, company/payment settings, Institute admission/payment and Drive lesson permissions. It is readable only by Super Admin. Coverage is not exhaustive and the client-side event writer is not a tamper-proof external ledger. Retention/deletion execution and backup/restore procedures remain incomplete. |
| 21 | Performance and UX | Partial | Responsive layout, loading/error/empty states, a React error boundary around the account portal, image lazy loading and Firestore query scoping are present. The error boundary provides a recoverable fallback for render crashes; it does not prove that the previously reported blank Account view root cause has been fixed. Full pagination, image optimization, accessibility audit and low-bandwidth/mobile profiling remain to be completed. |
| 22 | SEO and brand presentation | Partial | Page metadata, route-specific descriptions/titles, canonical URLs, Open Graph/Twitter metadata, noindex treatment for private account routes, LocalBusiness structured data, robots.txt and a multi-route public sitemap exist. Metadata is updated client-side; server-rendered metadata and dynamic sitemap generation remain incomplete. |
| 23 | Required website pages | Partial | Every required public, customer, student and admin route is recognized. Public routes render dedicated standalone layouts for About, Collections and each collection category, Fabric Gallery, Fashion Institute, Courses, Admissions, Contact and FAQ; Privacy and Terms render legal-content views. Customer/student/admin route families now map to role-appropriate portal sections after authentication, with Firestore/UI role checks still enforcing access. Private workspaces remain sections within the account portal rather than separate route-level page components. Browser smoke tests cover representative customer, student and admin entry routes; the full route matrix still needs authenticated role-by-role acceptance. |
| 24 | Final delivery and mandatory tests | Not complete | Deployment workflow builds and publishes the site when the latest commit passes. A 33-check acceptance plan is documented in docs/QA-TEST-PLAN.md: 31 owner-operated acceptance cases (T01–T28 and T31–T33) and two automated Firestore Emulator support-security regressions (T29–T30). The most recent confirmed pre-feature production deployment was run #45676427235 for main commit `29ad1a9a164330ecedb931a440bf573bdb87889e`; it passed production Firebase configuration preflight, production build, Chromium browser smoke tests, platform source guardrails, focused Firestore Emulator tests, Pages artifact upload and GitHub Pages deployment. The browser suite covers the homepage, standalone routes and representative account-portal entry points; it is not a full authenticated role-by-role production acceptance test. The Emulator suite now also verifies that an Institute application and its intake-capacity increment must be committed atomically, and rejects over-capacity or application-only writes. The 31 owner-operated acceptance cases (T01–T28 and T31–T33) remain not run: separate production-account role testing, Drive/Apps Script integration tests, native mobile/PWA installation and a final signed-off test report are outstanding. |

## Support communication enhancement (25 November 2026)

- The existing Help & Support ticket now includes a private multi-message conversation thread. Customers and authorised staff can continue the discussion without overwriting the original enquiry or a single staff-reply field.
- Conversation records live under `supportTickets/{ticketId}/messages`, are readable only by the ticket owner and authorised staff, and are append-only. Firestore rules reject cross-customer reads, unauthorised writes, edits and deletes.
- The thread is mounted inside the existing portal support card. It does not introduce email, SMS or automated WhatsApp delivery; those external messaging services remain unconfigured.
- A focused Firestore Emulator test covers ticket ownership, staff participation and immutable message history. Owner-operated acceptance test T27 remains not run until separate live customer/staff accounts are tested.

## Recently added workflows

- Account portal render-error boundary: catches React render failures in the account portal and displays a recoverable error message instead of leaving the portal area blank. The original account navigation/blank-page scenario still requires reproduction and testing with the owner’s Firebase account.

- Refund request and manual refund record workflow: customers can submit one refund request per verified payment; Finance/Super Admin can review, approve/reject and record a completed bank-transfer reference. Firestore binds the refund document to its payment and owner. The platform does not initiate transfers or automatically reconcile refunds into POS/statutory accounts.

- Product catalogue enhancement: Super Admin can configure up to eight additional HTTPS image views, colours, fabric options and customisation options; customers can switch product image views and inspect the available design options. Existing product records without the new optional arrays remain eligible for stock adjustments.

- Guided style recommendation wizard: customers choose occasion, category, garment, colour, style direction, budget and optional reference notes, then receive three deterministic starting suggestions and can send the brief to the configured WhatsApp contact. It is not AI, live inventory or a quotation.
- Appointment alternative proposals release the previously reserved confirmed slot in the same Firestore transaction; customer acceptance reserves the proposed slot atomically. Institute session scheduling now atomically reserves five-minute instructor and onsite venue time-block documents in the same Firestore transaction as session creation; completion or cancellation releases those locks. The five-minute granularity is intentionally conservative and can reject bookings that are close together but do not actually overlap.
- Dedicated standalone public page layouts are mounted for About, Collections and categories, Fabric Gallery, Fashion Institute, Courses, Admissions, Contact and FAQ; customer/student/admin deep links still use the role-protected portal rather than independent route components.

- Customer privacy request centre for access, correction and deletion requests. A request is not an automatic data erasure; staff must review retention requirements and connected Drive records.
- Public fabric catalogue with Super Admin create/edit/archive controls.
- Customer loyalty and VIP benefits panel. Points are currently adjusted manually by Super Admin and recorded in an append-only transaction history.
- Customer referral submission and Super Admin review. Referral status does not automatically award points.
- Corporate and bulk-order enquiry form with customer status visibility and Super Admin / Fashion Manager review.
- Private payment evidence link in Finance review; uploaded evidence is not proof that the bank transfer has cleared.
- Payment review JSX syntax fix was committed after a failed build. Bank account selection/copy controls and stricter Firestore tests for account publishing were added; always use the newest Actions run as the source of truth for deployment status.

## External setup still required from the owner

1. Configure Firebase Authentication (Email/Password), Firestore and authorized domain.
2. Publish the current `firestore.rules` to the correct Firebase project.
3. Create the initial Super Admin role document using the owner's actual Firebase Authentication UID.
4. Configure Google Drive API OAuth client, shared folder and required GitHub Actions variables.
5. Configure the optional Google Apps Script grader and its script properties; set the deployed `VITE_ASSESSMENT_GRADING_URL` variable only after testing.
6. Confirm the company bank account names and payment instructions before displaying them to customers.
7. Test all roles with separate accounts; do not use the Super Admin account as the only test identity.

## Next implementation priorities

1. Stabilize the current build, test the on-device AI pose assistant on supported mobile/desktop browsers, and validate Firestore rules before adding more modules.
2. Complete distinct customer, student and administration route components and verify all public and account deep links in a deployed browser.
3. Complete the dashboard KPI summaries, reports, audit trail and role-specific navigation.
4. Complete refunds, delivery/collection lifecycle, appointment conflict prevention and full production event history.
5. Complete the remaining Institute instructor/student lifecycle and test Drive permission grant/revocation with the owner’s Google account, including inherited permissions and withdrawal cases.
6. Complete accessibility, low-bandwidth, SEO route coverage and PWA installation tests.
7. Run the 28 owner-operated acceptance cases (T01–T28) using separate customer, designer/tailor, finance, instructor, Institute Administrator and Super Admin accounts.

**Completion rule:** The project must not be described as fully complete until all 24 sections have no outstanding critical requirements, the current Firestore rules are published and tested, all external integrations are verified, and the mandatory end-to-end test report is passed.


## Operational hardening added — 16 November 2026

- Added `docs/PRODUCTION-OPERATIONS.md` covering system-of-record inventory, pre-production checks, backup limitations, isolated restore drills, access reviews, incident response, privacy requests and deployment rollback. This is guidance and a control checklist; it does not configure or execute production backups, restore data or review live access.
- Added monthly Dependabot update proposals for npm dependencies and GitHub Actions. Proposals require human review and CI before merge.
- No paid service, payment method or new external API was introduced by these changes.

## Remaining work and honest boundary

The largest remaining blockers are owner-controlled production tasks: Firebase project setup and rules publication, initial Super Admin UID, Google Drive OAuth/folder permissions, verified bank instructions, optional Apps Script grading configuration, real role-based acceptance tests, and an owner-approved backup destination and restore drill. The backup runbook explicitly notes that supported Firestore export/backup options may incur Google Cloud charges.

Further source development should be driven by reproducible defects or a confirmed workflow requirement. Avoid implementing speculative payment, AI measurement, external messaging or destructive data operations without the necessary provider configuration and business approval. The application remains **partially implemented and not fully production-verified** until the acceptance and operational controls are completed.


- **Local calendar date handling (16 November 2026):** Institute attendance dates, intake application-close filtering, announcement expiry validation and corporate-order preferred completion date minimums now use local calendar date components rather than UTC ISO date slicing. Static platform guardrails and the manual QA plan now cover this regression. This prevents date-only business inputs from shifting around midnight in time zones behind UTC.


## Implementation addendum — phases 1–11 incremental work

**Branch:** `feature/complete-master-prompt-phases-1-11`

The following changes are additive and intentionally reuse existing Firestore records and portal workflows:

- **Catalogue-to-order handoff:** Customer product cards now offer a "Request this design" action. It pre-fills the existing custom-order form with the selected product, mapped clothing category and available first fabric/colour options. It does not create an order or promise stock availability, price or delivery.
- **Measurement field reference:** Every currently supported garment profile now has an expandable field-by-field tape-placement reference. It supplements the existing diagrams and guidance; it does not replace designer verification.
- **Appointment review:** The appointment calendar and Operations Centre identify potential exact date/time/designer collisions among non-cancelled bookings. This is a review aid only: it does not calculate appointment duration or mutate reservations.
- **Business Operations & Quality Centre:** A read-only, role-aware view summarises active/overdue production work, appointment review groups, measurement verification backlog and finance declarations awaiting review. Super Admin can export selected operational CSV reports without customer contact details. It does not write to business records or treat payment evidence as proof of cleared funds.
- **Preservation:** No existing Firestore collections, document schemas, authentication flows, security rules, Google Drive integration or payment workflows were changed by this addendum.

The changes were merged into `main` in PR [#12](https://github.com/Scholar94/mrfob/pull/12). The corrective commit `c860acb12468641187c5bca9c046c2c630a1d2ec` passed production build, Chromium smoke tests, platform source guardrails, Firestore Emulator tests, artifact upload and GitHub Pages deployment in workflow [#989](https://github.com/Scholar94/mrfob/actions/runs/45661027496). Manual acceptance cases T24–T26 remain not run. This addendum does not mark phases 1–11 or the master prompt as complete.


## Payment reconciliation enhancement — 25 November 2026

- Added read-only Finance and Super Admin checks for repeated transaction references, invalid/missing order links, verified declarations without a linked payment ledger entry, and (where the Super Admin order dataset is loaded) differences between order amountPaid and the payment ledger total.
- The reconciliation view uses the role-scoped payment and declaration arrays already loaded by the portal. It does not approve declarations, contact banks, update balances, reverse payments or write Firestore records.
- Super Admin can export the exception list as a CSV. CSV values use the existing spreadsheet-formula sanitisation.
- Automated source guardrails check that the payment arrays are passed to the reconciliation centre and the exception checks are present. Manual scenario T28 remains not run.


## Payment reconciliation enhancement (25 November 2026)

- The Operations Quality Centre now provides read-only payment reconciliation checks for repeated transaction references, invalid ledger entries, verified declarations without a linked ledger entry, and (for Super Admin) differences between numeric order payment totals and linked ledger entries.
- Finance and Super Admin can review the exceptions; Super Admin can export the exception list to CSV. Existing CSV formula-injection safeguards are retained.
- These checks do not contact banks, verify settlement, approve declarations, change balances or mutate payment records. Legacy records and declarations without a linked ledger entry require human review.
- Owner-operated acceptance test T28 remains not run. The feature is not a substitute for bank reconciliation, a statutory accounting ledger or an external audit.


## Customer personal-data export — 25 November 2026

- Added a customer-controlled JSON export to the existing Privacy & Personal Data area. It retrieves only records filtered by the signed-in UID and includes core account, order, production-event/media metadata, appointment, measurement, payment, refund, notification, support conversation, review, referral, corporate enquiry, loyalty, privacy request and Institute learner records where the relevant data exists and current Firestore rules permit access.
- Nested order events, production media metadata, reference design metadata and support conversation messages are included. The export does not download the underlying Google Drive files, and it records datasets that could not be retrieved instead of silently presenting an incomplete export as complete.
- No Firestore schema or security rules were changed. Source guardrails verify owner-filtered queries and inclusion of important related records. Owner-operated acceptance case T31 remains not run and must be checked with two separate customer accounts.


## Customer product detail experience — 25 November 2026

- Added an accessible, keyboard-dismissable product detail dialog to the existing customer catalogue, with the full available gallery, product description, displayed price, stock label, colours, fabrics and customisation options.
- The existing catalogue-to-order handoff is now a named reusable action shared by product cards and the detail dialog. It pre-fills the existing request form and does not create an order or represent stock, final pricing or delivery as confirmed.
- No product schema or inventory workflow was changed. Source guardrails cover dialog mounting and accessible labelling. Owner-operated acceptance test T32 remains not run.


## Appointment slot privacy hardening — 25 November 2026

- New appointment slot-lock documents no longer store customer UIDs. The slot ID is now validated against the exact appointment date/time, and the matching appointment must be confirmed in the same atomic write.
- Existing legacy slot documents that still contain a customer UID are readable only by their owner and authorised staff until migrated. The Super Admin's existing slot reconciliation action now also removes that identifier from legacy slot documents in bounded batches while preserving the appointment ID, date, time and lock record.
- Customers can still read the new UID-free slot records to determine whether a requested time is occupied; appointment documents themselves remain owner/role protected. If a customer encounters a legacy private lock while accepting a proposal, the UI returns a safe "time may already be reserved" message.
- Firestore Emulator tests cover UID-free slot creation/read, legacy slot privacy, deterministic slot IDs, cross-customer booking denial and duplicate-slot rejection. Owner-operated acceptance test T33 remains not run against the live Firebase project.
