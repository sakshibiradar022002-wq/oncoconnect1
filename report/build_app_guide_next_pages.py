"""Shared layout and closing sections for the VELTRUVIA App Guide.

The single guide is built by report/build_app_guide.py:

    python3 report/build_app_guide.py

Output: VELTRUVIA-App-Guide-v2.7.14.pdf
"""

import os

from fpdf import FPDF

W = 190
HERE = os.path.dirname(os.path.abspath(__file__))
FONT_DIR = "report/fonts" if os.path.isdir("report/fonts") else os.path.join(HERE, "fonts")

NAVY = (18, 42, 84)
TEAL = (0, 105, 120)
TEXT = (32, 34, 38)
MUTED = (95, 102, 112)
LIGHT = (236, 241, 248)
PALE = (247, 249, 252)
RULE = (198, 207, 220)
LINK = (0, 72, 160)
WHITE = (255, 255, 255)


def register_fonts(doc):
    doc.add_font("DejaVu", "", os.path.join(FONT_DIR, "DejaVuSans.ttf"))
    doc.add_font("DejaVu", "B", os.path.join(FONT_DIR, "DejaVuSans-Bold.ttf"))
    doc.add_font("DejaVu", "I", os.path.join(FONT_DIR, "DejaVuSans.ttf"))


def wrap_text(doc, text, width):
    """Split text into lines that fit in width (mm) at the current font.

    A word too long for one line (a long file path) is split by characters,
    so it never runs into the next table column.
    """
    words = str(text).split()
    lines = []
    cur = ""
    limit = width - 2.4
    for word in words:
        trial = word if not cur else cur + " " + word
        if doc.get_string_width(trial) <= limit:
            cur = trial
            continue
        if cur:
            lines.append(cur)
            cur = ""
        if doc.get_string_width(word) > limit:
            part = ""
            for ch in word:
                if not part or doc.get_string_width(part + ch) <= limit:
                    part += ch
                else:
                    lines.append(part)
                    part = ch
            cur = part
        else:
            cur = word
    if cur:
        lines.append(cur)
    return lines or [""]


