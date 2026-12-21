"""Build the single combined VELTRUVIA PDF: Build Report + App Guide.

Run from the repo root:
    python3 report/build_all_in_one.py

Output: VELTRUVIA-Build-Report-and-App-Guide-v2.7.14.pdf

The file is put together in this order:
  1. A combined cover and Contents pages (drawn here).
  2. Part 1: the Build Report, rebuilt from report/*.md. Its own cover, its own
     contents and its footer show the page numbers of this whole file.
  3. Part 2: the App Guide, rebuilt from report/build_app_guide.py. Its own cover,
     its own contents and its footer show the page numbers of this whole file.
  4. Part 3: the Action Plan, rebuilt from report/build_action_plan.py. Its own
     cover, its own contents and its footer show the page numbers of this whole file.
  5. PDF bookmarks for all three parts.

Each part is built by its own builder, with a page offset. The internal links
point to pages inside their own part; PyMuPDF shifts them when the pages are
added to this file.
"""

import pymupdf

from build_action_plan import SECTIONS as ACTION_SECTIONS
from build_action_plan import build as build_action
from build_app_guide import SECTIONS, build as build_guide
from build_app_guide_next_pages import (
    Guide,
    NAVY,
    MUTED,
    PALE,
    RULE,
    TEAL,
    TEXT,
    WHITE,
    register_fonts,
    wrap_text,
)
from build_pdf import build_report

OUT = "VELTRUVIA-Build-Report-and-App-Guide-v2.7.14.pdf"

REPORT_PART = "Part 1 — Build Report"
REPORT_LABEL = "v2.7.13  ·  16 December 2026"
GUIDE_PART = "Part 2 — App Guide"
GUIDE_LABEL = "v2.7.14  ·  21 December 2026"
ACTION_PART = "Part 3 — Action Plan"
ACTION_LABEL = "v2.7.14  ·  21 December 2026"

MM = 72.0 / 25.4


# ----------------------------------------------------------------------
# Combined cover and contents
# ----------------------------------------------------------------------

class Front(Guide):
    """Cover and master Contents for the combined PDF."""

    def __init__(self):
        super().__init__(toc_pages={}, page_offset=0)
        self.set_title("VELTRUVIA — Build Report & App Guide")
        self.set_author("sakshibiradar022002-wq")
        self.set_creator("report/build_all_in_one.py")
        self.links = []  # (front page index, (x0, y0, x1, y1) in mm, target page index)

    def header(self):
        if self.page_no() == 1:
            return
        self.set_font("DejaVu", "", 8)
        self.set_text_color(125, 130, 140)
        self.set_xy(10, 6)
        self.cell(95, 5, "VELTRUVIA — Build Report & App Guide", align="L")
        self.cell(95, 5, "21 December 2026", align="R")
        self.set_draw_color(*RULE)
        self.set_line_width(0.2)
        self.line(10, 12, 200, 12)
        self.set_y(16)
        self.set_x(10)

    def footer(self):
        if self.page_no() == 1:
            return
        self.set_y(-12)
        self.set_font("DejaVu", "", 8)
        self.set_text_color(125, 130, 140)
        self.cell(60, 5, "VELTRUVIA", align="L")
        self.cell(70, 5, f"Page {self.page_no()}", align="C")
        self.cell(60, 5, "21 December 2026", align="R")


