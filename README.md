# Health Passport

A single-page tool that helps caregivers build a printable/DOCX "health passport" for a loved
one — critical safety info, medications, allergies, and contacts — to hand to medical staff who
don't know the patient. Built for **The Ubuntu Journey**.

**All data stays on your device. Nothing is sent to any server.** The app runs entirely as
plain HTML/CSS/JS in your browser — there is no backend, no database, and no analytics. See
[Privacy](#privacy) below for exactly what that means when the tool is loaded from a URL.

## Try it

- **Live version:** _(add your GitHub Pages URL here once enabled — see below)_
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
- Two small third-party libraries ([`docx`](https://unpkg.com/docx@9.1.1/dist/index.iife.js) and
  [`file-saver`](https://unpkg.com/file-saver@2.0.5/dist/FileSaver.min.js)) are loaded from a CDN
  when the page loads. That's a request for library *code*, never for anything you've typed into
  the form.
- Hosting the app on a URL (e.g. GitHub Pages) doesn't change any of this — the browser still
  does all the work locally. The only thing a host can see is that the page itself was requested,
  same as visiting any website.

## Development

Plain HTML/CSS/JS, no framework, no bundler, no `npm`/`node_modules`. See
[`CLAUDE.md`](CLAUDE.md) for the full file layout and conventions.

## Credit

Created for [The Ubuntu Journey](https://theubuntujourney.substack.com/).
