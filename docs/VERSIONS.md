# Version labels

Two labels exist in this project and they are **not** interchangeable. This file is the
single place where they are mapped; `tests/version-labels.test.mjs` fails when they drift.

| Product version (`package.json`, `/health`, desktop updater) | Report edition (`VELTRUVIA-Build-Report-v*.pdf`) | Date | Commit |
|---|---|---|---|
| 2.7.14 | 2.7.7 | 2026-12-17 | — |
| 2.7.13 | 2.7.7 | 2026-12-16 | 436578e |
| 2.7.12 | 2.7.7 | 2026-12-15 | — |
| 2.7.11 | 2.7.7 | 2026-12-15 | — |
| 2.7.10 | 2.7.7 | 2026-12-15 | — |
| 2.7.9 | 2.7.7 | 2026-12-14 | — |
| 2.7.7 | 2.7.7 | 2026-12-11 | 12d41c8 |
| 2.7.5 | 2.7.2 | 2026-12-04 | dc2f8f0 |
| 2.7.2 | 2.7.2 | 2026-12-03 | 5912b6e |
| 7.0.4 | 2.7.14 | 2026-12-03 | af7ab96 |

## Rules

1. **Product version** is the shipped artefact version. It lives in six `package.json`
   files (`VELTRUVIA Server/Doctor/Patient/Lab/resources/app`, `mobile/patient`,
   `mobile/lab`) and is reported by `GET /health`. It must be identical in all six and
   must only move forward **along the `2.7.x` line**. The `7.0.x` numbers were ruled a
   mistake (see History), so `2.7.5` superseding the VM's live `7.0.3` is a correction,
   not a rollback.
2. **Report edition** is the document set. The `v2.7.x` numbers belong to the PDF series
   started in 2.7.0 and kept for continuity with documents already circulated; a new
   product release does not renumber them, and a new report does not bump the product.
3. When either changes, add a row above. The test requires the newest row to carry the
   current product version and an edition matching the newest report PDF on disk.

## History

- `7.0.2`–`7.0.4` — **mistaken product labels, not a planned line.** `7.0.3` was typed
  into the manifests, reports as `GET /health` on the VM, and was tagged and published
  with no installer assets; `7.0.4` reached the manifests at `af7ab96` but was never
  tagged. The `2.7.x` line is the correct one, so `2.7.5` is a correction of those
  labels rather than a version going backwards, and no `7.0.x` product version is to be
  shipped again.
- `2.7.0`, `2.7.1` — report editions published while the product was 7.0.2 / 7.0.3.
  Recorded here so the mismatch is documented rather than discovered by an auditor.
- `2.7.13` — Part 9 (pages 52–57) appended; product bumped to 7.0.4 for the same batch
  of work, because the delivered code changed.
- `2.7.14` — page 58 added (§9.16, the whole-system re-rating), and Part 9 regenerated in
  one pass so every page carries a single correct footer.
- `2.7.7` — **the edition that reconciles the labels.** Rebuilt from `report/` for product
  2.7.7: the 7.0.3 claim in the front matter is corrected to the record in this file, the
  numbers and Part 7 are re-measured, a new Part 4 chapter covers 2.7.2 → 2.7.7, the
  timeline gains those rows, and Appendix D is re-checked at 2.7.7. The edition number now
  follows the product again, so `2.7.13` and `2.7.14` are superseded documents from the
  `7.0.4` label and are not withdrawn.