def front_cover(doc, report_pages, guide_pages, action_pages, total):
    doc.add_page()
    doc.set_fill_color(*NAVY)
    doc.rect(0, 0, 210, 130, style="F")
    doc.set_fill_color(*TEAL)
    doc.rect(0, 130, 210, 3, style="F")

    doc.set_xy(18, 20)
    doc.set_font("DejaVu", "", 8.6)
    doc.set_text_color(168, 180, 205)
    doc.cell(0, 5, "ONE FILE   ·   THREE PARTS")

    doc.set_xy(18, 32)
    doc.set_font("DejaVu", "B", 34)
    doc.set_text_color(*WHITE)
    doc.cell(0, 16, "VELTRUVIA")

    doc.set_xy(18, 51)
    doc.set_font("DejaVu", "B", 24)
    doc.cell(0, 12, "Build Report, App Guide & Action Plan")

    doc.set_xy(18, 72)
    doc.set_font("DejaVu", "", 11.5)
    doc.set_text_color(205, 218, 238)
    doc.cell(0, 7, "Part 1: Build Report  ·  Part 2: App Guide  ·  Part 3: Action Plan")

    doc.set_xy(18, 88)
    doc.set_font("DejaVu", "B", 11)
    doc.set_text_color(*WHITE)
    doc.cell(0, 6, "Part 1  ·  Build Report  ·  v2.7.13  ·  16 December 2026")

    doc.set_xy(18, 96)
    doc.set_font("DejaVu", "", 10.5)
    doc.set_text_color(205, 218, 238)
    doc.cell(0, 6, "Part 2  ·  App Guide  ·  v2.7.14  ·  21 December 2026")

    doc.set_xy(18, 104)
    doc.set_font("DejaVu", "", 10.5)
    doc.set_text_color(205, 218, 238)
    doc.cell(0, 6, "Part 3  ·  Action Plan  ·  v2.7.14  ·  21 December 2026")

    doc.set_xy(18, 116)
    doc.set_font("DejaVu", "", 10.0)
    doc.set_text_color(205, 218, 238)
    doc.cell(0, 6, f"{total} pages  ·  checked 21 December 2026")

    doc.set_xy(18, 142)
    doc.set_font("DejaVu", "B", 13)
    doc.set_text_color(*NAVY)
    doc.cell(0, 8, "What is inside")

    items = [
        (f"Part 1 — Build Report ({report_pages} pages)",
         "The full record from HealthIO to v2.7.13: what was built, in order, why each "
         "version exists, every measured number, and what is still open."),
        (f"Part 2 — App Guide ({guide_pages} pages)",
         "The handbook for clinic staff: every Doctor screen, every patient record tab, the "
         "Patient app, the Lab app, the web pages, all links, the next steps and the seven "
         "gates before clinic #2."),
        (f"Part 3 — Action Plan ({action_pages} pages)",
         "How to close every open item, step by step, with pointers: the file or command "
         "for each step, what done looks like, a one-page summary and a pointer index."),
    ]
    y = 153
    for title, desc in items:
        doc.set_fill_color(*TEAL)
        doc.rect(18, y + 1.3, 2.2, 6.0, style="F")
        doc.set_xy(23, y)
        doc.set_font("DejaVu", "B", 10.5)
        doc.set_text_color(*NAVY)
        doc.cell(0, 6, title)
        doc.set_xy(23, y + 6)
        doc.set_font("DejaVu", "", 9.4)
        doc.set_text_color(*MUTED)
        doc.multi_cell(166, 4.8, desc, align="L")
        y = doc.get_y() + 4.6

    y += 2.0
    doc.set_xy(18, y)
    doc.set_font("DejaVu", "B", 11)
    doc.set_text_color(*NAVY)
    doc.cell(0, 6, "How to read it")
    doc.set_xy(18, y + 8)
    doc.set_font("DejaVu", "", 9.4)
    doc.set_text_color(*TEXT)
    doc.multi_cell(
        174, 4.9,
        "Each part keeps its own cover and its own contents. The Contents pages after this "
        "one link to all three parts. Page numbers in the footers and in every contents "
        "page are for this whole file, so a page number always takes you to the same page.",
        align="L",
    )
    y = doc.get_y() + 3.0

    doc.set_xy(18, y)
    doc.set_font("DejaVu", "", 8.8)
    doc.set_text_color(*MUTED)
    doc.multi_cell(
        174, 4.8,
        "Examples in the App Guide use demo data from a test server. Real clinics see their "
        "own patient data. Messages and symptom logs are not for emergencies. The Action "
        "Plan gives filing steps, not legal or clinical advice.",
        align="L",
    )


def front_entry(doc, title, page, desc="", size=10.6, title_w=160):
    """One clickable contents row: title, page number, optional note."""
    doc.set_font("DejaVu", "B", size)
    lines = wrap_text(doc, title, title_w)
    need = len(lines) * 5.6 + 3.2
    if desc:
        doc.set_font("DejaVu", "", 8.9)
        need += len(wrap_text(doc, desc, 172)) * 4.6 + 1.0
    doc.ensure(need + 2)

    x0, y0 = 10, doc.get_y()
    doc.set_xy(x0, y0)
    doc.set_font("DejaVu", "B", size)
    doc.set_text_color(*NAVY)
    doc.multi_cell(title_w, 5.6, title, align="L")
    y1 = doc.get_y()

    doc.set_xy(x0 + title_w + 2, y0)
    doc.set_font("DejaVu", "B", 10.2)
    doc.set_text_color(*NAVY)
    doc.cell(200 - (x0 + title_w + 2), 5.6, str(page), align="R")
    doc.set_y(y1)
    doc.set_x(10)

    doc.links.append((doc.page_no() - 1, (x0, y0, 200, y1), page - 1))

    if desc:
        doc.set_x(12)
        doc.set_font("DejaVu", "", 8.9)
        doc.set_text_color(*MUTED)
        doc.multi_cell(174, 4.6, desc, align="L")
        doc.set_x(10)
    doc.ln(1.6)
    doc.set_x(10)


