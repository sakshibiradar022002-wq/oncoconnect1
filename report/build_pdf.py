#!/usr/bin/env python3
"""Build the VELTRUVIA report PDF from the markdown sections in report/.

Everything is laid out by hand: no markdown mode, no automatic page breaks in
the middle of a block. Every block measures itself first, asks for a page if it
does not fit, then draws.
"""
import glob
import os
import re

from fpdf import FPDF

INK = (17, 24, 39)
BODY = (40, 46, 58)
MUTED = (107, 114, 128)
ACCENT = (79, 70, 229)
ACCENT2 = (124, 58, 237)
RULE = (229, 231, 235)
TINT = (243, 244, 255)
CODEBG = (244, 244, 248)
ZEBRA = (247, 248, 252)

MARGIN = 20
PAGE_W = 210
CONTENT_W = PAGE_W - 2 * MARGIN
TOP = 20.5
BOTTOM = 272.0

BODY_SIZE = 9.6
BODY_LINE = 5.2
MONO_SIZE = 8.5
MONO_LINE = 4.3

INLINE_RE = re.compile(r"(`[^`]+`|\*\*[^*]+\*\*)")


def plain(text: str) -> str:
    return text.replace("`", "").replace("**", "")


class Doc(FPDF):
    def __init__(self, page_offset=0, total_pages=None):
        super().__init__(orientation="P", unit="mm", format="A4")
        self.page_offset = page_offset
        self.total_pages = total_pages
        self.set_margins(MARGIN, TOP, MARGIN)
        self.set_auto_page_break(False)
        self.add_font("DejaVu", "", "report/fonts/DejaVuSans.ttf")
        self.add_font("DejaVu", "B", "report/fonts/DejaVuSans-Bold.ttf")
        self.add_font("DejaVu", "I", "report/fonts/DejaVuSans.ttf")
        self.add_font("Mono", "", "report/fonts/DejaVuSansMono.ttf")
        self.section = ""
        self.toc_page = False
        self.alias_nb_pages()

    # ------------------------------------------------------------------ chrome
    def header(self):
        if self.page_no() == 1 or self.toc_page:
            return
        self.set_font("DejaVu", "", 7.4)
        self.set_text_color(*MUTED)
        self.set_y(9.5)
        self.set_x(MARGIN)
        self.cell(CONTENT_W * 0.55, 4, "VELTRUVIA — from HealthIO to v2.7.13", align="L")
        label = self.section
        if len(label) > 62:
            cut = label[:60].rsplit(" ", 1)[0]
            label = (cut or label[:60]) + "…"
        self.set_x(MARGIN + CONTENT_W * 0.55)
        self.cell(CONTENT_W * 0.45, 4, label, align="R")
        self.set_draw_color(*RULE)
        self.set_line_width(0.2)
        self.line(MARGIN, 15.5, PAGE_W - MARGIN, 15.5)

    def footer(self):
        if self.page_no() == 1 or self.toc_page:
            return
        self.set_y(-14)
        self.set_font("DejaVu", "", 7.4)
        self.set_text_color(*MUTED)
        self.set_x(MARGIN)
        self.cell(CONTENT_W / 2, 4, "16 December 2026  ·  build report", align="L")
        self.set_x(MARGIN + CONTENT_W / 2)
        total = self.total_pages if self.total_pages else "{nb}"
        self.cell(CONTENT_W / 2, 4, f"page {self.page_no() + self.page_offset} of {total}", align="R")

    def new_page(self):
        self.add_page()
        self.set_xy(MARGIN, TOP)

    def ensure(self, height: float):
        if self.get_y() + height > BOTTOM:
            self.new_page()

    # ------------------------------------------------------------------- fonts
    def use(self, style, size):
        if style == "M":
            self.set_font("Mono", "", size - 0.9)
        elif style == "B":
            self.set_font("DejaVu", "B", size)
        else:
            self.set_font("DejaVu", "", size)

    def width_of(self, text, style, size):
        self.use(style, size)
        return self.get_string_width(text)

    # ------------------------------------------------------- inline text model
    @staticmethod
    def inline_segments(text):
        """Split into (text, style) runs: style '' regular, 'B' bold, 'M' mono."""
        out = []
        for part in INLINE_RE.split(text):
            if not part:
                continue
            if len(part) > 1 and part.startswith("`") and part.endswith("`"):
                out.append((part[1:-1], "M"))
            elif len(part) > 4 and part.startswith("**") and part.endswith("**"):
                inner = part[2:-2].replace("`", "")
                out.append((inner, "B"))
            else:
                out.append((part, ""))
        return out

    def _items(self, text, size, default=""):
        """Flatten to items: (text, style, width, is_space)."""
        items = []
        for seg, style in self.inline_segments(text):
            style = style or default
            for part in re.split(r"(\s+)", seg):
                if not part:
                    continue
                if part.isspace():
                    items.append((" ", style, self.width_of(" ", style, size), True))
                else:
                    items.append((part, style, self.width_of(part, style, size), False))
        return items

    def wrap(self, text, width, size, default=""):
        """Greedy wrap honouring bold/code runs. Returns list of lines of items."""
        items = self._items(text, size, default)
        lines, cur, cur_w = [], [], 0.0

        def close(trim=True):
            nonlocal cur, cur_w
            if trim:
                while cur and cur[-1][3]:
                    cur_w -= cur[-1][2]
                    cur.pop()
            if cur:
                lines.append(cur)
            cur, cur_w = [], 0.0

        for text_, style, w, is_space in items:
            if is_space:
                if not cur:
                    continue
                cur.append((text_, style, w, True))
                cur_w += w
                continue
            if cur_w + w > width and any(not it[3] for it in cur):
                close()
            if w > width:
                # break an over-long token (hashes, URLs) by character
                piece = ""
                for ch in text_:
                    probe = piece + ch
                    if self.width_of(probe, style, size) > width and piece:
                        if cur:
                            close()
                        lines.append([(piece, style, self.width_of(piece, style, size), False)])
                        piece = ch
                    else:
                        piece = probe
                if piece:
                    w = self.width_of(piece, style, size)
                    cur.append((piece, style, w, False))
                    cur_w += w
                continue
            cur.append((text_, style, w, False))
            cur_w += w
        close()
        return lines

    def draw_line(self, line, x, y, line_h, size=BODY_SIZE, weight=""):
        cx = x
        for text_, style, w, _ in line:
            self.use(style or weight, size)
            self.set_xy(cx, y)
            self.cell(w, line_h, text_)
            cx += w

    def flow(self, text, x, width, size=BODY_SIZE, line_h=BODY_LINE,
             color=BODY, indent=0.0, gap_after=2.2, keep=2, weight=""):
        """Draw a wrapped paragraph. `indent` applies to continuation lines."""
        lines = self.wrap(text, width - indent, size, default=weight)
        if not lines:
            return
        self.ensure(line_h * min(keep, len(lines)))
        self.set_text_color(*color)
        for idx, line in enumerate(lines):
            y = self.get_y()
            if y + line_h > BOTTOM:
                self.new_page()
                y = self.get_y()
            self.set_text_color(*color)
            self.draw_line(line, x + (indent if idx else 0), y, line_h, size, weight)
            self.set_y(y + line_h)
        self.ln(gap_after)

    # ------------------------------------------------------------------ blocks
    def h1(self, text):
        text = plain(text)
        self.section = text
        lines = self.wrap(text, CONTENT_W, 19, default="B")
        need = len(lines) * 8.4 + 14
        if self.get_y() + need > BOTTOM - 28:
            self.new_page()
        else:
            self.ln(9)
        self.start_section(text, level=0)
        self.set_text_color(*INK)
        for line in lines:
            self.ensure(8.4)
            y = self.get_y()
            self.set_text_color(*INK)
            cx = MARGIN
            for text_, style, w, _ in line:
                self.set_font("DejaVu", "B", 19)
                self.set_xy(cx, y)
                self.cell(w, 8.4, text_)
                cx += w
            self.set_y(y + 8.4)
        y = self.get_y() + 1.6
        self.set_draw_color(*ACCENT)
        self.set_line_width(1.0)
        self.line(MARGIN, y, MARGIN + 26, y)
        self.set_line_width(0.2)
        self.set_y(y + 6.4)

    def h2(self, text):
        text = plain(text)
        self.ensure(24)
        self.ln(2.5)
        self.start_section(text, level=1)
        self.flow(text, MARGIN, CONTENT_W, size=12.4, line_h=6.0,
                  color=ACCENT2, gap_after=1.4, keep=1, weight="B")

    def h3(self, text):
        text = plain(text)
        self.ensure(18)
        self.ln(1.5)
        self.flow(text, MARGIN, CONTENT_W, size=10.2, line_h=5.4,
                  color=INK, gap_after=1.0, keep=1, weight="B")

    def para(self, text):
        self.flow(text, MARGIN, CONTENT_W)

    def bullet(self, text, num=None):
        self.ensure(11)
        marker = f"{num}." if num else "•"
        top = self.get_y()
        self.set_font("DejaVu", "B" if num else "", BODY_SIZE)
        self.set_text_color(*ACCENT)
        self.set_xy(MARGIN + 1.2, top)
        self.cell(5.6, BODY_LINE, marker)
        self.set_y(top)
        self.flow(text, MARGIN + 8.4, CONTENT_W - 8.4, indent=0.0,
                  gap_after=1.6, keep=2)

    def quote(self, text):
        lines = self.wrap(text, CONTENT_W - 9.2, 9.4)
        height = len(lines) * 5.2 + 4.4
        self.ensure(height + 2)
        top = self.get_y()
        self.set_fill_color(*TINT)
        self.rect(MARGIN, top, CONTENT_W, height, style="F")
        self.set_fill_color(*ACCENT)
        self.rect(MARGIN, top, 1.2, height, style="F")
        self.set_text_color(55, 48, 120)
        y = top + 2.2
        for line in lines:
            self.draw_line(line, MARGIN + 6.4, y, 5.2)
            y += 5.2
        self.set_y(top + height + 3.0)

    def code_block(self, lines):
        wrapped = []
        for raw in lines:
            if not raw:
                wrapped.append("")
                continue
            text = raw.replace("\t", "    ")
            self.use("M", MONO_SIZE)
            if self.get_string_width(text) <= CONTENT_W - 6:
                wrapped.append(text)
                continue
            piece = ""
            for ch in text:
                if self.get_string_width(piece + ch) > CONTENT_W - 6 and piece:
                    wrapped.append(piece)
                    piece = ch
                else:
                    piece += ch
            wrapped.append(piece)
        total = len(wrapped) * MONO_LINE + 3.2
        self.ensure(min(total, BOTTOM - TOP))
        top = self.get_y()
        self.set_fill_color(*CODEBG)
        self.rect(MARGIN, top, CONTENT_W, total, style="F")
        y = top + 1.6
        self.set_text_color(35, 40, 55)
        for text in wrapped:
            if y + MONO_LINE > BOTTOM:
                self.new_page()
                y = self.get_y()
            # Draw at the size the wrapper measured with (use() drops mono by
            # 0.9pt); drawing at MONO_SIZE here made long lines overrun the
            # right margin by ~9mm because it was measured smaller than drawn.
            self.use("M", MONO_SIZE)
            self.set_xy(MARGIN + 3, y)
            self.cell(CONTENT_W - 6, MONO_LINE, text)
            y += MONO_LINE
        self.set_y(top + total + 3.2)

    # ------------------------------------------------------------------ tables
    def md_table(self, rows):
        if not rows:
            return
        header, body = rows[0], rows[1:]
        ncol = len(header)

        weights = []
        for i in range(ncol):
            lens = [len(plain(r[i])) for r in rows if i < len(r)]
            avg = sum(lens) / max(1, len(lens))
            weights.append(max(8.0, min(avg, 80.0)) ** 0.62)
        total_w = sum(weights)
        widths = [CONTENT_W * w / total_w for w in weights]
        widths = [max(16.0, w) for w in widths]
        scale = CONTENT_W / sum(widths)
        widths = [w * scale for w in widths]

        pad_x, pad_y, line_h, size = 2.0, 1.4, 4.4, 8.1

        def cell_lines(text, w, head=False):
            return self.wrap(text, w - 2 * pad_x, size, default="B" if head else "")

        def row_height(cells, head=False):
            h = line_h
            for i, cell in enumerate(cells[:ncol]):
                lines = cell_lines(cell, widths[i], head)
                h = max(h, len(lines) * line_h)
            return h + 2 * pad_y

        def draw_row(cells, height, head=False, fill=None):
            y = self.get_y()
            if fill:
                self.set_fill_color(*fill)
                self.rect(MARGIN, y, CONTENT_W, height, style="F")
            if head:
                self.set_fill_color(*ACCENT)
                self.rect(MARGIN, y, CONTENT_W, height, style="F")
            x = MARGIN
            for i, w in enumerate(widths):
                text = cells[i] if i < len(cells) else ""
                if text:
                    lines = cell_lines(text, w, head)
                    ly = y + pad_y
                    for line in lines:
                        lx = x + pad_x
                        for piece, style, pw, _ in line:
                            if head:
                                self.set_font("DejaVu", "B", size)
                                self.set_text_color(255, 255, 255)
                            else:
                                self.use(style, size)
                                self.set_text_color(35, 40, 55)
                            self.set_xy(lx, ly)
                            self.cell(pw, line_h, piece)
                            lx += pw
                        ly += line_h
                x += w
            self.set_draw_color(*RULE)
            self.set_line_width(0.15)
            self.line(MARGIN, y + height, PAGE_W - MARGIN, y + height)
            self.set_line_width(0.2)
            self.set_y(y + height)

        hh = row_height(header, True)
        heights = [row_height(r) for r in body]
        safe_bottom = BOTTOM - 3

        def make_plan(start_y):
            plan, idx, y_cur = [], 0, start_y
            n = len(body)
            while idx < n:
                space = safe_bottom - y_cur - hh
                take, used = 0, 0.0
                while idx + take < n and used + heights[idx + take] <= space:
                    used += heights[idx + take]
                    take += 1
                if take == 0:
                    take = 1
                plan.append([idx, idx + take])
                idx += take
                y_cur = TOP
            # a table must never end with a 1 or 2 row tail
            if len(plan) > 1:
                tail = plan[-1][1] - plan[-1][0]
                if tail < 3:
                    need = 3 - tail
                    prev = plan[-2]
                    movable = min(need, (prev[1] - prev[0]) - 1)
                    if movable > 0:
                        prev[1] -= movable
                        plan[-1][0] -= movable
            return plan

        plan = make_plan(self.get_y())
        # do not open a split table with a stub of rows at the page foot
        if len(plan) > 1 and plan[0][1] - plan[0][0] < 4 and self.get_y() > TOP + 5:
            self.new_page()
            plan = make_plan(self.get_y())

        for chunk, (a, b) in enumerate(plan):
            if chunk:
                self.new_page()
            draw_row(header, hh, head=True)
            for k in range(a, b):
                draw_row(body[k], heights[k], fill=ZEBRA if k % 2 == 1 else None)
        self.set_y(self.get_y() + 4.0)


