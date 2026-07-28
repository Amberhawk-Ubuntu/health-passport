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
- Two third-party libraries loaded straight from CDN in `index.html`:
  - [`docx`](https://unpkg.com/docx@9.1.1/dist/index.iife.js) (v9.1.1) — builds the `.docx` file
  - [`file-saver`](https://unpkg.com/file-saver@2.0.5/dist/FileSaver.min.js) (v2.0.5) — triggers the download
- Runs by opening `index.html` directly in a browser. No dev server required (a static server is
  fine if you hit `file://` CORS quirks, but isn't part of the normal workflow).
- **GitHub and Docker/WSL2 are out of scope for this project for now** — there is a local `.git`
  repo, but don't wire up GitHub-based workflows (Actions, PR automation, etc.) unless asked.

## File layout

```
health-passport/
├── index.html              All screens (landing / form / output) as hidden/shown divs. Loads
│                            the CDN libs, then the four scripts below in dependency order.
├── css/
│   └── styles.css          Single stylesheet. CSS custom properties in :root for colors/sizing.
│                            Includes a @media print block (the "Print / Save as PDF" path) and
│                            a @media (max-width:600px) responsive block.
├── js/
│   ├── html-generator.js   HtmlGenerator.generate(data) -> HTML string for on-screen preview
│   │                        and the print/PDF path. Escapes all user text via esc().
│   ├── docx-generator.js   DocxGenerator.generate(data) -> builds & downloads a .docx using
│   │                        the `docx` library. Mirrors html-generator's structure/sections.
│   ├── save-load.js        SaveLoad — collect/restore form state, export/import as .json file,
│   │                        and localStorage autosave (key: healthPassport_autosave).
│   └── app.js               Wires everything up: screen switching, multi-step form navigation,
│                             repeatable field groups (medications/allergies/contacts/doctors),
│                             validation, and the buttons that call the generators above.
└── test-data.json          Sample filled-out state, shaped like SaveLoad's export format
                             (keys are DOM ids, e.g. "patient-name"), for manual testing via
                             "Load Saved Passport".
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
    (`patientName`, `medications: [{name, dose, ...}]`).
  - `save-load.js`'s `collectFormState()` produces the shape used for *save/load/autosave* — keys
    are literal DOM element ids (`'patient-name'`, `'one-key-text'`), plus `_version` and
    `_savedAt`. `test-data.json` is in this second shape.
  - Don't assume these are interchangeable — if you add a field, update both collectors plus the
    matching generator(s).
- Saved/exported files are versioned via `_version` (currently `1`) — bump it and add a migration
  branch in `restoreFormState` if the shape changes in a breaking way.

## Product structure

- Landing screen offers two pathways: **Emergency** (implemented, 6 sections: Patient Info,
  Safety, Medications, Allergies, Contacts, One Key Thing) and **Comprehensive** (`disabled`,
  "Coming Soon" — not built yet).
- Form screen is a single `<form>` with one `<fieldset data-section="N">` per step, stepped via
  Next/Previous, a progress bar, and clickable section tabs. Validation only checks the
  *current* section's `[required]` fields.
- Output screen renders `HtmlGenerator`'s HTML into `#passport-preview` for on-screen preview and
  the print path, and separately calls `DocxGenerator` for the `.docx` download. Keep these two
  generators in sync when a section's content or layout changes.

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
