#!/usr/bin/env python3
"""Append Appendix D (the per-app feature inventory) to the published build report.

The base PDF is left byte-for-byte intact — pages 1..53 are the published
v7.0.3 edition. This renders report/13-features.md in the same house style
(reusing report/build_pdf.py's own layout code), then appends the resulting
pages with pypdf.

Run: python3 reports/build-appendix-d.py
"""
import os
import sys
from pathlib import Path

from pypdf import PdfReader, PdfWriter

ROOT = Path(__file__).resolve().parent.parent
os.chdir(ROOT)  # build_pdf's Doc() loads fonts by relative path
sys.path.insert(0, str(ROOT / "report"))

import build_pdf as bp  # noqa: E402  (layout engine shared with the report)

BASE = ROOT / "VELTRUVIA-Build-Report-v7.0.3.pdf"
OUT = ROOT / "VELTRUVIA-Build-Report-v7.0.3-appendix-d.pdf"
SOURCE = ROOT / "report" / "13-features.md"
EDITION = "v7.0.3"
FOOT_DATE = "6 December 2026"


class Appendix(bp.Doc):
    """The report's own page chrome, numbered from where the base PDF ends."""

    def __init__(self, base_pages: int, total_pages: int):
        self.base_pages = base_pages
        self.total_pages = total_pages
        super().__init__()

    def header(self):
        self.set_font("DejaVu", "", 7.4)
        self.set_text_color(*bp.MUTED)
        self.set_y(9.5)
        self.set_x(bp.MARGIN)
        self.cell(bp.CONTENT_W * 0.55, 4, f"VELTRUVIA — from HealthIO to {EDITION}", align="L")
        label = self.section
        if len(label) > 62:
            cut = label[:60].rsplit(" ", 1)[0]
            label = (cut or label[:60]) + "…"
        self.set_x(bp.MARGIN + bp.CONTENT_W * 0.55)
        self.cell(bp.CONTENT_W * 0.45, 4, label, align="R")
        self.set_draw_color(*bp.RULE)
        self.set_line_width(0.2)
        self.line(bp.MARGIN, 15.5, bp.PAGE_W - bp.MARGIN, 15.5)

    def footer(self):
        self.set_y(-14)
        self.set_font("DejaVu", "", 7.4)
        self.set_text_color(*bp.MUTED)
        self.set_x(bp.MARGIN)
        self.cell(bp.CONTENT_W / 2, 4, f"{FOOT_DATE}  ·  build report", align="L")
        self.set_x(bp.MARGIN + bp.CONTENT_W / 2)
        number = self.page_no() + self.base_pages
        self.cell(bp.CONTENT_W / 2, 4, f"page {number} of {self.total_pages}", align="R")


def render_appendix(base_pages: int, total_pages: int, out: Path):
    pdf = Appendix(base_pages, total_pages)
    pdf.add_page()
    pdf.set_y(bp.TOP)
    bp.render(pdf, str(SOURCE))
    pdf.output(str(out))
    return pdf.page_no()


def main():
    if not BASE.exists():
        sys.exit(f"base report not found: {BASE}")
    base_pages = len(PdfReader(str(BASE)).pages)

    scratch = ROOT / "reports" / ".appendix-d-scratch.pdf"
    count = render_appendix(base_pages, 0, scratch)      # pass 1: count pages
    render_appendix(base_pages, base_pages + count, scratch)  # pass 2: real totals

    writer = PdfWriter()
    writer.append(str(BASE))
    writer.append(str(scratch))
    writer.add_metadata({
        "/Title": f"VELTRUVIA — Build Report, HealthIO to {EDITION} (with Appendix D)",
        "/Subject": "Full build history, systems inventory, per-app feature inventory and open risks",
        "/Author": "sakshibiradar022002-wq",
    })
    with open(OUT, "wb") as fh:
        writer.write(fh)
    scratch.unlink(missing_ok=True)
    print(f"{OUT.name}: {base_pages} base + {count} appendix = {base_pages + count} pages, "
          f"{OUT.stat().st_size} bytes")


if __name__ == "__main__":
    main()
