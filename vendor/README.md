# Vendored libraries

These files are vendored (checked into the repo) instead of loaded from a CDN, so the app makes
**zero third-party network requests** once the page itself has loaded — important for a hosted
version (e.g. GitHub Pages) where "nothing leaves your device" should hold for the CDN too, not
just for your typed-in data.

| File | Package | Version | Source |
|---|---|---|---|
| `docx.iife.js` | [`docx`](https://www.npmjs.com/package/docx) | 9.1.1 | `https://unpkg.com/docx@9.1.1/dist/index.iife.js` |
| `FileSaver.min.js` | [`file-saver`](https://www.npmjs.com/package/file-saver) | 2.0.5 | `https://unpkg.com/file-saver@2.0.5/dist/FileSaver.min.js` |

Unmodified from upstream. To bump a version, re-download the file from the same unpkg URL pattern
with the new version number and overwrite it here — no build step involved.
