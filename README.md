# Health Passport

A single-page tool that helps caregivers build a printable/DOCX "health passport" for a loved
one — critical safety info, medications, allergies, and contacts — to hand to medical staff who
don't know the patient. Built for **The Ubuntu Journey**.

**All data stays on your device. Nothing is sent to any server.** The app runs entirely as
plain HTML/CSS/JS in your browser — there is no backend, no database, and no analytics. See
[Privacy](#privacy) below for exactly what that means when the tool is loaded from a URL.

## Try it

- **Live version:** https://amberhawk-ubuntu.github.io/health-passport/
- **Helpful Guide:** this guide provides an extended explanation of the information this health
  passport can contain.
  - **Run it locally:** clone the repo and open [`index.html`](index.html) directly in a browser.
  No install, build step, or server required.

```bash
git clone https://github.com/Amberhawk-Ubuntu/health-passport.git
cd health-passport
```

Then just open `index.html` in your browser.

## Privacy

- The app never makes a network call with your data — there's no `fetch`, `XMLHttpRequest`, or
  similar anywhere in the code. Everything you type lives only in your browser (in-memory, plus
  an optional local autosave), and the DOCX/PDF you generate is built entirely client-side.
- The two third-party libraries the app depends on (`docx` and `file-saver`) are vendored into
  this repo under [`vendor/`](vendor/) rather than loaded from a CDN, so the app makes **zero**
  third-party network requests — everything it needs ships in the repo itself.
- Hosting the app on a URL (e.g. GitHub Pages) doesn't change any of this — the browser still
  does all the work locally. The only network request involved, ever, is the initial page load
  itself (same as visiting any website); nothing you type is ever part of that.

## Development

Plain HTML/CSS/JS, no framework, no bundler, no `npm`/`node_modules`. See
[`CLAUDE.md`](CLAUDE.md) for the full file layout and conventions.

## Credit

Created for [The Ubuntu Journey](https://theubuntujourney.substack.com/).