def front_part(doc, title, page, label, note):
    """Part heading in the master Contents, clickable to the part cover."""
    doc.ensure(30)
    doc.ln(2.5)
    doc.set_x(10)
    y0 = doc.get_y()
    doc.set_fill_color(*PALE)
    doc.rect(10, y0, 190, 15.5, style="F")
    doc.set_fill_color(*TEAL)
    doc.rect(10, y0, 1.8, 15.5, style="F")
    doc.set_xy(14, y0 + 1.6)
    doc.set_font("DejaVu", "B", 12.4)
    doc.set_text_color(*NAVY)
    doc.cell(140, 6, title)
    doc.set_xy(14, y0 + 8.4)
    doc.set_font("DejaVu", "", 8.9)
    doc.set_text_color(*MUTED)
    doc.cell(150, 5, label)
    doc.set_xy(160, y0 + 1.6)
    doc.set_font("DejaVu", "B", 11.5)
    doc.set_text_color(*NAVY)
    doc.cell(36, 6, "page " + str(page), align="R")
    doc.links.append((doc.page_no() - 1, (10, y0, 200, y0 + 15.5), page - 1))
    doc.set_y(y0 + 15.5)
    doc.set_x(10)
    doc.ln(1.4)
    doc.set_font("DejaVu", "", 8.9)
    doc.set_text_color(*MUTED)
    doc.multi_cell(190, 4.6, note, align="L")
    doc.set_x(10)
    doc.ln(1.0)


def front_contents(doc, F, R, G, A, chapters, guide_sections, action_sections):
    doc.add_page()
    doc.set_x(10)
    doc.set_y(18)
    doc.set_font("DejaVu", "B", 22)
    doc.set_text_color(*NAVY)
    doc.cell(0, 11, "Contents")
    doc.ln(14)
    doc.set_x(10)
    doc.set_font("DejaVu", "", 10.0)
    doc.set_text_color(*TEXT)
    doc.multi_cell(
        190, 5.4,
        "This is one PDF with three parts. Part 1 is the Build Report. Part 2 is the App Guide. "
        "Part 3 is the Action Plan: every open item, in order, with pointers. The page numbers "
        "below are page numbers of this whole file. Each part keeps its own contents page, "
        "with every subsection.",
        align="L",
    )
    doc.set_x(10)

    # Part 1
    front_part(
        doc, "Part 1 — Build Report", F + 1,
        "v2.7.13  ·  16 December 2026  ·  " + str(R) + " pages",
        "The report has its own full contents on pages " + str(F + 2) + " to " + str(F + 4) +
        ". The chapters are listed here.",
    )
    for title, page in chapters:
        front_entry(doc, title, F + page)

    # Part 2
    front_part(
        doc, "Part 2 — App Guide", F + R + 1,
        "v2.7.14  ·  21 December 2026  ·  " + str(G) + " pages",
        "Start here for clinic staff: what the system is, who can see what, and what to do "
        "before you sign in.",
    )
    for title, _desc, rel_page in guide_sections:
        page = F + R + rel_page
        front_entry(doc, title, page, _desc)

    # Part 3
    front_part(
        doc, "Part 3 — Action Plan", F + R + G + 1,
        "v2.7.14  ·  21 December 2026  ·  " + str(A) + " pages",
        "How to raise the two scores: every open item from Week 1 to Month 3, with the file "
        "or command for each step and what done looks like.",
    )
    for title, _desc, rel_page in action_sections:
        page = F + R + G + rel_page
        front_entry(doc, title, page, _desc)


def build_front(F, R, G, A, chapters, guide_sections, action_sections):
    doc = Front()
    register_fonts(doc)
    front_cover(doc, R, G, A, F + R + G + A)
    front_contents(doc, F, R, G, A, chapters, guide_sections, action_sections)
    return doc


# ----------------------------------------------------------------------
# Assemble
# ----------------------------------------------------------------------