# --------------------------------------------------------------------- parsing
def parse_table_line(line):
    parts = re.split(r"(?<!\\)\|", line.strip())
    if parts and parts[0].strip() == "":
        parts = parts[1:]
    if parts and parts[-1].strip() == "":
        parts = parts[:-1]
    return [p.strip().replace("\\|", "|") for p in parts]


def render(pdf: Doc, path: str):
    with open(path, encoding="utf-8") as f:
        raw = f.read().split("\n")
    i = 0
    table_buf = []

    def flush_table():
        nonlocal table_buf
        if not table_buf:
            return
        rows = [r for r in table_buf
                if not all(re.fullmatch(r":?-{2,}:?", c or "-") for c in r)]
        pdf.md_table(rows)
        table_buf = []

    while i < len(raw):
        s = raw[i].strip()

        if s.startswith("```"):
            flush_table()
            i += 1
            block = []
            while i < len(raw) and not raw[i].strip().startswith("```"):
                block.append(raw[i].rstrip())
                i += 1
            i += 1
            pdf.code_block(block)
            continue

        if s.startswith("|"):
            table_buf.append(parse_table_line(s))
            i += 1
            continue
        flush_table()

        if not s:
            i += 1
            continue

        if s.startswith("# "):
            pdf.h1(s[2:].strip())
        elif s.startswith("## "):
            pdf.h2(s[3:].strip())
        elif s.startswith("### "):
            pdf.h3(s[4:].strip())
        elif s == "---":
            pdf.ensure(6)
            pdf.ln(1)
            pdf.set_draw_color(*RULE)
            pdf.line(MARGIN, pdf.get_y(), PAGE_W - MARGIN, pdf.get_y())
            pdf.ln(3)
        elif s.startswith("> "):
            pdf.quote(s[2:].strip())
        elif s.startswith("- "):
            pdf.bullet(s[2:].strip())
        elif re.match(r"^\d+\.\s", s):
            num = re.match(r"^(\d+)\.\s", s).group(1)
            pdf.bullet(re.sub(r"^\d+\.\s", "", s), num=num)
        else:
            pdf.para(s)
        i += 1
    flush_table()


