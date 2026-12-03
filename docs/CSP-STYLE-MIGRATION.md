# CSP `style-src` migration plan

Status: **planned, not started.** This document is the deliverable for
scorecard item 11. The mechanical conversion is deliberately *not* attempted
in a single pass — see "Why this is its own batch" below.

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

## Surface (measured 2026-12-03, canonical Server bundle)

Run `npm run audit:styles` (or `npm run audit:styles -- --json`) to regenerate.
Numbers are per bundle; the Doctor/Patient/Lab bundles are byte-identical mirrors
(guard-canonical), so the count is identical across all four.

| Category | Total | Static (literal) | Dynamic (interpolates) |
|---|---|---|---|
| Inline `style="…"` attributes | 2152 | 2063 | 89 |
| `<style>…</style>` blocks | 11 | — | — |
| Runtime `el.style.x = …` assignments | 384 | 247 | 137 |
| `setAttribute('style', …)` | 3 | — | — |
| `.style.setProperty(…)` | 3 | — | — |

The CSP blocker is the first two rows only: runtime `.style.x = …` assignments
are applied by JavaScript and are **not** subject to `style-src`, so they do not
have to move for CSP purposes. They are listed so the migration can fold them
into the same class-based pass if it is worth doing.

### Top inline style strings

The long tail is short. The top 15 patterns alone account for ~330 of the 2152
attributes; the rest are one-offs. The full ranked list is in the scanner output.

### Top files

The migration should be driven file-by-file using the scanner's `--top` output;
the heaviest files dominate the count.

## Why this is its own batch

1. **Scale.** ~2,063 static attributes + 11 blocks is a large mechanical edit
   touching every page bundle (`index-*`, `admin-*`, `patient-*`, `lab-*`,
   `blockchain-*`).
2. **Dynamic attributes (89).** These interpolate a value (`style="width:${w}px"`,
   `style="background:${col}22"`). They cannot become a single class; each needs
   either a CSS custom property set via JS, a data attribute + selector, or a
   small set of variant classes. That is design work, not search/replace.
3. **Runtime `.style` assignments (384).** Many set `display`/`color` based on
   state. Converting them to classes is optional for CSP but desirable for
   consistency; doing it in the same pass keeps the two lists from diverging.
4. **Dynamic `.style` assignments cannot all become classes.** Values computed at
   runtime (positions, sizes, colours from data) must stay as inline styles or
   move to CSS variables. A blanket conversion would break layout.
5. **Risk.** A mechanical rewrite of 2,000+ sites with no visual regression
   suite (the a11y/contrast checks do not cover layout) is high-risk. It needs
   its own review pass, ideally with before/after screenshots.

## Recommended approach

1. **Generate, don't hand-write.** Write a codemod that:
   - For each *static* `style="a:b;c:d"` attribute, looks up (or creates) a
     class name in a generated `veltruvia-inline.css` keyed by the exact style
     string, and replaces the attribute with `class="iv-<hash>"`.
   - Collapses duplicate style strings to one class (the top 15 patterns already
     repeat heavily, so the class count will be far below 2,063).
   - Leaves *dynamic* attributes untouched in pass 1.
2. **Handle dynamic attributes case-by-case** (89 sites): convert to CSS
   variables set via `el.style.setProperty('--x', value)` (runtime, CSP-safe) plus
   a class that consumes `var(--x)`, or to a data-attribute selector.
3. **Move the 11 `<style>` blocks** to `public/css/` files and `<link>` them.
   Check each block for selectors that depend on being in-document (none expected).
4. **Fold runtime assignments (optional).** Convert the 247 static ones to
   class toggles; keep the 137 dynamic ones as `style.x =` (CSP-safe already).
5. **Vendor.** `js/vendor/cornerstone` contributes 138 `.style.` accesses; leave
   it alone — it is third-party and already CSP-safe at runtime.
6. **Flip the config last.** Only after `npm run audit:styles` reports 0 inline
   attributes and 0 style blocks, remove `'unsafe-inline'` from `styleSrc` in
   `src/app.js` and from the CSP string in `electron/main-server.js`, and run
   `npm run pentest:http` to confirm the ZAP Medium is gone.

## Verification gate before flipping

- `npm run audit:styles` reports `inlineStyleAttributes.total == 0` and
  `styleBlocks == 0`.
- `npm run guard` clean (mirrors still byte-identical).
- `npm run check` and `npm test` green.
- Manual smoke of every page in both themes (light/dark) at desktop and phone
  width, since layout regression is the main risk and there is no visual suite.
- Re-run `npm run pentest:http` against the demo build; expect the
  `style-src 'unsafe-inline'` Medium to disappear.

## Out of scope for this batch

- No conversion is performed here. The scanner (`scripts/audit-inline-styles.mjs`)
  and this plan are the deliverable; the conversion is a separate, dedicated
  pass that needs its own review.
- No changes to `src/app.js` CSP, no new CSS files, no class renames.
- Third-party vendor code is untouched.
- No automated visual regression suite is added (that would be a separate,
  larger investment and is not justified by this item alone).