class Guide(FPDF):
    """One FPDF class for every page of the guide, with a clean layout."""

    def __init__(self, toc_pages=None, page_offset=0):
        super().__init__(format="A4")
        self.toc_pages = toc_pages or {}
        self.page_offset = page_offset
        self.section_pages = []
        self.set_auto_page_break(auto=True, margin=16)
        self.set_margins(10, 10, 10)
        self.set_title("VELTRUVIA App Guide v2.7.14")
        self.set_author("VELTRUVIA")
        self.set_creator("VELTRUVIA report builder")

    # ---------- page furniture ----------

    def header(self):
        if self.page_no() == 1:
            return
        self.set_font("DejaVu", "", 8)
        self.set_text_color(125, 130, 140)
        self.set_xy(10, 6)
        self.cell(95, 5, "VELTRUVIA App Guide", align="L")
        self.cell(95, 5, "Version 2.7.14", align="R")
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
        self.cell(70, 5, f"Page {self.page_no() + self.page_offset}", align="C")
        self.cell(60, 5, "21 December 2026", align="R")

    def ensure(self, mm):
        if self.get_y() + mm > self.h - 18:
            self.add_page()

    # ---------- headings and text ----------

    def h1(self, text):
        self.ensure(16)
        self.set_x(10)
        self.set_font("DejaVu", "B", 22)
        self.set_text_color(*NAVY)
        self.cell(0, 11, text)
        self.ln(15)
        self.set_x(10)

    def section(self, title, intro=None):
        self.add_page()
        self.section_pages.append((title, self.page_no()))
        try:
            self.start_section(title)
        except Exception:
            pass
        y = self.get_y()
        self.set_fill_color(*NAVY)
        self.rect(10, y, W, 12.5, style="F")
        self.set_fill_color(*TEAL)
        self.rect(10, y + 12.5, W, 1.3, style="F")
        self.set_xy(13.5, y + 2.6)
        self.set_font("DejaVu", "B", 15)
        self.set_text_color(*WHITE)
        self.cell(W - 7, 7.5, title)
        self.set_y(y + 17.5)
        self.set_x(10)
        if intro:
            self.p(intro)

    def h2(self, text):
        self.ensure(18)
        self.ln(1.5)
        self.set_x(10)
        self.set_font("DejaVu", "B", 12.5)
        self.set_text_color(*TEAL)
        self.multi_cell(W, 6, text, align="L")
        self.set_x(10)
        self.set_draw_color(*RULE)
        self.set_line_width(0.25)
        self.line(10, self.get_y() + 0.6, 200, self.get_y() + 0.6)
        self.ln(3.2)

    def p(self, text, size=10.3):
        self.set_font("DejaVu", "", size)
        self.set_text_color(*TEXT)
        self.multi_cell(W, 5.6, text, align="L")
        self.set_x(10)
        self.ln(2)

    def note(self, text, size=9):
        self.set_font("DejaVu", "I", size)
        self.set_text_color(*MUTED)
        self.multi_cell(W, 5, text, align="L")
        self.set_x(10)
        self.ln(2)

    def _field(self, label, text, label_color=TEAL, size=9.7):
        self.set_x(10)
        self.set_font("DejaVu", "B", size)
        self.set_text_color(*label_color)
        self.write(5.2, label + ": ")
        self.set_font("DejaVu", "", size)
        self.set_text_color(*TEXT)
        self.write(5.2, text)
        self.ln(5.4)
        self.set_x(10)
        self.ln(0.7)

    def callout(self, text, title="Note", fill=(232, 244, 246), bar=TEAL):
        size = 9.6
        self.set_font("DejaVu", "", size)
        lines = wrap_text(self, text, W - 12)
        h = len(lines) * 4.9 + 7 + (5.4 if title else 0)
        self.ensure(h + 4)
        y = self.get_y()
        self.set_fill_color(*fill)
        self.rect(10, y, W, h, style="F")
        self.set_fill_color(*bar)
        self.rect(10, y, 1.8, h, style="F")
        self.set_xy(15, y + 2.4)
        if title:
            self.set_font("DejaVu", "B", 9.8)
            self.set_text_color(*bar)
            self.cell(W - 16, 5.2, title)
            self.ln(5.4)
            self.set_x(15)
        self.set_font("DejaVu", "", size)
        self.set_text_color(*TEXT)
        self.multi_cell(W - 12, 4.9, text, align="L")
        self.set_x(10)
        self.set_y(y + h + 3)

    def bullet(self, label, text):
        chars = len(label) + len(text)
        self.ensure(8 + (chars // 105) * 5.2)
        self.set_x(12)
        self.set_font("DejaVu", "B", 9.9)
        self.set_text_color(*NAVY)
        self.write(5.2, label + ": ")
        self.set_font("DejaVu", "", 9.9)
        self.set_text_color(*TEXT)
        self.write(5.2, text)
        self.ln(5.4)
        self.set_x(10)
        self.ln(0.8)

    # ---------- screen cards ----------

    def screen(self, num, title, caption, what, how, tip, image=None):
        chars = len(caption) + len(what) + len(how) + len(tip)
        need = 18 + (chars / 96.0) * 5.4
        has_img = bool(image and os.path.exists(image))
        img_w = img_h = 0.0
        if has_img:
            from PIL import Image
            iw, ih = Image.open(image).size
            img_w = min(120.0, 68.0 * iw / ih)
            img_h = img_w * ih / iw
            need += img_h + 6
        self.ensure(min(need, 250))

        x0 = 10
        y0 = self.get_y()
        self.set_fill_color(*LIGHT)
        self.rect(x0, y0, W, 8.6, style="F")
        self.set_fill_color(*TEAL)
        self.rect(x0, y0, 1.8, 8.6, style="F")
        self.set_xy(x0 + 3, y0 + 1.5)
        self.set_font("DejaVu", "B", 10.5)
        self.set_text_color(*TEAL)
        self.cell(9, 5.5, str(num))
        self.set_x(x0 + 12)
        self.set_font("DejaVu", "B", 10.8)
        self.set_text_color(*NAVY)
        self.cell(W - 14, 5.5, title)
        self.set_xy(x0, y0 + 10.2)

        self.set_font("DejaVu", "I", 9.3)
        self.set_text_color(*MUTED)
        self.multi_cell(W, 4.8, caption, align="L")
        self.set_x(x0)
        self.ln(1.4)

        if has_img:
            self.image(image, x=x0 + (W - img_w) / 2, y=self.get_y(), w=img_w, h=img_h)
            self.set_y(self.get_y() + img_h + 3.0)
            self.set_x(x0)

        self._field("What it is", what)
        self._field("How to use it", how)
        self._field("Tip", tip)
        self.ln(2.6)

    # ---------- links and tables ----------

    def link_item(self, name, url, note=None):
        chars = len(name) + len(note or "")
        self.ensure(11 + (chars // 105) * 4.6)
        self.set_x(10)
        self.set_font("DejaVu", "B", 9.6)
        self.set_text_color(*TEXT)
        self.cell(W, 5, name)
        self.ln(5)
        size = 9.2
        self.set_font("DejaVu", "", size)
        while self.get_string_width(url) > W - 1 and size > 6.2:
            size -= 0.3
            self.set_font("DejaVu", "", size)
        self.set_x(12)
        self.set_text_color(*LINK)
        self.multi_cell(W - 2, 4.8, url, align="L", link=url)
        self.set_x(10)
        if note:
            self.set_font("DejaVu", "I", 8.7)
            self.set_text_color(*MUTED)
            self.multi_cell(W - 2, 4.3, note, align="L")
            self.set_x(10)
        self.ln(1.8)

    def table(self, headers, rows, widths, size=9.0, header_size=9.0):
        def draw(cells, bold=False, fill=None, color=TEXT):
            self.set_font("DejaVu", "B" if bold else "", size if not bold else header_size)
            wrapped = [wrap_text(self, c, w) for c, w in zip(cells, widths)]
            n = max(len(lines) for lines in wrapped)
            h = n * 4.8 + 2.8
            self.ensure(h + 2)
            y = self.get_y()
            x = 10
            for i, lines in enumerate(wrapped):
                if fill:
                    self.set_fill_color(*fill)
                    self.rect(x, y, widths[i], h, style="F")
                self.set_draw_color(*RULE)
                self.set_line_width(0.15)
                self.rect(x, y, widths[i], h, style="D")
                self.set_font("DejaVu", "B" if bold else "", size if not bold else header_size)
                self.set_text_color(*color)
                for j, line in enumerate(lines):
                    self.set_xy(x + 1.5, y + 1.4 + j * 4.8)
                    self.cell(widths[i] - 2.6, 4.8, line)
                x += widths[i]
            self.set_y(y + h)
            self.set_x(10)

        self.ensure(20)
        draw(headers, bold=True, fill=NAVY, color=WHITE)
        for i, row in enumerate(rows):
            draw(row, fill=PALE if i % 2 == 0 else None)
        self.ln(3.5)
        self.set_x(10)

    # ---------- contents ----------

    def toc_line(self, title, desc=""):
        page = self.toc_pages.get(title, "")
        shown = page + self.page_offset if isinstance(page, int) else page
        y = self.get_y()
        link = self.add_link()
        if isinstance(page, int):
            self.set_link(link, page=page)
        self.set_font("DejaVu", "B", 11.5)
        self.set_text_color(*NAVY)
        self.set_xy(10, y)
        self.cell(155, 7, title, link=link)
        self.set_font("DejaVu", "B", 11)
        self.cell(35, 7, str(shown), align="R", link=link)
        self.ln(7)
        if desc:
            self.set_x(13)
            self.set_font("DejaVu", "", 9.0)
            self.set_text_color(*MUTED)
            self.cell(0, 5, desc)
            self.ln(6)
        self.set_x(10)


# ======================================================================
# Closing sections: links, next steps, outcomes, order, gates, glossary
# ======================================================================

BASE = "https://veltruvia.duckdns.org"


def add_links_page(doc):
    doc.section(
        "All links",
        "Links checked on 21 December 2026. Click a link, or copy the address "
        "into a browser. Each link has a short note that says what it is for.",
    )

    doc.h2("Live server and apps")
    doc.link_item(
        "Download page (all apps)",
        BASE + "/download.html",
        "Windows installers for Doctor, Patient and Lab, the Android files, and checksums.",
    )
    doc.link_item(
        "Patient app (phone or PC, web)",
        BASE + "/patient.html",
        "Opens the Patient app in a web browser.",
    )
    doc.link_item(
        "Lab app (PC or phone, web)",
        BASE + "/lab.html",
        "Opens the Lab app in a web browser.",
    )
    doc.link_item(
        "Admin console",
        BASE + "/admin.html",
        "Accounts, approvals, backups, audit search and system health.",
    )
    doc.link_item(
        "File check (checksums)",
        BASE + "/verify.html",
        "Checks a downloaded installer in your browser. The file is not uploaded.",
    )
    doc.link_item(
        "Audit chain explorer",
        BASE + "/blockchain.html",
        "Audit chain status and blocks. Metadata and hashes only.",
    )
    doc.link_item(
        "Documentation",
        BASE + "/docs.html",
        "Apps and roles, sign-in, sync, the API table and download checks.",
    )
    doc.link_item(
        "API reference (OpenAPI)",
        BASE + "/api/docs/openapi.json",
        "Machine-readable list of the API routes.",
    )
    doc.link_item(
        "Health check",
        BASE + "/health?deep=1",
        "Server status and database check. Checked on 21 December 2026: ok, version 2.7.14, audit chain valid.",
    )
    doc.link_item(
        "Source code (GitHub)",
        "https://github.com/sakshibiradar022002-wq/oncoconnect1",
        "Public repository. Check which repo is public before the SignPath application.",
    )
    doc.callout(
        "The Doctor app is installed on a Windows PC. A web browser on the main address "
        "is sent to the download page. Use the Patient and Lab web pages for browser access.",
        "Remember",
    )

    doc.h2("Counsel — the S8 decision (due 13 January 2027)")
    doc.link_item(
        "HHS breach notification rule",
        "https://www.hhs.gov/hipaa/for-professionals/breach-notification/index.html",
        "The 60-day clock and who must be told.",
    )
    doc.link_item(
        "45 CFR 164.410",
        "https://www.ecfr.gov/current/title-45/subtitle-A/subchapter-C/part-164/subpart-D/section-164.410",
        "Rule text for a business associate's breach notice.",
    )
    doc.link_item(
        "HHS business associates guidance",
        "https://www.hhs.gov/hipaa/for-professionals/privacy/guidance/business-associates/index.html",
        "What a BAA is and when one is needed.",
    )
    doc.link_item(
        "India DPDP Act (MeitY)",
        "https://www.meity.gov.in/",
        "India data protection law. It asks for notice without delay.",
    )
    doc.link_item(
        "India Code",
        "https://www.indiacode.nic.in/",
        "Text of Indian laws.",
    )

    doc.h2("Code signing — free first")
    doc.link_item(
        "SignPath Foundation",
        "https://signpath.org",
        "Free code signing for open-source projects. Apply here first.",
    )
    doc.link_item(
        "Certum",
        "https://certum.eu",
        "Fallback certificate (about 25 EUR a year) if SignPath stalls.",
    )

    doc.h2("BAA (the contract that makes a vendor responsible for patient data)")
    doc.link_item(
        "Cloudflare",
        "https://www.cloudflare.com/trust-hub/compliance/",
        "BAA for the Tunnel service. A paid plan is needed for a BAA.",
    )
    doc.link_item(
        "Resend",
        "https://resend.com/legal/baa",
        "BAA for email reminders and messages, if mail is on.",
    )
    doc.link_item(
        "Sentry",
        "https://sentry.io/legal/baa/",
        "Error reports. Keep it off for real patient data unless a BAA is signed.",
    )
    doc.link_item(
        "Twilio",
        "https://www.twilio.com/legal/baa",
        "SMS reminders, if switched on. Off by default.",
    )
    doc.link_item(
        "AWS",
        "https://aws.amazon.com/compliance/hipaa-compliance/",
        "Already signed on 27 September 2026. Covers the Lightsail server.",
    )

    doc.h2("Pentest")
    doc.link_item(
        "OWASP ZAP (free scan tool)",
        "https://www.zaproxy.org/",
        "Free scan tool for the owner's own baseline scan. Not a full pentest.",
    )
    doc.link_item(
        "Cobalt",
        "https://www.cobalt.io",
        "Pentest firm to ask for a quote.",
    )
    doc.link_item(
        "Bishop Fox",
        "https://www.bishopfox.com",
        "Pentest firm to ask for a quote.",
    )
    doc.link_item(
        "Free CISA scan (not a full pentest)",
        "mailto:vulnerability_info@cisa.dhs.gov",
        "Send an email to this address to ask for the free CISA scan.",
    )

    doc.callout(
        "The steps and the draft emails are in the files OWNER-ACTIONS.md and "
        "reports/drafts/SEND-PACK.md. This guide only lists the links.",
        "Where the details are",
    )


def _fields_height(fields, size=9.7):
    total = 0.0
    for label, text in fields:
        lines = max(1, -(-(len(label) + 2 + len(text)) // 86))
        total += lines * 5.4 + 1.1
    return total


def _task(doc, num, title, when, deadline, why, need, how, done, fallback=None):
    fields = [
        ("When", f"{when}. {deadline}"),
        ("Why it matters", why),
        ("What you need", need),
        ("How to do it", how),
        ("Done when", done),
    ]
    if fallback:
        fields.append(("If it stalls", fallback))
    doc.ensure(min(20 + _fields_height(fields) + (len(title) // 60) * 6, 250))
    y0 = doc.get_y()
    doc.set_fill_color(*LIGHT)
    doc.rect(10, y0, W, 9.5, style="F")
    doc.set_fill_color(*TEAL)
    doc.rect(10, y0, 1.8, 9.5, style="F")
    doc.set_xy(14, y0 + 1.8)
    doc.set_font("DejaVu", "B", 11)
    doc.set_text_color(*NAVY)
    doc.cell(10, 6, f"{num}.")
    doc.set_x(20)
    doc.multi_cell(W - 17, 5.8, title, align="L")
    doc.set_y(max(doc.get_y(), y0 + 11.5))
    doc.set_x(10)
    doc._field("When", f"{when}. {deadline}", label_color=NAVY, size=9.3)
    doc._field("Why it matters", why)
    doc._field("What you need", need)
    doc._field("How to do it", how)
    doc._field("Done when", done)
    if fallback:
        doc._field("If it stalls", fallback)
    doc.ln(2.4)


def add_next_steps_page(doc):
    doc.section(
        "What to do next",
        "Do these in this order. Item 1 is the only one with a legal date. "
        "Each item shows why it matters, what you need, how to do it and what "
        "done looks like.",
    )
    doc.callout(
        "If you have only one hour: do item 1 (counsel email) and item 2 (SignPath). "
        "Item 1 has a legal clock. Item 2 is free and removes the \"Unknown publisher\" "
        "warning that stops clinic installs. Then start the BAA emails (item 3).",
        "Short on time?",
    )

    _task(
        doc, 1,
        "Send the counsel email (the S8 decision).",
        "This week",
        "Deadline: 13 January 2027. This is the only legal date in this list.",
        "A data exposure must be judged by a lawyer. The date you knew sets the 60-day clock. "
        "The earliest discovery date puts that clock at 13 January 2027. The law also sets what "
        "you must tell patients and the authorities.",
        "The draft in reports/drafts/SEND-PACK.md, part A. The brief "
        "reports/S8-COUNSEL-BRIEF.md. The two files the brief names: "
        "reports/S8-DISCLOSURE-PACK.md and reports/SEPOLIA-DISCLOSURE-ASSESSMENT.md. "
        "The two questions: (A) which discovery date holds, and (B) does the low-probability "
        "finding stand.",
        "Send one email to a healthcare-privacy lawyer, or to your bar's referral service if "
        "you have none. Attach the brief. Ask the two questions. Ask for a short written answer "
        "this week. The review takes about one hour of lawyer time.",
        "Counsel answers both questions in writing. You file the signed memo in clinic records. "
        "You update COMPLIANCE-CHAIN.md and close S8.",
        "If you cannot find a lawyer in time, tell the owner at once. Do not write the legal "
        "answer yourself.",
    )

    _task(
        doc, 2,
        "Apply to SignPath Foundation (free code signing).",
        "This week",
        "No deadline. Review takes 1 to 4 weeks.",
        "A signed installer shows \"VELTRUVIA\" as the publisher. An unsigned one shows "
        "\"Unknown publisher\". Some clinics will not install an unsigned app, and Windows "
        "shows a warning.",
        "The answers in reports/drafts/SEND-PACK.md, part D. A public GitHub repository. "
        "The MIT licence in LICENSE.",
        "Check first which GitHub repo is public. Go to https://signpath.org and apply to the "
        "Foundation programme. Use the table of answers in part D. Name the public repository "
        "that is really public.",
        "The application is sent and you have a reference number. No code change is needed: "
        "the release workflow already signs when the two secrets exist.",
        "If the review stalls, use Certum (about 25 EUR a year) or SSL.com eSigner. Do not "
        "ship an unsigned installer to a new clinic.",
    )

    _task(
        doc, 3,
        "Send the BAA emails.",
        "This week",
        "AWS is already signed. Cloudflare and Resend first, then Sentry and Twilio.",
        "A BAA is a contract that makes a vendor responsible for patient data. Without a BAA, "
        "that service must stay off for real patient data.",
        "The draft in reports/drafts/SEND-PACK.md, part B. One email per vendor. Fill "
        "[YOU], [phone], [email] and the account ID. The signed AWS acceptance PDF.",
        "Send Cloudflare first, then Resend. Send Sentry and Twilio after. Keep Sentry off "
        "and keep the Gmail mail path off for real patient data. File the AWS acceptance PDF "
        "with the clinic records; that row is done.",
        "Each reply is recorded in BAA-TRACKER.md with the date, the signer and where the PDF "
        "is kept. The signed PDF stays in the clinic secure drive. Update DATA-GOVERNANCE.md "
        "section 5 on the same day.",
        "If a vendor will not sign, keep that service off for real patient data. For mail, "
        "use Resend or Google Workspace under its HIPAA terms.",
    )

    _task(
        doc, 4,
        "Ask two or three firms for a pentest quote.",
        "This month",
        "Lead time is 4 to 8 weeks. Nothing blocks it, so send it now.",
        "A third-party security test is a gate for clinic #2. The findings must be fixed and "
        "retested before clinic #2 starts. The wait is long, so the request goes out early.",
        "The draft in reports/drafts/SEND-PACK.md, part C. Attach PENTEST-SCOPE.md. The "
        "five questions in the draft: price, earliest start, signed-in testing, healthcare "
        "experience, and a sample report.",
        "Send to two or three of: Cobalt, Bishop Fox, Trustwave, HackerOne. Run OWASP ZAP "
        "yourself for a first baseline. Ask for a fixed-price quote and the earliest start.",
        "You have 2 to 3 quotes. You pick one firm and book the test. When the report "
        "arrives: fix the findings and book the retest within 14 days.",
        "If quotes are too high, ask for a smaller scope that still covers the signed-in "
        "roles and the API. Do not skip the retest.",
    )

    _task(
        doc, 5,
        "Send the two clinical files.",
        "This month",
        "175 dose rows have no pharmacist check. 31 supportive-care entries have no text.",
        "Some clinical text is not checked yet. Do not write medical text yourself. A "
        "pharmacist or clinician fills it and signs it.",
        "Run: npm run clinical:export. Files: contracts/dose-ranges-pharmacist.csv and "
        "contracts/supportive-care-blank.csv.",
        "Send the dose file to a pharmacist. Send the supportive-care file to a clinician. "
        "Ask each to fill it, sign it and return it. Keep the signed copies in clinic "
        "records.",
        "Both files come back signed. Put them in contracts/ and run: "
        "npm run clinical:import-dose. Bad rows stop the import; nothing is written. Restart "
        "the server. Ask the pharmacist to check 10 drugs in the app and sign. For the 31 "
        "supportive-care entries: enter the text in drug-database.js and raise the test floor "
        "to 100%.",
        "If a row is bad, fix the row in the CSV and run the import again. No partial data "
        "is kept.",
    )

    _task(
        doc, 6,
        "Get two clinic signatures.",
        "This month",
        "The clinic medical director and the clinic security officer sign.",
        "Each clinic signs that it accepts how the decision support is used, and that it has "
        "reviewed the risks. Without both papers, the clinic is not ready to start.",
        "reports/CDS-USE-POLICY.md (one page). reports/RISK-ANALYSIS-SIGN-OFF.md. The clinic "
        "medical director and the clinic security officer.",
        "Give the policy to the medical director to sign. Give the risk analysis to the "
        "security officer to sign. Keep the signed copies in clinic records. Do not commit "
        "them to the repo. Train the staff on the policy and record who was trained and when.",
        "The clinic holds a signed CDS use policy and a signed risk analysis, and the "
        "training record is complete.",
        "If a signer changes, get a new signature before the clinic starts.",
    )

    _task(
        doc, 7,
        "Test on a real PC and a real tablet.",
        "This month",
        "Not done yet. A code review is not a device test.",
        "The installer, the update and the appointment alarm must be seen on real hardware. "
        "No one has installed the apps on a real device yet.",
        "One clean Windows PC. One Android tablet. The current installers from the download "
        "page or the release page.",
        "Install the Windows installer on the clean PC. Log in, open a patient, and save a "
        "note. Install the next release over it. Check that the update prompt shows and the "
        "version changes. On the Android tablet, install the Patient APK. Book a visit two "
        "hours ahead. Check that the alarm rings.",
        "Each result is written with a date in RELEASE-CHECKLIST.md: install, update and "
        "alarm.",
        "If the update or the alarm fails, write it as a defect and fix it before the pilot.",
    )

    _task(
        doc, 8,
        "Start one pilot clinic.",
        "Next",
        "After the steps above. Clinic #1 can keep running on the live server.",
        "A small pilot shows what breaks in real use before clinic #2. It is the last gate "
        "on the list, and its defect list becomes the next release.",
        "One clinic with a named sponsor and a named clinical lead. The file PILOT-PREP.md. "
        "A written scope.",
        "Agree the scope in writing. Follow PILOT-PREP.md. Start small: 2 to 4 weeks, up to "
        "10 patients.",
        "The pilot ends. You write a pilot report. List what broke. That list becomes the "
        "next release.",
        "If a serious problem appears, stop the pilot and write it in the report.",
    )

    _task(
        doc, 9,
        "Optional upgrades when the owner is ready.",
        "When the owner is ready",
        "None of these block the pilot. They cost money or account work.",
        "These make the system safer and more reliable. Move them after the gates, in the "
        "order that helps the clinic most.",
        "Owner account access and, for some items, a purchase. The steps in OWNER-ACTIONS.md.",
        "Move the patient-data key to AWS KMS (OWNER-ACTIONS.md A2). Add a web firewall "
        "(WAF) and move DNS to Cloudflare (A1, E5). Ask licensed vendors for a live "
        "drug-interaction feed (A5); interactions stay static (live: false) until a licensed "
        "feed is bought. Add a warm standby server so a failure costs minutes, not hours (A3).",
        "Each change is written in OWNER-ACTIONS.md, and in RISK-REGISTER.md when it changes "
        "a risk.",
        "If a purchase waits, note the date and owner in OWNER-ACTIONS.md.",
    )


def _outcome(doc, title, lines):
    doc.ensure(min(16 + _fields_height(lines) + 8, 250))
    y0 = doc.get_y()
    doc.set_fill_color(*LIGHT)
    doc.rect(10, y0, W, 8.6, style="F")
    doc.set_fill_color(*TEAL)
    doc.rect(10, y0, 1.8, 8.6, style="F")
    doc.set_xy(14, y0 + 1.6)
    doc.set_font("DejaVu", "B", 10.6)
    doc.set_text_color(*NAVY)
    doc.cell(W - 6, 5.4, title)
    doc.set_y(y0 + 10.2)
    doc.set_x(10)
    for label, text in lines:
        doc._field(label, text)
    doc.ln(2.2)


def add_after_page(doc):
    doc.section(
        "What happens after",
        "Each item below shows what you get when the step above is done, what to record, "
        "and what to do if it goes wrong.",
    )

    _outcome(doc, "When counsel answers the S8 questions", [
        ("Result", "If the answer is \"reportable\": notify patients, HHS and the Data "
         "Protection Board. Start the clock from the date counsel picks. Use the letter "
         "template in reports/S8-DISCLOSURE-PACK.md. If the answer is \"not reportable\": "
         "file the signed memo in clinic records. In both cases: update COMPLIANCE-CHAIN.md "
         "and close S8."),
        ("Record", "The signed memo, the date and the decision (reportable or not) in "
         "clinic records."),
        ("If it goes wrong", "If the answer comes after 13 January 2027, tell counsel at "
         "once. The date you defend is the date counsel picks. Do not miss the deadline."),
    ])

    _outcome(doc, "When SignPath approves the certificate", [
        ("Result", "Put the certificate in two GitHub secrets: WINDOWS_PFX_BASE64 and "
         "WINDOWS_PFX_PASSWORD. Tag the next release. The workflow signs the installers with "
         "no code change. Windows then shows \"VELTRUVIA\" as the publisher, not \"Unknown "
         "publisher\". Regenerate the checksums, because the files change. The first "
         "downloads may still show a mild warning for days to weeks. This is normal."),
        ("Record", "Put the certificate in the two GitHub secrets. Note the approval date in "
         "CERT-PATH.md."),
        ("If it goes wrong", "If the review stalls, use Certum (about 25 EUR a year) or "
         "SSL.com eSigner. Do not ship an unsigned installer to a new clinic."),
    ])

    _outcome(doc, "When a BAA is signed", [
        ("Result", "Record the date, the signer and where the PDF is kept in "
         "BAA-TRACKER.md. Update DATA-GOVERNANCE.md section 5 on the same day. Keep the "
         "signed PDF in the clinic secure drive. Do not commit it."),
        ("Record", "The tracker row, the governance section and the PDF location."),
        ("If it goes wrong", "If a vendor will not sign: keep that service off for real "
         "patient data. For mail, use Resend or Google Workspace under its HIPAA terms. "
         "Never use the Gmail app password on real patient data."),
    ])

    _outcome(doc, "When the pentest report arrives", [
        ("Result", "Put every finding in RISK-REGISTER.md with an owner and a date. Fix the "
         "findings, then book the retest within 14 days. When the retest is clean or "
         "explained, mark the gate closed in COMPLIANCE-CHAIN.md. This report, plus a signed "
         "installer, is the gate for clinic #2."),
        ("Record", "The report file, the fix list with dates, and the retest letter."),
        ("If it goes wrong", "If a finding cannot be fixed in time, write why, who accepted "
         "it and the date in the risk register. Do not hide it."),
    ])

    _outcome(doc, "When the clinical files come back", [
        ("Result", "Put the filled files in contracts/ and run: "
         "npm run clinical:import-dose. Bad rows stop the import. Nothing is written. "
         "Restart the server. Ask the pharmacist to check 10 drugs in the app and sign. For "
         "the 31 supportive-care entries: enter the text in drug-database.js and raise the "
         "test floor to 100%."),
        ("Record", "The signed CSVs in contracts/, the import output, and the pharmacist's "
         "sign-off."),
        ("If it goes wrong", "If a row is bad, the import stops. Fix the row in the CSV and "
         "run the import again. No partial data is kept."),
    ])

    _outcome(doc, "When the clinic signs both papers", [
        ("Result", "The clinic holds a signed CDS use policy and a signed risk analysis. "
         "Train the staff on the policy. Record who was trained and when."),
        ("Record", "The two signed papers in clinic records, and the training list. Do not "
         "commit them to the repo."),
        ("If it goes wrong", "If a signer changes, get a new signature before the clinic "
         "starts."),
    ])

    _outcome(doc, "When the device tests pass", [
        ("Result", "RELEASE-CHECKLIST.md has a dated record for install, update and alarm. "
         "The software is tested on real hardware, not only in review."),
        ("Record", "Each date and result in RELEASE-CHECKLIST.md."),
        ("If it goes wrong", "If the update or the alarm fails, log it as a defect and fix "
         "it before the pilot."),
    ])

    _outcome(doc, "When the pilot ends", [
        ("Result", "Write a pilot report. List what broke. That list becomes the next "
         "release. Clinic #2 can start only when all seven gates in \"The seven gates "
         "before clinic #2\" are true."),
        ("Record", "The pilot report with dates, defects and the fixes planned."),
        ("If it goes wrong", "If a serious problem appears, stop the pilot and write it in "
         "the report."),
    ])


def add_order_page(doc):
    doc.section(
        "The order of events",
        "A plan on one page. Dates are targets, not promises. The \"Result\" column says "
        "what you have when that line is done.",
    )

    rows = [
        ("Today", "Send the counsel email, the SignPath application and the BAA emails",
         "You", "Three external items start"),
        ("Week 1-2", "Send pentest quote requests; send the two clinical files",
         "You", "Quotes and reviews start"),
        ("Week 1-4", "SignPath review", "SignPath", "Free certificate"),
        ("Week 1-4", "Fill the dose and supportive-care files", "Pharmacist, clinician",
         "Signed clinical text"),
        ("Week 1-4", "Windows PC and Android tablet tests", "You", "Dated test record"),
        ("Week 4-8", "Pentest runs and the report is written", "Security firm",
         "Findings list"),
        ("After the report", "Fix findings, retest, update the risk register", "You, firm",
         "Gate closed"),
        ("13 Jan 2027", "S8 decision from counsel is due", "Counsel", "Written decision"),
        ("Next", "Pilot clinic: 2 to 4 weeks, up to 10 patients", "You, clinic",
         "Pilot report"),
    ]
    doc.table(
        ["When", "What", "Who", "Result"],
        rows,
        [25, 81, 34, 50],
        size=8.8,
        header_size=9.0,
    )

    doc.callout(
        "Clinic #1 can keep running on the live server while these steps go on. "
        "Clinic #2 waits for all seven gates on the next page.",
        "While you wait",
    )


def add_gates_page(doc):
    doc.section(
        "The seven gates before clinic #2",
        "All seven must be true. Until then, clinic #2 stays on hold. Each gate has a "
        "proof, and each proof has a place where it is kept.",
    )

    rows = [
        ("1. Signed BAAs",
         "A signed BAA for every service that can see patient data, or the service is off.",
         "BAA-TRACKER.md; DATA-GOVERNANCE.md section 5"),
        ("2. Pentest",
         "A pentest report, and a retest that is clean or explained.",
         "RISK-REGISTER.md; COMPLIANCE-CHAIN.md"),
        ("3. Signed installer",
         "A signed installer, so Windows shows the VELTRUVIA name.",
         "CERT-PATH.md; the release assets"),
        ("4. Clinic papers",
         "A signed risk analysis and a signed CDS use policy for the clinic.",
         "Clinic records; reports/CDS-USE-POLICY.md; reports/RISK-ANALYSIS-SIGN-OFF.md"),
        ("5. S8 decision",
         "A written decision from counsel on the S8 questions.",
         "Clinic records; COMPLIANCE-CHAIN.md"),
        ("6. Clinical text",
         "Dose ranges and supportive-care text reviewed and signed by a pharmacist or "
         "clinician.",
         "contracts/; drug-database.js"),
        ("7. Pilot",
         "A short pilot run, with its defects written in a report.",
         "Pilot report; RELEASE-CHECKLIST.md"),
    ]
    doc.table(
        ["Gate", "What proves it", "Where it is recorded"],
        rows,
        [37, 83, 70],
        size=8.9,
        header_size=9.0,
    )

    doc.callout(
        "Until all seven are true, clinic #2 stays on hold. Clinic #1 can keep running on "
        "the live server.",
        "The rule",
    )

    doc.h2("What each gate stops")
    doc.bullet("BAAs", "Stop a vendor from touching patient data without a contract.")
    doc.bullet("Pentest", "Stops unknown security holes from reaching a second clinic.")
    doc.bullet("Signed installer", "Stops the \"Unknown publisher\" warning and refusal to install.")
    doc.bullet("Clinic papers", "Show that the clinic accepts the decision support policy and the risks.")
    doc.bullet("S8 decision", "Settles the legal duty from the Sepolia data exposure.")
    doc.bullet("Clinical text", "Makes sure a pharmacist or clinician checked the dose ranges and advice text.")
    doc.bullet("Pilot", "Shows what breaks in real use before the next clinic sees it.")


def add_glossary(doc):
    doc.section(
        "Plain-word list",
        "Short meanings for the words used in this guide.",
    )

    rows = [
        ("837P", "The standard file for a US health insurance claim. The Billing tab exports it."),
        ("API", "The machine address that apps use to talk to the server. The API reference lists every route."),
        ("BAA", "Business Associate Agreement. A contract that makes a vendor responsible for patient data."),
        ("CDS", "Clinical Decision Support. Advisory checks for drug interactions, allergies and dose. It never prescribes. A clinician signs every order."),
        ("Clinic #1, clinic #2", "Clinic #1 is the clinic on the live server now. Clinic #2 is the next clinic. It waits for the seven gates."),
        ("Code signing", "A certificate that proves the installer came from VELTRUVIA. Windows shows the publisher name instead of \"Unknown publisher\"."),
        ("Counsel", "A healthcare-privacy lawyer. Gives the written S8 decision."),
        ("DPDP Act", "India's Digital Personal Data Protection Act. It asks for notice without delay."),
        ("FHIR", "A standard way to share health records between systems."),
        ("HHS", "US Department of Health and Human Services. It receives breach notices under HIPAA."),
        ("HIPAA", "The US law that protects patient health information."),
        ("HL7", "A standard message format for labs and health systems."),
        ("KMS", "AWS Key Management Service. Keeps the patient-data key in a managed store."),
        ("MRN", "Medical Record Number. The clinic's number for a patient."),
        ("Pentest", "A third-party security test of the apps and the server."),
        ("PHI", "Protected Health Information. Data that can identify a patient and their health."),
        ("Pilot clinic", "A small first clinic run: 2 to 4 weeks, up to 10 patients."),
        ("S8", "The owner's label for the Sepolia audit-data exposure decision."),
        ("SignPath", "A free code-signing programme for open-source projects."),
        ("WAF", "Web Application Firewall. Filters bad web traffic before it reaches the server."),
    ]
    doc.table(["Word", "Meaning"], rows, [44, 146], size=9.0, header_size=9.2)


def add_next_pages(doc):
    add_links_page(doc)
    add_next_steps_page(doc)
    add_after_page(doc)
    add_order_page(doc)
    add_gates_page(doc)
    add_glossary(doc)


if __name__ == "__main__":
    print("Build the single guide with: python3 report/build_app_guide.py")