# ----------------------------------------------------------------------- cover
def cover(pdf: Doc):
    pdf.add_page()
    pdf.set_fill_color(17, 20, 45)
    pdf.rect(0, 0, PAGE_W, 98, style="F")
    pdf.set_fill_color(*ACCENT2)
    pdf.rect(0, 98, PAGE_W, 2.4, style="F")

    pdf.set_text_color(168, 172, 205)
    pdf.set_font("DejaVu", "", 8.6)
    pdf.set_xy(MARGIN, 20)
    pdf.cell(0, 5, "PART 1 OF 3   ·   B U I L D   R E P O R T")

    pdf.set_text_color(255, 255, 255)
    pdf.set_font("DejaVu", "B", 38)
    pdf.set_xy(MARGIN, 31)
    pdf.cell(0, 15, "VELTRUVIA")

    pdf.set_font("DejaVu", "", 14.5)
    pdf.set_text_color(226, 228, 245)
    pdf.set_xy(MARGIN, 48)
    pdf.cell(0, 8, "From HealthIO to v2.7.13")

    pdf.set_font("DejaVu", "", 9.6)
    pdf.set_text_color(186, 190, 220)
    pdf.set_xy(MARGIN, 63)
    pdf.cell(0, 6, "Three months. Four apps. One encrypted backend.")
    pdf.set_xy(MARGIN, 69.5)
    pdf.cell(0, 6, "Every version, every system, every number I can defend.")

    pdf.set_draw_color(90, 95, 140)
    pdf.set_line_width(0.3)
    pdf.line(MARGIN, 80, MARGIN + 40, 80)
    pdf.set_line_width(0.2)

    pdf.set_font("DejaVu", "", 8.6)
    pdf.set_text_color(158, 163, 200)
    pdf.set_xy(MARGIN, 84)
    pdf.cell(0, 5, "16 December 2026   ·   v2.7.13   ·   351 commits   ·   live on VM")

    # at a glance
    pdf.set_text_color(*INK)
    pdf.set_font("DejaVu", "B", 11.5)
    pdf.set_xy(MARGIN, 114)
    pdf.cell(0, 6, "At a glance")

    stats = [
        ("235", "HTTP handlers, 29 routes"),
        ("19,359", "lines of server source"),
        ("360", "feature checks, four apps"),
        ("1,008", "audit events on Sepolia"),
        ("39.3 MB", "payload per app, down from 87.9"),
        ("8.5 · 5.5 · 3.0", "engineering · medical · commercial"),
    ]
    col_w = CONTENT_W / 3
    for idx, (big, small) in enumerate(stats):
        cx = MARGIN + (idx % 3) * col_w
        cy = 128 + (idx // 3) * 26
        pdf.set_xy(cx, cy)
        pdf.set_font("DejaVu", "B", 16)
        pdf.set_text_color(*ACCENT)
        pdf.cell(col_w - 5, 8, big)
        pdf.set_xy(cx, cy + 9)
        pdf.set_font("DejaVu", "", 7.9)
        pdf.set_text_color(*MUTED)
        pdf.multi_cell(col_w - 6, 4.2, small)

    # blurb
    pdf.set_xy(MARGIN, 192)
    pdf.set_font("DejaVu", "", 9.4)
    pdf.set_text_color(60, 66, 80)
    pdf.multi_cell(
        CONTENT_W - 16,
        5.3,
        "This is the full record, written the way I keep my own notes: what I built, in order, "
        "why each version exists, where every number came from, and what is still broken. "
        "Where something was not tested it says so. That rule is the reason the project got this far.",
    )

    pdf.set_draw_color(*RULE)
    pdf.line(MARGIN, 262, PAGE_W - MARGIN, 262)
    pdf.set_xy(MARGIN, 265)
    pdf.set_font("DejaVu", "", 7.8)
    pdf.set_text_color(*MUTED)
    pdf.cell(0, 5, "Repository: sakshibiradar022002-wq/oncoconnect1   ·   main   ·   v2.7.13 live on VM")

    # hand the contents its own page
    pdf.toc_page = True
    pdf.add_page()
    pdf.set_y(22)


# ------------------------------------------------------------------- contents
def toc_heading(pdf, continued=False):
    pdf.set_y(24)
    pdf.set_font("DejaVu", "B", 17 if not continued else 9)
    pdf.set_text_color(*(INK if not continued else MUTED))
    pdf.cell(0, 8, "Contents" if not continued else "Contents, continued")
    pdf.set_draw_color(*RULE)
    pdf.set_line_width(0.2)
    pdf.line(MARGIN, 36, PAGE_W - MARGIN, 36)
    pdf.set_y(42 if not continued else 40)


def toc_row(pdf, name, page, level):
    size = 10.0 if level == 0 else 9.0
    height = 6.4 if level == 0 else 5.4
    x = MARGIN + (0 if level == 0 else 8)
    right = PAGE_W - MARGIN
    pdf.set_font("DejaVu", "B" if level == 0 else "", size)
    pdf.set_text_color(*(ACCENT if level == 0 else (62, 68, 84)))
    label = name if len(name) <= 78 else name[:75] + "…"
    label_w = pdf.get_string_width(label)
    avail = right - x - 14 - label_w
    dots = ""
    if avail > 4:
        dot_w = pdf.get_string_width(".")
        dots = "." * max(0, int(avail / dot_w) - 1)
    y = pdf.get_y()
    pdf.set_xy(x, y)
    pdf.cell(label_w + 1, height, label)
    if dots:
        pdf.set_text_color(*RULE)
        pdf.set_font("DejaVu", "", size)
        pdf.cell(avail, height, dots, align="L")
    pdf.set_font("DejaVu", "B" if level == 0 else "", size)
    pdf.set_text_color(*(INK if level == 0 else MUTED))
    pdf.set_x(right - 12)
    pdf.cell(12, height, str(page + pdf.page_offset), align="R")
    pdf.link(x, y, right - x, height, pdf.add_link(page=page))
    pdf.set_y(y + height)


def render_toc(pdf: Doc, outline):
    pdf.toc_page = True
    toc_heading(pdf)
    first = True
    for sec in outline:
        if sec.level > 1:
            continue
        height = 6.4 if sec.level == 0 else 5.4
        if pdf.get_y() + height > BOTTOM - 2:
            pdf.add_page()
            pdf.toc_page = True
            toc_heading(pdf, continued=True)
        if sec.level == 0:
            pdf.ln(2.6 if not first else 0)
        pdf.set_font("DejaVu", "B", 10)
        toc_row(pdf, sec.name, sec.page_number, sec.level)
        first = False
    pdf.toc_page = False


def build_report(page_offset=0, total_pages=None):
    """Build the report into an FPDF object. Offsets make its TOC and footer
    show page numbers of the combined PDF (see report/build_all_in_one.py)."""
    pdf = Doc(page_offset=page_offset, total_pages=total_pages)
    pdf.set_title("VELTRUVIA — Build Report, HealthIO to v2.7.13")
    pdf.set_author("sakshibiradar022002-wq")
    pdf.set_subject("Full build history, systems inventory and open risks, v1.0.0 to v2.7.13")
    pdf.set_creator("build_pdf.py / fpdf2")
    pdf.set_keywords("VELTRUVIA, OncoConnect, HealthIO, release history, HIPAA, build report")
    cover(pdf)
    pdf.insert_toc_placeholder(render_toc, pages=3)
    pdf.toc_page = False
    for path in sorted(glob.glob("report/[0-9]*.md")):
        render(pdf, path)
    return pdf


def main():
    pdf = build_report()
    out = "VELTRUVIA-Build-Report-v2.7.7.pdf"
    pdf.output(out)
    print(out, os.path.getsize(out), "bytes", pdf.page_no(), "pages")


if __name__ == "__main__":
    main()
