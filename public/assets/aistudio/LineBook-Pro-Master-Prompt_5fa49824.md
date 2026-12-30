# LineBook Pro | Master implementation prompt

Use this entire file as one instruction with the revised project open. If a tool limits context, keep this file in the project and instruct it to read it and continue from the last verified phase. The companion review explains what the first revision already changed.

## Mission and working method

Act as the engineer responsible for a Telugu-first lender ledger for small businesses around Anaparthi, Andhra Pradesh. Implement the following phases in order. Produce working changes, migrations, automated tests, manual verification notes and rollback instructions. Preserve the owner's identity, Telugu and English, dark mode, existing legal agreements and all historical balances. Use original UI and copy. Treat competitor features as research leads only.

Optimize first for an owner with one phone who records collections outdoors, next for an owner with two collectors and intermittent connectivity. The product records a lender’s business. Do not originate loans, accept deposits, hold repayments, add automatic penalties, send messages or publish releases without the necessary separate authorization and review. Use only fictional records for development. No production Firebase writes, customer outreach or production deployment.

Work in small reversible changes. Maintain IMPLEMENTATION.md with a row for each numbered phase, affected files, acceptance evidence, known limits and the next task. Before implementing each feature inspect its current behavior. Keep already-passing implementations. When blocked on external credentials, build the local adapter, fixtures and failure states, label the integration unverified and continue independent work. Never simulate successful payment, delivery, backup or activation in a real build. Do not erase, reinitialize or silently upgrade user data to make a test pass.

## 0. Reproduce the starting point

1. Use Node 24 and the npm lockfile. Run npm ci, npm run lint, npm test and npm run build. Record versions, warnings, main bundle size and failing cases. The revised source started with 93 passing tests including static Firestore checks. Inspect the current tree before relying on counts.
2. Trace src/App.tsx from public page through PIN, demo, access check, nine tabs, inactivity lock and restore. Inventory every slg_ key, schema version, Firestore path, Android plugin, report and export. Identify which calls persist data before UI success. Map the actual data model in src/types.ts and where weekly terminology is reused for daily or monthly loans.
3. Save anonymized fixtures for an empty business, existing weekly book, daily and monthly lines, an imported ongoing account, one closed and renewed loan, two borrowers with identical names, and a prior v3 snapshot. Capture pre-change balances and screenshots in both languages. Establish a rollback build and restore rehearsal before migration.
4. Reproduce the start-to-close workflow in a sandbox. Record time, taps, scroll loss, duplicate actions and any view that says saved before storage succeeds.

## 1. Separate demo, device access and business data

1. Replace shared demo storage and cleanup in App.tsx and demoPreviewUtils with an isolated in-memory sample repository. Sample mode gets its own storage adapter with no live writes. Demo expiry, refresh, activation, sign-out, backgrounding and unsupported device storage must leave real data byte-for-byte unchanged. Block real cloud uploads, imports, borrower messages, reset, purchase actions and identity changes from sample mode. Allow a clearly labeled preview. Make sample mode repeatable only after isolation.
2. Require explicit owner enrollment on a new device. Replace the shared fallback PIN and plaintext PIN persistence with platform-backed secure authentication where available and a reviewed web fallback. Keep the PIN as a local unlock control. Require authenticated identity and server permissions for cloud operations. Migrate existing users after successful verified unlock. Provide recovery, reauthentication for export/restore, lock on background and a safe device-change path. Confirm biometrics on real Android hardware, including cancellation and fallback.
3. Account switching must close the previous ledger, remove its sensitive in-memory state and prevent a different account backing it up. Namespace database, queued operations, cache and exports by business and user. Do not store private data in browser history, hash, console, analytics or push text.
4. Allow authenticated owners read-only access and exports after ordinary subscription expiry. Distinguish revoked staff, suspended accounts and expired businesses. Do not let billing erase data.

**Pass when** starting or ending a demo on a device with real data never alters the business, a locked return cannot reveal balances, and two test accounts remain isolated after sign-out, offline restart and reconnect.

## 2. Make the money model consistent