def main():
    # 1. Measure all three parts without an offset.
    guide0 = build_guide()
    G = guide0.page_no()
    guide_pages = dict(guide0.section_pages)
    guide_sections = [(title, desc, guide_pages[title]) for title, desc in SECTIONS]

    action0 = build_action()
    A = action0.page_no()
    action_pages = dict(action0.section_pages)
    action_sections = [(title, desc, action_pages[title]) for title, desc in ACTION_SECTIONS]

    report0 = build_report()
    R = report0.page_no()
    report_pdf = bytes(report0.output())
    report_toc = pymupdf.open("pdf", report_pdf).get_toc()
    chapters = [(title, page) for level, title, page in report_toc if level == 1]

    # 2. Build the front matter until its own page count is stable.
    F = 3
    for _ in range(6):
        front = build_front(F, R, G, A, chapters, guide_sections, action_sections)
        if front.page_no() == F:
            break
        F = front.page_no()
    if front.page_no() != F:
        raise SystemExit("front matter does not settle: " + str(front.page_no()) + " vs " + str(F))

    # 3. Rebuild all parts with the page numbers of the whole file.
    total = F + R + G + A
    report = build_report(page_offset=F, total_pages=total)
    if report.page_no() != R:
        raise SystemExit("report page count changed: " + str(report.page_no()) + " vs " + str(R))
    report_pdf = bytes(report.output())

    guide = build_guide(page_offset=F + R)
    if guide.page_no() != G:
        raise SystemExit("guide page count changed: " + str(guide.page_no()) + " vs " + str(G))
    pages = dict(guide.section_pages)
    guide = build_guide(toc_pages=pages, page_offset=F + R)
    if guide.page_no() != G:
        raise SystemExit("guide page count changed: " + str(guide.page_no()) + " vs " + str(G))
    guide_pdf = bytes(guide.output())
    guide_toc = pymupdf.open("pdf", guide_pdf).get_toc()

    action = build_action(page_offset=F + R + G)
    if action.page_no() != A:
        raise SystemExit("action page count changed: " + str(action.page_no()) + " vs " + str(A))
    pages = dict(action.section_pages)
    action = build_action(toc_pages=pages, page_offset=F + R + G)
    if action.page_no() != A:
        raise SystemExit("action page count changed: " + str(action.page_no()) + " vs " + str(A))
    action_pdf = bytes(action.output())
    action_toc = pymupdf.open("pdf", action_pdf).get_toc()

    # 4. Put the pages in one file. PyMuPDF shifts internal links of each part.
    out = pymupdf.open()
    out.insert_pdf(pymupdf.open("pdf", bytes(front.output())), links=True, annots=True)
    out.insert_pdf(pymupdf.open("pdf", report_pdf), links=True, annots=True)
    out.insert_pdf(pymupdf.open("pdf", guide_pdf), links=True, annots=True)
    out.insert_pdf(pymupdf.open("pdf", action_pdf), links=True, annots=True)
    if out.page_count != total:
        raise SystemExit("page count is " + str(out.page_count) + ", expected " + str(total))

    # 5. Links on the master Contents pages. The front pages sit at the start of the
    #    file, so the target page number is already the number in this file.
    for page_idx, (x0, y0, x1, y1), target in front.links:
        if not 0 <= target < total:
            raise SystemExit("bad contents link: " + str((page_idx, target)))
        out[page_idx].insert_link({
            "kind": pymupdf.LINK_GOTO,
            "from": pymupdf.Rect(x0 * MM, y0 * MM, x1 * MM, y1 * MM),
            "page": target,
            "to": pymupdf.Point(0, 0),
        })

    # 6. Bookmarks for all three parts.
    toc = [
        [1, "Cover", 1],
        [1, "Contents", 2],
        [1, "Part 1 — Build Report (v2.7.13, 16 December 2026)", F + 1],
    ]
    toc += [[level + 1, title, page + F] for level, title, page in report_toc if page + F <= total]
    toc += [[1, "Part 2 — App Guide (v2.7.14, 21 December 2026)", F + R + 1]]
    toc += [[level + 1, title, page + F + R] for level, title, page in guide_toc if page + F + R <= total]
    toc += [[1, "Part 3 — Action Plan (v2.7.14, 21 December 2026)", F + R + G + 1]]
    toc += [[level + 1, title, page + F + R + G] for level, title, page in action_toc if page + F + R + G <= total]
    out.set_toc(toc)

    out.set_metadata({
        "title": "VELTRUVIA — Build Report, App Guide & Action Plan (v2.7.13 · v2.7.14)",
        "author": "sakshibiradar022002-wq",
        "subject": "Build Report (HealthIO to v2.7.13), App Guide v2.7.14 and Action Plan v2.7.14, in one file",
        "keywords": "VELTRUVIA, OncoConnect, HealthIO, build report, app guide, action plan, HIPAA, release history",
        "creator": "report/build_all_in_one.py / fpdf2 + pymupdf",
        "producer": "fpdf2 + pymupdf",
    })

    out.save(OUT, garbage=3, deflate=True)
    out.close()
    print("done:", OUT, "pages:", total, "(front", F, "+ report", R, "+ guide", G, "+ action", A, ")")


if __name__ == "__main__":
    main()
