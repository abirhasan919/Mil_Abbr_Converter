# Military Abbreviation Converter

A static, browser-based converter designed for **GitHub Pages**. No server, build step, API key, database, npm installation, or paid hosting is required.

Original developer credit: **Capt Abir, Arty, 81 LC**. Original Apache 2.0 license retained.

## Publish from GitHub

1. Extract this ZIP on your computer.
2. Open your GitHub repository. Upload the **contents** of the extracted folder to the repository root, replacing the old `index.html`, `style.css`, and `script.js`. Also include the new `dictionary.js` and `converter.js`. Do not upload the ZIP itself or nest the entire folder one level down.
3. Commit the changes to `main` (or your chosen publishing branch).
4. Open **Settings → Pages**.
5. Under **Build and deployment**, set **Source → Deploy from a branch**.
6. Select **main** and **/(root)**, then **Save**.
7. Open the published URL shown in Pages settings. GitHub says publishing can take up to 10 minutes.

The included `.nojekyll` file skips Jekyll processing. If your file picker hides it, create an empty file named `.nojekyll` in the repository. All local assets use relative paths, so project URLs such as `https://USERNAME.github.io/REPOSITORY/` work without editing a base URL.

Official instructions: [Configure the publishing source](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site) and [Create a GitHub Pages site](https://docs.github.com/en/pages/getting-started-with-github-pages/creating-a-github-pages-site).

This package is prepared for publishing. It has not been pushed to or deployed from your GitHub account.

## Improvements in this version

- Input and output appear side by side on desktop and stack on mobile. The mobile conversion button is directly below the input.
- A clear direction selector, visible keyboard focus, labeled controls, status announcements, and Ctrl/Cmd + Enter conversion.
- Search prioritizes exact matches and limits visible results to 60 while reporting the full result count.
- Ambiguous abbreviations and conflicting full-form mappings stay unchanged until you choose an option. Every occurrence can be reviewed separately.
- All 3,008 distinct dictionary pairs are retained. The old object silently overwrote 25 full-form keys with differing values; see `DICTIONARY-NOTES.md`.
- A precomputed phrase index replaces repeated dictionary-wide regular-expression scans. Longest matches win; replacements do not cascade.
- Unmatched capitalization and whitespace remain untouched. The old automatic capitalization changed original text even when no dictionary match existed.
- Editing input or switching direction invalidates the result and disables stale exports.
- PDF, DOCX and OCR libraries load on demand. TXT, lookup, conversion, copy, Word export, and PDF printing do not require third-party JavaScript.
- PDF text extraction retains available line breaks and checks each page for scans. OCR reuses one worker per document and releases it when finished.
- File-size and text-length limits, persistent status messages, safe text rendering, clipboard fallback, and saved theme preference.

## Files

| File | Purpose |
| --- | --- |
| `index.html` | Interface and accessibility labels |
| `style.css` | Light/dark theme, responsive layout, print styling |
| `dictionary.js` | Editable source entries as `[full form, abbreviation]` pairs |
| `converter.js` | Search and conversion engine |
| `script.js` | Interface, import, review and export behavior |
| `.nojekyll` | Static GitHub Pages publishing |
| `DICTIONARY-NOTES.md` | Conflicting original dictionary entries for review |
| `tests/converter.test.cjs` | Conversion regression tests; not required to run the website |
| `LICENSE` | Original Apache 2.0 license |

To add an entry, append a pair in `dictionary.js`, keeping valid JavaScript array syntax. You do not need to modify the conversion code. Matching is case-insensitive. Case-only value variants are grouped; conflicting distinct values are offered as choices.

## Document support and limits

- TXT, PDF and DOCX import: up to **20 MB**.
- Text: up to **200,000 characters**. Oversized imports are rejected without replacing existing input.
- PDFs: up to **100 pages**. Password-protected PDFs must be unlocked first.
- Pages with fewer than 20 extracted characters are sent to OCR. English + Bangla recognition is attempted, with an explicit English-only fallback if Bangla language data cannot load. OCR is heuristic: mixed image/text pages can need manual checking.
- Layout, images, tables and original rich formatting are not reconstructed.
- TXT export preserves plain Unicode text. Word export is Word-compatible HTML in a `.doc` file, not native DOCX.
- PDF export uses the browser print dialog: select **Save as PDF**. This avoids the old PDF export's limited built-in font support. Installed browser/system fonts determine language rendering. Print headers and footers can be disabled in the print dialog.
- Core conversion and TXT import work with the local files once available. This is not an installable PWA and does not promise that a GitHub Pages reload will work offline.
- Optional PDF/DOCX/OCR tools require network access to their CDNs; OCR also downloads worker, WebAssembly and language resources. Use a current browser.

## Data and privacy

The original site attributes its dictionary to **JSSDM 2022**. That document was not supplied, so neither the original data nor the conflicting mappings have been independently verified. This update preserves the provided data and asks the user to resolve ambiguity; it does not infer meaning from context.

Text is processed in memory in the browser. The app does not send document contents to a server, save drafts, or run analytics. Only the theme preference is stored in local storage. Optional third-party code is fetched from CDNs, so those services receive normal download-request metadata. For a fully self-contained installation, a maintainer would need to vendor all optional tools, PDF fonts/maps, OCR worker, WebAssembly and language data.

## Optional dependencies

No dependencies are needed to load or run the main converter.

| Feature | Pinned dependency | Loading |
| --- | --- | --- |
| PDF import | PDF.js 4.10.38 | Dynamic module from jsDelivr, `isEvalSupported: false` |
| DOCX import | Mammoth 1.7.2 | Browser bundle from cdnjs; original version retained |
| Scanned-page OCR | Tesseract.js 5.1.1 | Browser bundle from jsDelivr; English/Bangla data downloaded as needed |
| PDF export | Browser print | No third-party dependency |

Maintainer references: [PDF.js examples](https://mozilla.github.io/pdf.js/examples/), [Tesseract.js](https://github.com/naptha/tesseract.js), [Mammoth](https://github.com/mwilliamson/mammoth.js). Dependency versions are explicit for reproducibility; this is not a claim that they are the newest releases.

## Verification

Run the optional tests using Node.js 20 or newer:

```sh
node --test tests/converter.test.cjs
```

All **16 conversion regression tests** passed, including validation that all 3,008 original distinct pairs remain reachable, longest-phrase matching, normal-word protection, Unicode boundaries, ambiguity review, formatting preservation and long input. JavaScript syntax and local asset references were also checked.

Browser rendering, live CDN document import/OCR, clipboard permissions, and print dialogs have **not** been tested end to end in this environment. After publishing, check a sample TXT, selectable PDF, scanned PDF and DOCX on your target desktop/mobile browsers. The source dictionary still needs domain review.