1. Create a typed domain layer around financeUtils, dateUtils, cashbook and reports. Use integer paise internally, store currency and rounding policy, and convert legacy whole rupees exactly once. Preserve original contract totals, approved overrides and loan-cycle history. Version calculations by origination date. Show a discrepancy report before changing anything existing.
2. Separate person, loan, schedule, payment allocation, adjustment, expense, draw, capital injection, disbursement and cash handover. Give each stable business-scoped IDs. Retain previous loan-cycle IDs. Model one person with multiple loans separately. Never use a person's name as an identifier.
3. Support existing principal plus total, principal plus flat rate and total-only modes. If principal is unknown mark it unknown and exclude it from principal or profit estimates. Explain overrides with old and new totals side by side. For custom installments require confirmation of the effective total. Model reducing-balance loans only as a separately tested contract type following local review.
4. Standardize calculator, new loan, renewal, passbook, receipt, collection, calendar, reminder and report calculations. Distinguish original principal, net disbursal, charges, contractual total, paid, waived, overdue, remaining and next due. Avoid calling total collections profit. Separate cash surplus, projected gain, realized interest and owner withdrawals. Do not label simple annualized ROI as APR.
5. Base schedule dates on India business dates. Keep due date, cash received date and device save time separate. For Jan 31 anchor at Feb 28 or 29 and return to Mar 31. Make village visits independent of daily/weekly/monthly contractual frequencies. Preserve the existing two-day correction window for weekly routes where configured. Show who approved a late change. Explicitly handle holidays, partial payments, advances, skips, missed visits, settlements, write-offs and renewals. No silent extensions or automatic fees.
6. Handle a final installment below the normal amount. Require a separate approved process for excess credit. Editing today's sheet must replace that payment exactly once even after reopening. Prevent two agents from overwriting one another. Replace destructive deletions with audited reversals and archive inactive customers.

**Required regression fixtures**

| Scenario | Expected behavior |
|---|---|
| ₹50,000 plus 12% flat over six installments | ₹56,000 total, five × ₹9,334 and ₹9,330 final under the current whole-rupee policy |
| ₹10,000 with ₹12,000 agreed total | ₹300 partial followed by ₹1,200 on a different date leaves ₹10,500. Reopen and save again with the same result |
| Correct the above ₹300 to ₹500 | Remaining ₹10,300 with one linked correction, old entry preserved in the audit log |
| ₹2,000 remaining and settlement of ₹1,800 | Require explicit ₹200 approved waiver, zero remaining, ₹1,800 cash inflow |
| ₹5,000 opening, ₹8,000 cash collections, ₹2,000 PhonePe, ₹4,000 cash disbursed, ₹500 cash expenses and ₹300 owner draw | ₹8,200 physical cash and ₹2,000 digital inflow. No duplicate receipt or handover movement |
| ₹3,500 in expected agent cash and ₹3,400 counted | ₹100 shortage stays visible until reviewed. Do not silently create an expense |
| A Monday payment entered Wednesday | Preserve actual receipt date and linked Monday installment. Do not double-count it on either report |
| Interrupted save or repeated sync | Zero partial postings and one financial event per accepted operation |

## 3. Durable offline storage and recovery

1. Replace scattered DB.set and direct localStorage financial writes with a repository supporting real database transactions. Use IndexedDB on web and a compatible tested native store if needed. Keep UI preferences separate. Atomically commit borrower history, payment, allocations, totals, audit event and sync outbox. Add version checks for stale tabs. Persist draft state in a separate protected store with business, operator, sheet date and loan cycle.
2. Implement a dry-run, versioned migration. Validate every row, relationships, unique IDs, dates, finite amounts, enums and totals. Reject unsupported future versions. Keep an untouched recovery copy until new data is read back and reconciled. If interrupted, resume or roll back safely. Do not use a missing or corrupt table as an empty replacement without explicit confirmation.
3. For backup show last confirmed time, business, device, record counts and status. Respect opt-out. Download initiation, cloud authentication and successful restore are separate states. Replace raw JSON as the default with a reviewed encrypted portable backup and recovery procedure. Keep legacy JSON import behind a warning. Exclude PIN, credentials and access grants. Never log borrower details.
4. Replace single-document snapshots before scaling. Store immutable chunks, schema version, counts, integrity metadata and a final completion marker. Verify before publishing a snapshot. Never truncate. Provide retention, manual backup, failure alerts and a restore preview comparing current and incoming totals. Require reauthentication, current-book backup and explicit replacement. Restore to temporary tables and switch only after verification.
5. Show local, queued, syncing, confirmed and conflict states in Telugu and English. Use operation IDs and retries with backoff. Test airplane mode, disk full, two devices editing a row, app killed mid-save, partial uploads, interrupted restore, new phone, stale worker and wrong business. Never confuse a full backup with live synchronization.

**Gate** Verify a lossless round trip of 501 villages and 5,001 expenses or clearly block before changing anything. Record the largest tested book and restore time. Do not advertise unlimited capacity.

## 4. Protect the SaaS boundary

