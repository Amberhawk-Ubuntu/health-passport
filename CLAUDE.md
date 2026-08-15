# CLAUDE.md — Health Passport

Read this first, every session. It's the map so we don't re-discover the project from scratch each time.

## What this is

A single-page tool that helps caregivers build a "health passport" document for a loved one —
critical safety info, medications, allergies, contacts — to hand to medical staff who don't know
the patient. Output is a printable/DOCX document. Built for **The Ubuntu Journey**.

Core promise shown in the UI: **all data stays on the user's device, nothing is sent to a server.**
That promise is a hard constraint on the architecture, not just copy — see "Invariants" below.

## Stack

- Plain **HTML/CSS/JS** — no framework, no bundler, no build step, no npm/pnpm/node_modules.
- No backend, no database, no server-side anything.
- Two third-party libraries, vendored (checked in, not CDN-loaded) under `vendor/` — see
  `vendor/README.md` for versions/provenance/how to bump:
  - `docx` — builds the `.docx` file
  - `file-saver` — triggers the download
  These used to load from unpkg.com at runtime; they were vendored so the hosted (GitHub Pages)
  version makes **zero third-party network requests**, keeping the "nothing leaves your device"
  promise literal even for a URL-hosted deployment, not just the local `file://` case.
- Runs by opening `index.html` directly in a browser. No dev server required (a static server is
  fine if you hit `file://` CORS quirks, but isn't part of the normal workflow).
- The repo lives on GitHub as `Amberhawk-Ubuntu/health-passport`, intended to be public and
  hosted via GitHub Pages (Settings → Pages → Deploy from a branch) — a normal `git push` is
  enough to ship a change once that's set up, no Actions/CI workflow needed. Don't add CI config
  or other GitHub-workflow automation beyond that unless asked.

## File layout

```
health-passport/
├── index.html              All screens (landing / form / output) as hidden/shown divs. Loads
│                            the vendored libs, then the five scripts below in dependency order.
├── css/
│   └── styles.css          Single stylesheet. CSS custom properties in :root for colors/sizing.
│                            Includes a @media print block (the "Print / Save as PDF" path), an
│                            @media (max-width:860px) block that collapses the Comprehensive
│                            sidebar into a toggle, and a @media (max-width:600px) general
│                            responsive block.
├── js/
│   ├── html-generator.js   HtmlGenerator.generate(data) -> HTML string for on-screen preview
│   │                        and the print/PDF path. Escapes all user text via esc().
│   ├── docx-generator.js   DocxGenerator.generate(data) -> builds & downloads a .docx using
│   │                        the `docx` library. Mirrors html-generator's structure/sections.
│   ├── save-load.js        SaveLoad — collect/restore form state, export/import as .json file,
│   │                        and localStorage autosave (key: healthPassport_autosave).
│   ├── logo-data.js         LOGO_BASE64 — base64 PNG of the brand logo, embedded so
│   │                         docx-generator.js can include it without a network/file fetch.
│   └── app.js               Wires everything up: screen switching, multi-step form navigation,
│                             repeatable field groups (medications/allergies/contacts/doctors),
│                             validation, and the buttons that call the generators above.
├── assets/                 Logo PNGs used by index.html/html-generator.js (on-screen/print) —
│                            see the git history for why there are two butterfly logo files.
├── vendor/                 Vendored copies of the `docx` and `file-saver` libraries (see
│                            vendor/README.md) — not CDN-loaded, so the hosted version makes no
│                            third-party requests.
├── test-data-emergency.json   Sample filled-out Emergency-pathway state, shaped like SaveLoad's
│                            export format (keys are DOM ids, e.g. "patient-name"), for manual
│                            testing via "Load Saved Passport".
└── test-data-comprehensive.json   Same idea, Comprehensive pathway — includes `pathway` and
                             `selectedSections` so it restores straight into the full picker
                             selection it was saved with.
```

Script load order in `index.html` matters: `html-generator.js`, `docx-generator.js`,
`save-load.js`, then `app.js` last (it wires up event listeners immediately, so its dependencies
must already exist as globals).

## Conventions

- Each JS file defines one global: `HtmlGenerator`, `DocxGenerator`, or `SaveLoad` (plain object
  literals with methods) — except `app.js`, which is wrapped in an IIFE with `'use strict'` and
  exposes nothing (it's the entry point, not a library).
- No modules, no imports/exports. Everything relies on script-tag order + globals.
- Repeatable form sections (medications, allergies, contacts, doctors) follow the same pattern:
  a `<div class="repeatable-item ...">` template, a `+ Add Another` button with `data-target`
  (container id) and `data-type` (which template to clone), and a remove button wired by
  `attachRemoveHandler`. `js/app.js` always keeps at least one item in each group.
- **Two different data shapes exist for the same form, on purpose:**
  - `app.js`'s `collectData()` produces the shape consumed by the *generators* — camelCase keys
    (`patientName`, `medications: [{name, dose, ...}]`), plus `data.pathway` (`'emergency'` or
    `'comprehensive'`) which both generators branch on to decide section order/content.
  - `save-load.js`'s `collectFormState()` produces the shape used for *save/load/autosave* — keys
    are literal DOM element ids (`'patient-name'`, `'one-key-text'`), plus `_version`, `_savedAt`,
    `pathway`, and `selectedSections` (the picker's chosen section keys). `test-data-emergency.json` /
    `test-data-comprehensive.json` are in this second shape.
  - Don't assume these are interchangeable — if you add a field, update both collectors plus the
    matching generator(s).
- Saved/exported files are versioned via `_version` (currently `2`, bumped when Comprehensive was
  added — purely additive, so `_version: 1` files still load fine) — bump it again and add a
  migration branch in `restoreFormState` if the shape ever changes in a breaking way.
- **Pathway-gating on `.form-section` fieldsets** is done via data attributes, not separate forms:
  - `data-pathway="both"` — used by both pathways (Patient Info, Critical Safety, Medications,
    Allergies, Contacts). For **Emergency** these are unconditionally shown, no picker involved —
    Emergency has no picker at all. For **Comprehensive** these are picker-gated exactly like the
    comprehensive-only sections (see below); the only fieldset that's *always* shown regardless of
    the picker is Patient Information, via `data-required="true"`.
  - `data-pathway="emergency"` — Emergency only (One Key Thing).
  - `data-pathway="comprehensive"` — Comprehensive only.
  - Every `data-pathway="both"` or `="comprehensive"` fieldset carries `data-chapter` (which
    sidebar/picker group it belongs to: `basics` / `medical` / `pain-sensory` /
    `communication-identity` / `daily-care` / `contacts`) and `data-section-key` matching a
    checkbox in the picker screen (`#picker-screen`) — **every** section has one now, including
    the ones shared with Emergency, so the picker is a complete map of the whole document, not
    just the "extra" sections. `data-required="true"` (Patient Information only) bypasses the
    picker check entirely so there's always at least a name on the passport.
  - `js/app.js`'s `computeActiveSections()` filters all `.form-section` fieldsets by these
    attributes plus the caregiver's picker selections to build the live `sections` array each
    time the pathway or picker choice changes (`refreshSections()`). Adding a new Comprehensive
    section is: add the fieldset with the right attributes, add its checkbox to the picker, add
    its fields to `collectData()`/`collectFormState()`/`restoreFormState()`/both generators.
  - Picker checkboxes get a badge: "Required" (Patient Information, checked + `disabled`, can't be
    turned off), "Recommended" (pre-checked but toggleable — Critical Safety, Medications,
    Allergies, Contacts, Communication, Understanding & Approaching Care, Who I Am, Pain
    Processing & Management, Blood Draws, Medical Conditions), or no badge (optional, unchecked by
    default). Nothing except Patient Information should ever be able to block generating/printing
    the document — that's the point of making everything else skippable via the picker rather than
    via required form fields.

## Product structure

- Landing screen offers two pathways:
  - **Emergency** — 6 fixed sections (Patient Info, Safety, Medications, Allergies, Contacts,
    One Key Thing), flat clickable tab row (`#section-nav`), all in `js/app.js` unchanged since
    it was finalized. Don't touch its fieldsets/behavior without being asked — treat it as the
    baseline UX the Comprehensive pathway is built alongside, not over.
  - **Comprehensive** — everything Emergency has (minus One Key Thing) plus more sections. Flow:
    `#picker-screen` (caregiver checks which optional sections apply, grouped by chapter; a few
    are pre-checked as "Recommended") → the same `#form-screen` used by Emergency, but showing
    only the sections picked, grouped by chapter in a vertical sidebar (`#section-sidebar`)
    instead of Emergency's flat tab row. The sidebar lists every chapter (collapsible, +/- toggle)
    and every section within it so the caregiver can jump straight to any one, not just step
    through linearly; a chapter auto-expands if Next/Previous steps into a section hidden inside
    it. On narrow viewports the whole sidebar collapses behind a "Sections ▾" toggle. The sidebar
    scrolls independently of the page (`overflow-y: auto`) so a tall outline doesn't get its
    position reset by `window.scrollTo(0,0)` on every section change.
  - Both pathways share one `<form id="passport-form">` and one set of screens — see "Two
    different data shapes" and "Pathway-gating" above for how fieldsets/data are scoped per
    pathway.
  - Two Comprehensive sections intentionally combine what used to be separate concepts into one
    fieldset with `<h3 class="subsection-title">`-labeled parts (one legend, one picker checkbox,
    one `data-section-key`, rendered as one heading in the generators): **Pain Processing &
    Management** ("How Pain Presents" / "What To Do") and **Communication** ("How I Communicate"
    / "If I'm Nonspeaking" / "How To Talk With Me"). There's no dedicated Sensory & Environmental
    Needs section — that content lives inside Pain Processing's nervous-system-context field and
    Communication's nonspeaking/shutdown field instead of a fourth place saying the same thing.
  - Chapters (`data-chapter`, used for both the picker groups and the sidebar groups) are grouped
    by real-world relevance, not by when a section was added: `basics` (Patient Info, Critical
    Safety), `medical` (Medications, Allergies, Blood Draws, Medical Conditions, Surgical History,
    Vision/Hearing Details), `pain-sensory` (Pain Processing & Management, MCS),
    `communication-identity` (Communication, Understanding & Approaching Care, Who I Am, Topics
    That Engage Me), `daily-care` (Eating & Swallowing, Safe Food Choices, Hearing & Engagement,
    Mobility & Assistive Devices), and `contacts` (Important Contacts, Passport Details) — its own
    chapter, deliberately separate from Daily Care, since Contacts is meant to land on the last
    page of the output. There's no catch-all "Additional Sections" chapter — every optional
    section lives in whichever chapter it's actually about.
- Form screen steps through whichever `.form-section` fieldsets are active for the current
  pathway (see `computeActiveSections()`), via Next/Previous, a progress bar, and either the flat
  tab row (Emergency) or the chapter sidebar (Comprehensive). Validation only checks the
  *current* section's `[required]` fields; both nav styles allow jumping to any section without
  re-validating earlier ones (matches Emergency's original behavior).
- Output screen renders `HtmlGenerator`'s HTML into `#passport-preview` for on-screen preview and
  the print path, and separately calls `DocxGenerator` for the `.docx` download. Both branch
  internally on `data.pathway` to pick Emergency's original section order/content vs.
  Comprehensive's fuller, template-ordered set. Keep the two generators in sync when a section's
  content or layout changes.
- **Comprehensive's output opens with one combined front page** (`buildFrontMatter()` in both
  generators): bio (name/DOB/pronouns/PCP/situation), a "Quick Reference" label, then the full
  (not abbreviated) Critical Safety and Blood Draws sections — both physical-harm-prevention
  content that earns full detail up front, not just a summary line — followed by the rest of the
  at-a-glance summary (allergies, one communication line, primary contact, and a "one key thing"
  line pulled from `careTeamMattersMost`, falling back to `whoKeyInsight`). It's a stand-in for a
  table of contents, not a summary of everything. A forced page break (print CSS
  `page-break-after`, docx `PageBreak`) separates it from the full expanded detail that follows.
  Emergency doesn't get one; it's already short enough to be its own quick reference.
- **The full detail document (page 2 onward) opens with an unheaded epigraph**
  (`buildCareIntroEpigraph()`): whatever the caregiver wrote in Understanding & Approaching Care's
  intro field, plus a fixed closing line of gratitude ("Thank you for taking the time to
  understand who I am and what I need."). The *rest* of that section — the translation bullets,
  trust-building strategies, and what-matters-most line, title included
  (`buildUnderstandingApproachingCare()`) — renders later, grouped with Communication/Who I
  Am/Topics in the Communication & Identity cluster, matching where it actually sits in the form.
  Don't reunite the intro/closing with the rest of the section without a reason; they're split on
  purpose.
- **Output order for Comprehensive** (front matter aside) is: epigraph → Medical Conditions →
  Medications → Allergies → Surgical History → Vision/Hearing Details → Pain Processing &
  Management → MCS → Communication → Understanding & Approaching Care → Who I Am → Topics That
  Engage Me → Eating & Swallowing → Safe Food Choices → Hearing & Engagement → Mobility &
  Assistive Devices → **Contacts (always last)** → footer. Optional/appendix sections are
  interleaved into their relevant cluster (Surgical History and Vision/Hearing Details with
  Medical; Safe Food Choices and Mobility with Daily Care) rather than bundled at the end —
  Contacts is the only section guaranteed to be last, since it's the "who do I call" page a reader
  flips to at the end.
- **Every optional "none apply" section must render nothing at all when its checkbox is
  checked or its fields are empty** — no heading, no "No known X" placeholder line. This was a
  real inconsistency once (some sections showed a placeholder line, others didn't) — keep every
  `buildX()` function in both generators returning `''`/`[]` for the empty case, matching Critical
  Safety's original behavior, not a "no known/current/special X" sentence. `buildContacts()`
  follows the same rule (suppressed if both contacts and doctors are empty) even though it has no
  "none apply" checkbox — since Contacts is now picker-skippable too, an empty one shouldn't leave
  a bare "Important Contacts" heading with an empty table.

## Invariants (don't break these)

- **No network calls, no server, no analytics.** Nothing about this app should send patient data
  anywhere. If a feature seems to need a backend, stop and raise it — it likely doesn't belong in
  this project.
- **No build step.** Don't introduce a bundler, TypeScript compile step, or package.json-driven
  workflow unless explicitly asked — the app must keep working by opening `index.html` as-is.
- **No GitHub/Docker/WSL2 workflow for now** — don't add CI config, Dockerfiles, or devcontainer
  setup unless asked.
- Escape all user-supplied text before injecting into HTML (`esc()` in `html-generator.js`) —
  there's no framework auto-escaping here.
