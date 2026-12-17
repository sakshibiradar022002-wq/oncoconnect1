# CSP `style-src` migration plan

Status: **pass 1 done in the working tree (unreleased), 2026-12-17.** The
remaining passes are listed below. The CSP header is **not** changed yet:
`style-src` still carries `'unsafe-inline'`.

## Why this is tracked

`VELTRUVIA Server/resources/app/src/app.js` (helmet) and
`VELTRUVIA Server/resources/app/electron/main-server.js` both ship

```
style-src 'self' 'unsafe-inline'
```

ZAP flags this as its only Medium finding. The risk is cosmetic (a defaced-looking
page), not code execution: `script-src 'self'` + `script-src-attr 'none'` already
block script execution, and an inline style cannot run script. But clearing the
Medium requires removing `unsafe-inline`, which requires every inline style to
move out of markup.

## Progress

Run `npm run audit:styles` (or `npm run audit:styles -- --json`) to regenerate.
Numbers are per canonical bundle; Doctor/Patient/Lab are byte-identical mirrors.

| Category | 2026-12-03 | 2026-12-17 after pass 1 |
|---|---|---|
| Inline `style="…"` attributes | 2,152 | **1,710** |
| — static (literal) | 2,063 | **1,621** |
| — dynamic (interpolates) | 89 | 89 |
| `<style>…</style>` blocks | 11 | 11 |
| Runtime `el.style.x = …` | 384 | 394 |
| `setAttribute('style', …)` | 3 | 3 |
| `.style.setProperty(…)` | 3 | 3 |

The runtime `.style.x =` assignments are applied by JavaScript and are **not**
subject to `style-src`; they do not block the CSP change.

### Pass 1 — static attributes in HTML pages (done, working tree)

`scripts/codemod-inline-styles.mjs` converts each static `style="a:b;c:d"`
attribute on an HTML tag to a generated class `iv-<sha1 prefix>` in
`public/css/inline-styles.css` and adds the `<link>` to the page head. Identical
style strings share one class. `<script>` and `<style>` content is skipped.

| Page | Attributes converted |
|---|---|
| `index.html` | 298 |
| `patient.html` | 96 |
| `admin.html` | 47 |
| `download.html` | 22 |
| `lab.html` | 18 |
| `docs.html` | 1 |
| `verify.html` | 1 |
| **Total** | **483** attributes to **268** unique classes |

The generated CSS and the 7 pages were copied to the Doctor, Patient and Lab
bundles; `npm run guard` is clean. `tests/a11y.test.mjs` now loads each page's
local stylesheets into jsdom, because jsdom does not fetch external CSS and
hidden panels became visible to axe (32/32 pass after the fix). `node check.mjs`
passes. **The pages were not viewed in a browser after this change** — layout
is unverified by eye.

### Pass 2 — static attributes in JS template strings (next)

1,621 static attributes remain in page scripts (`index-2-record.js` 673,
`index-3-reports.js` ~595 before the "Not checked" edit, `patient-1-core.js`,
`lab-1-app.js`, and others). The same codemod can be extended from
`<tag …>` HTML matches to tag strings inside JS template literals, writing the
rules into the same `inline-styles.css`. Because the `<link>` is on every page
already, no new wiring is needed. Review the diff file by file.

### Pass 3 — dynamic attributes (89 sites)

These interpolate a value (`style="width:${w}px"`). Each needs a CSS custom
property set with JS (`el.style.setProperty('--x', value)` is CSP-safe) plus a
class, or a data-attribute selector. Design work, not search/replace.

### Pass 4 — `<style>` blocks (11)

Move to `public/css/` files and `<link>` them. Some blocks are inside JS
overlay/preview strings (`index-2-record.js`, `patient-1-core.js`,
`index-3-reports.js`, `js/ui.js`), where the injected document is written as a
string and needs its own `<link>` or a generated stylesheet reference.

### Pass 5 — flip the config last

Only after `npm run audit:styles` reports 0 inline attributes and 0 style
blocks, remove `'unsafe-inline'` from `styleSrc` in `src/app.js` and from the
CSP string in `electron/main-server.js`, then run `npm run pentest:http` to
confirm the ZAP Medium is gone.

## Verification gate before flipping

- `npm run audit:styles` reports `inlineStyleAttributes.total == 0` and
  `styleBlocks == 0`.
- `npm run guard` clean (mirrors still byte-identical).
- `npm run check` and `npm test` green (root 248/248 and bundle 42/42 at pass 1).
- Manual smoke of every page in both themes (light/dark) at desktop and phone
  width, since layout regression is the main risk and there is no visual suite.
- Re-run `npm run pentest:http` against the demo build; expect the
  `style-src 'unsafe-inline'` Medium to disappear.

## Out of scope for pass 1

- No change to the CSP header.
- Third-party vendor code (`js/vendor/cornerstone`) is untouched; its runtime
  style assignments are CSP-safe.
- No automated visual regression suite is added.