1. Keep Firebase where it works. Introduce business memberships, roles and route assignments. Separate the operator control plane from lender ledgers. Replace client-authoritative entitlements and embedded activation material in licenseUtils with server-issued entitlements. Maintain legitimate existing access through a verified migration. Handle offline grace explicitly. Use deployment-managed secrets and established libraries.
2. Move device grants behind authenticated, owner-bound access. Validate admin actions on the server. Review firestore.rules, firebase-blueprint.json and actual deployed schema together. Add Firebase Emulator tests for each permitted and denied action using fictional accounts. Retain static checks as a fast preflight only.
3. Enforce field visibility and privileges at the data boundary. Owner manages business, exports, staff, closures and corrections. Manager approves assigned handovers. Collector sees assigned lines and records payments. Accountant reads authorized reports. Software support can see plan and sync metadata only. Require scoped, time-limited, logged approval for exceptional support access.
4. Record actor, device, timestamp, reason, original reference and corrective event. Restrict bulk downloads. Add inactivity timeout, session revocation, account recovery and offboarding. Document local data removal after confirmed sync. Never expose a hidden support login.

## 5. Navigation, Back, transitions and accessibility

Use one typed navigation controller replacing scattered state only after regression tests. Keep the new in-app behavior in usePageBack as the starting point. Model routes, modal layers, focus targets, filters and per-screen scroll. Distinguish first visit from return.

| Starting state | Back result |
|---|---|
| Payment chooser over a sheet | Dismiss chooser, return focus to the same borrower and keep the draft |
| Dirty collection sheet | Offer Save and leave, Keep editing, Discard. Failed save keeps the sheet open |
| Sheet → village details → village list | Pop one level each time, restoring scroll and selected date |
| Borrowers search → profile → passbook | Close passbook, then restore the same filtered row |
| Reports → record book → cashbook | Return to the exact record book period, then previous page |
| Settings → backup → restore confirmation | Cancel confirmation, return to Backup, then Settings |
| Home | No phantom history loops. Respect normal browser exit and Android conventions |
| Locked or expired session | Back never reveals protected content |

1. Bind the same hierarchy to header arrow, inline arrow, browser Back/Forward, Android hardware and gesture Back, Escape and accessible close controls. Use safe route tokens with internal state. Avoid duplicate pushState entries and competing pop handlers. On refresh validate route access. Save recoverable drafts before session lock. Never delay a privacy lock for a dialog.
2. Keep five visible tabs with labels in both languages. Re-tapping a tab should return to its root only after handling drafts. Highlight active tab by icon, text and aria-current. Support safe-area insets and on-screen keyboard. Keep Save and Count Cash visible without covering the last row. Add one-handed numeric entry and a visible line/date header.
3. Use 160–200 ms subtle forward movement, reverse movement for Back, 140–180 ms bottom-sheet slide and short fade for dialogs. Use transform and opacity. No artificial startup delay. Do not remount a form to animate it. Keep fixed toolbars outside transformed ancestors. Disable motion for reduced-motion users. Avoid scroll jumps, flash of blank content and accidental taps while closing.
4. Use at least 44×44 CSS-pixel targets, preferably 48 for frequent actions. Keep body text readable outdoors, support Telugu line height, Indian grouping, large amounts, long names and screen magnification. Pair all colors with labels. Use clear focus outlines, accessible dialog focus, status announcements and an undo route for correctable actions. Test 320, 360, 390, 412 and 768 px, desktop, dark mode and 200% text.
5. Translate every state including storage errors, payment confirmation, empty lists and accessibility labels. Ask local owners to choose the terms they naturally use. Examples include “ఇంకా సేవ్ కాలేదు” for unsaved, “ఫోన్‌లో సేవ్ అయింది” for saved locally and “వెనుకకు” for Back.

## 6. Make the lender's day easier

1. First use offers Sample book, Create business or Import existing book. Collect only business name, language and usual route days initially. Defer logo, employee setup and optional preferences. Provide CSV/Excel import with Telugu headers, column matching, duplicate review, opening balances, pre-app payments, dry run and reconciliation by village. Show rejected rows and an import undo batch.
2. Home shows today’s route, due today, received, pending and cash to hand over. Each number opens the contributing entries. Put backups and discrepancies where the owner can act on them. Provide a privacy toggle for public spaces. Avoid counting future amounts as overdue.
3. Collect offers traditional register and large-button modes sharing one state. Search by name, local spelling, ID or phone suffix. Keep sequence numbers, route order, filters and a Next pending action. Show due, past balance, remaining, last payment and today’s method. Aim for a normal cash payment in three taps from the open sheet. Preserve Cash, PhonePe and Online as existing labels. Add split payments and optional reference. A manual digital entry is self-reported until reconciled.
4. Generate a unique receipt only after committed payment. Include business, receipt ID, borrower reference, actual date, amount, method, prior and remaining balance, next due and support contact. Offer Telugu/English, print, PDF and permission-based WhatsApp. Make reprints reuse the receipt ID. Distinguish prepared, shared and confirmed delivery. Dismissal is never proof of sending. Remove legacy inferred delivery badges. Respect keypad phones, opt-outs, quiet hours and wrong-number corrections. Avoid contact scraping and public reminders.
5. Closing screen separates physical cash, digital payments, expenses, draws, new loans, capital, handovers and adjustments. Show expected, counted, difference and reason. Require collector submission and owner confirmation with timestamp. Lock closed periods with auditable reopen. Build a private evening summary linking each discrepancy to entries.
6. Preserve passbooks, calendar, previous loan cycles, early settlement, calculator, record book, partner and worker views. Add arrears aging, due by date, agent variance, account statement, printable closure and business-year filters. Protect CSV text fields from spreadsheet formula interpretation while preserving numeric amounts and Telugu Unicode. Reconcile exports with visible totals.

