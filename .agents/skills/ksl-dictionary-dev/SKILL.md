---
name: ksl-dictionary-dev
description: >-
  Guides development, maintenance, data updates, and bug fixes for the Cambodian
  Sign Language (CSL / KSL) Dictionary web application in d:\KSL. Use this skill
  when editing index.html, js/app.js, js/data.js, css/styles.css, or
  google-apps-script.gs, adding categories or signs, updating media/Google
  Sheets sync, or validating syntax on Windows without Node.js.
---

# Cambodian Sign Language (CSL) Dictionary Development Skill

This skill documents the architecture, invariants, data schemas, and validation workflow for the **Cambodian Sign Language (CSL / KSL) Dictionary** static web application.

## Project Structure

- [index.html](../../../index.html) — Main UI layout using Tailwind CSS CDN, Khmer/Latin typography (`font-khmer`, `font-latin`), Search & Alphabet Bar, Category Grid, Word Grid (`#dictionary-content`, `#word-grid`), 3-Column Detail/Edit Modal, and Add/Batch/Google Sheets Sync Modal.
- [css/styles.css](../../../css/styles.css) — Custom styles, modal layouts, badges, and animations.
- [js/data.js](../../../js/data.js) — Static dataset defining `CSL_CATEGORIES`, `CSL_KHMER_CONSONANTS`, and `CSL_DICTIONARY`.
- [js/app.js](../../../js/app.js) — Application state, DOM caching (`DOM`), filtering/rendering, Detail Modal & inline Edit Mode, `localStorage` persistence, URL normalizers, and Google Sheets sync.
- [google-apps-script.gs](../../../google-apps-script.gs) — Google Apps Script Web App (`doGet`) that reads a Google Sheet and serves JSON for the dictionary's live sync feature.

For full data schemas, category IDs, and Google Sheets column headers, see [references/schema.md](./references/schema.md).

---

## Core Invariants & Rules (Must Follow)

### 1. Static No-Build Architecture
- There is **no bundler, no npm, and no Node.js** in this environment. All HTML, CSS, and vanilla JS run directly in the browser.
- Keep all script loading order intact in `index.html` (`js/data.js` must load before `js/app.js`).

### 2. Word Grid Visibility & Filter State (`state.showWordGrid`)
- On initial page load, `state.showWordGrid` defaults to `false` (the word grid is hidden until a user searches, picks a category/consonant, or adds/edits a word).
- Whenever adding new words (`saveCustomWord`, `saveCustomWordsBatch`), importing JSON/Sheets, or saving edits (`saveModalChanges`):
  - Set `state.showWordGrid = true`.
  - When adding/importing new words, reset restrictive filters (`selectedCategory = 'all'`, `selectedConsonant = 'all'`, `searchQuery = ''`, `filterPopularOnly = false`, `filterFavoritesOnly = false`) so newly added cards are immediately visible at the front of the grid.
  - Always re-render `renderCategories()`, `renderAlphabetBar()`, and `renderWordGrid()`.

### 3. `localStorage` Quota Safety
- Users can upload local images/videos via `<input type="file">`, which converts files to Base64 Data URLs.
- **Always update in-memory `CSL_DICTIONARY` first** before writing to `localStorage` (`csl_custom_words` / `csl_modified_words`).
- Wrap `localStorage.setItem` in `try/catch` to handle `QuotaExceededError`. If quota is exceeded, strip large `data:video/` strings or `>500KB` data URLs from the persisted copy so the UI never crashes or aborts rendering.

### 4. Defensive Filtering & Rendering
- Custom, batch-imported, or Google Sheets words may lack optional fields (`tags`, `phonetic`, `description`, `consonant`).
- Always guard `getFilteredWords()` and `renderAutocomplete()` with `String(val || '')`, `Array.isArray(item.tags)`, and fallback `item.consonant || item.wordKh.charAt(0)`.
- Ensure `sanitizeCustomWord()` normalizes incoming words on both load (`loadCustomWords`) and save (`saveCustomWordsBatch`).

### 5. Media URL Normalization
- **Google Drive images:** Always pass through `normalizeDriveImageUrl()` so sharing links become `https://lh3.googleusercontent.com/d/<FILE_ID>`.
- **Google Drive videos:** Parsed via `getDriveVideoEmbedUrl()` to `/preview` iframe URLs.
- **YouTube videos:** Parsed via `getYouTubeEmbedUrl()` to `https://www.youtube-nocookie.com/embed/<VIDEO_ID>?...`.

### 6. Khmer UI Language & Encoding
- All user-facing labels, buttons, placeholders, toasts, and alerts must use natural **Khmer (ភាសាខ្មែរ)** (with optional English parentheticals where consistent with existing UI).
- Preserve UTF-8 encoding in all files.

---

## Validation Procedure

`node` and `git` are not installed on this Windows machine. After any edit to `index.html`, `js/app.js`, or `js/data.js`, run the PowerShell validation script:

```powershell
powershell -ExecutionPolicy Bypass -File ".agents\skills\ksl-dictionary-dev\scripts\validate_ksl.ps1"
```

Verify that:
1. `index.html` has balanced `<div>`, `<button>`, and `<section>` tags.
2. `js/app.js` and `js/data.js` have balanced `{}`, `()`, and `[]`.
3. Never pass raw Khmer Unicode characters in inline PowerShell commands; put any script logic in a `.ps1` file if needed.