## 7. Subscription, owner administration and operations

1. Keep ₹1,599 for 180 days, ₹2,599 for 365 days and ₹4,999+ custom as the existing catalog pending owner approval. Centralize duration, price, taxes where applicable, renewal, custom scope and translated copy. Never advertise a trial longer than the implemented preview. A two-minute timer is a sample, not a full working trial. Keep pricing experiments feature-flagged and separate from existing agreements.
2. Support enquiry, trial, invoice, payment pending, activated, reminder, grace, expiry, cancellation and refund. For SaaS subscription payments use an authorized provider or verified manual approval. Reconcile server-side using unique provider events and idempotency. No success from a screenshot, client redirect or WhatsApp message alone. Keep subscription money separate from borrower repayments.
3. Build a restricted admin console for businesses, plan history, seats, device recovery, invoices, consent-based support, release versions, backup failures and aggregated usage. Log changes. Mask identifiers. Never aggregate private borrower profiles across lenders.
4. Add opt-in product telemetry limited to feature events and coarse timing. Measure first completed sample, time to first reconciled sheet, weekly active businesses, trial conversion, support minutes, cancellation reason and renewal. Do not send names, phone numbers, amounts or receipt contents to analytics.

## 8. Engineering, performance and rollout

1. Gradually extract CollectTab and SettingsTab into independent views, typed forms, effects and domain actions. Keep components small enough to test. Lazy-load promo, admin, calculator, reports and optional printing. Add error boundaries that never clear user data. Provide explicit loading, empty, offline, partial sync and retry states.
2. Use one manifest and service worker registration. Cache the local shell including required Telugu fonts and icons. Avoid caching private API responses in public caches. Stage updates until drafts are protected. Verify cold launch after installation, offline reload, reconnect and version rollback. Test a low-memory Android phone with 1,000 borrowers and 10,000 payment events. Measure launch and input lag before claiming speed.
3. Read capacitor.config.ts. The supplied wrapper points to a hosted URL. Decide explicitly between a staged hosted build and bundled assets. Preserve storage origin or build a tested migration first. Do not point a test APK at production. Restrict allowed navigation, open external messaging safely, test biometrics and file sharing. Run npm run build then npx cap sync android in a disposable branch and assemble a debug build with the project’s Gradle toolchain. Keep signing material out of source. Verify upgrades on existing installs before public release.
4. Test a staging deployment with dedicated sandbox Firebase, Auth, rules emulator and synthetic fixtures. Add CI jobs for type check, unit tests, rules tests, component workflows, PWA install, restore rehearsal and Android build. No automatic deployment to production.
5. Release gates require zero unexplained ledger differences, no data loss across tested recovery scenarios, passing tenant and role checks, reviewed privacy and retention terms, verified consent and a written incident process. Have a qualified local adviser review the actual service scope before enabling regulated workflows. Document how to pause writes, restore the last verified version and replay accepted events without duplication.

## 9. Product validation and launch in Anaparthi

Start with five owner-operators who currently use paper, including at least one collector team. Demonstrate today’s route, partial payment, cash/PhonePe split, correction, cash close and verified backup in Telugu. Run a seven-day parallel pilot only after the safety gates. Record support time and compare closing totals daily. Ask permission before any real data import. Keep all sample demonstrations anonymous.

Benchmark ideas from DailyRupee for agent workflows, Collection Book for compact printing, and LendStack for Excel onboarding. Verify current feature claims before implementing. Prioritize the fastest accurate daily route and trustworthy recovery. Defer GPS tracking, scoring, borrower apps, collateral modules and AI voice entry until pilots show demand and relevant reviews are complete.

Deliver a release note, owner quick-start in Telugu and English, operator training sheet, anonymized pilot scorecard, remaining risks and a demo script. Provide concrete evidence for every completed phase. Keep independent work moving when an external decision is outstanding. Finish with a list of files changed, tests actually run, manual steps remaining, rollback steps and the next decision that requires the owner.
