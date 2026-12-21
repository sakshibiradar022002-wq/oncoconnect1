"""Build Part 3 of the combined VELTRUVIA PDF: the Action Plan.

Run from the repo root through the combined builder:
    python3 report/build_all_in_one.py

The plan turns the two scores into a work list. Each step says what to do,
which file or command is the pointer, and what done looks like. It ends with
a one-page summary and a pointer index.

Part 3 is built by its own builder, with a page offset, and the internal links
point to pages inside Part 3. PyMuPDF shifts them when the pages are added.
"""

from build_app_guide_next_pages import (
    Guide,
    LIGHT,
    MUTED,
    NAVY,
    PALE,
    RULE,
    TEAL,
    TEXT,
    WHITE,
    W,
    register_fonts,
    wrap_text,
)

ACTION_TITLE = "VELTRUVIA Action Plan"
VERSION = "2.7.14"
DATE = "21 December 2026"

SECTIONS = [
    ("Start here", "What this plan is for, the two scores, and the order to do the steps."),
    ("Week 1 — deadline and no-cost items", "The lawyer email, the free code-signing certificate and the BAA requests."),
    ("Week 2–4 — people who take time", "The pentest, the signed risk analysis, the clinical data and the use policy."),
    ("Month 1–2 — clinic and hardware", "One pilot clinic, the real-device tests and the deploy."),
    ("Month 2–3 — money and infrastructure", "WAF, key in AWS KMS, warm standby, restore drill, DNS and certificate."),
    ("Only for the commercial score", "Support team, multi-tenant version, style cleanup, generated copies."),
    ("One-page summary", "Send these four messages first, then run the clinical export."),
    ("Pointer index", "Every file and command named in this plan, and what you do with it."),
]


# ----------------------------------------------------------------------
# Page furniture
# ----------------------------------------------------------------------

class Action(Guide):
    """Layout for Part 3: own cover, contents, header and footer."""

    def __init__(self, toc_pages=None, page_offset=0):
        super().__init__(toc_pages=toc_pages, page_offset=page_offset)
        self.set_title("VELTRUVIA Action Plan v2.7.14")
        self.set_author("VELTRUVIA")
        self.set_creator("report/build_action_plan.py")

    def header(self):
        if self.page_no() == 1:
            return
        self.set_font("DejaVu", "", 8)
        self.set_text_color(125, 130, 140)
        self.set_xy(10, 6)
        self.cell(95, 5, "VELTRUVIA Action Plan", align="L")
        self.cell(95, 5, "Version " + VERSION, align="R")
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
        self.cell(60, 5, DATE, align="R")


# ----------------------------------------------------------------------
# Cover and contents
# ----------------------------------------------------------------------

def cover(doc):
    doc.add_page()
    doc.set_fill_color(*NAVY)
    doc.rect(0, 0, 210, 130, style="F")
    doc.set_fill_color(*TEAL)
    doc.rect(0, 130, 210, 3, style="F")

    doc.set_xy(18, 20)
    doc.set_font("DejaVu", "", 8.6)
    doc.set_text_color(168, 180, 205)
    doc.cell(0, 5, "PART 3 OF 3   ·   ACTION PLAN")

    doc.set_xy(18, 34)
    doc.set_font("DejaVu", "B", 34)
    doc.set_text_color(*WHITE)
    doc.cell(0, 16, "VELTRUVIA")

    doc.set_xy(18, 53)
    doc.set_font("DejaVu", "B", 25)
    doc.cell(0, 12, "Action Plan")

    doc.set_xy(18, 76)
    doc.set_font("DejaVu", "", 11.5)
    doc.set_text_color(205, 218, 238)
    doc.cell(0, 7, "How to close every open item, step by step, with pointers")

    doc.set_xy(18, 92)
    doc.set_font("DejaVu", "B", 12)
    doc.set_text_color(*WHITE)
    doc.cell(0, 7, "Version " + VERSION)

    doc.set_xy(18, 101)
    doc.set_font("DejaVu", "", 10.5)
    doc.set_text_color(205, 218, 238)
    doc.cell(0, 7, DATE)

    doc.set_xy(18, 146)
    doc.set_font("DejaVu", "B", 13)
    doc.set_text_color(*NAVY)
    doc.cell(0, 8, "What is inside")

    items = [
        ("The steps, in order",
         "Week 1 to Month 3. Each step says what to do, which file or command is the "
         "pointer, and what done looks like."),
        ("Money and commercial items",
         "The infrastructure buys, and the items that raise the commercial score only."),
        ("Summary and pointer index",
         "One page to start today, and one table of every file and command named here."),
    ]
    y = 158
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
        y = doc.get_y() + 4.4

    doc.set_xy(18, 267)
    doc.set_font("DejaVu", "", 8.8)
    doc.set_text_color(*MUTED)
    doc.multi_cell(
        174, 4.8,
        "This plan gives filing steps, not legal or clinical advice. A lawyer signs "
        "the legal decisions. A pharmacist or clinician writes the clinical text.",
        align="L",
    )


def contents(doc):
    doc.add_page()
    doc.h1("Contents")
    doc.p(
        "The Action Plan is Part 3 of the combined VELTRUVIA document. The page numbers "
        "below are the page numbers of the whole file. Part 1 is the Build Report. "
        "Part 2 is the App Guide. Part 3 is this work list.",
        size=10.0,
    )
    doc.ln(2)
    for title, desc in SECTIONS:
        doc.toc_line(title, desc)


# ----------------------------------------------------------------------
# Helpers
# ----------------------------------------------------------------------

def _fields_height(doc, lines):
    doc.set_font("DejaVu", "", 9.7)
    total = 0
    for label, text in lines:
        total += len(wrap_text(doc, label + ": " + text, W - 3)) * 5.2 + 1.4
    return total


def _step(doc, num, title, lines):
    """One numbered step card: title bar and 'Label: text' rows."""
    doc.ensure(min(17 + _fields_height(doc, lines) + 8, 250))
    y0 = doc.get_y()
    doc.set_fill_color(*LIGHT)
    doc.rect(10, y0, W, 8.6, style="F")
    doc.set_fill_color(*TEAL)
    doc.rect(10, y0, 1.8, 8.6, style="F")
    doc.set_xy(14, y0 + 1.5)
    doc.set_font("DejaVu", "B", 10.6)
    doc.set_text_color(*TEAL)
    doc.cell(8, 5.6, "Step " + str(num))
    doc.set_xy(36, y0 + 1.6)
    doc.set_font("DejaVu", "B", 10.6)
    doc.set_text_color(*NAVY)
    doc.cell(W - 28, 5.4, title)
    doc.set_y(y0 + 10.2)
    doc.set_x(10)
    for label, text in lines:
        doc._field(label, text)
    doc.ln(2.2)


def _h2_after_table(doc, title, intro=None):
    doc.h2(title)
    if intro:
        doc.p(intro)


# ----------------------------------------------------------------------
# Sections
# ----------------------------------------------------------------------

def start_here(doc):
    doc.section(
        "Start here",
        "This part turns the two scores into a work list. Each step says what to do, "
        "where the file or command is, and what done looks like. Do the steps in order.",
    )

    doc.h2("The two scores")
    doc.table(
        ["Question", "Score", "Main reason"],
        [
            ("Can a clinic use it safely on a real patient?",
             "5.5 / 10",
             "Drug data is thin. No patient has used it. Most legal papers are missing. "
             "One server, no standby."),
            ("Can you sell and support it at scale?",
             "3 / 10",
             "One clinic per install. No signed papers or pentest. No pilot clinic. "
             "No support team."),
        ],
        [62, 24, 104],
        size=8.9,
        header_size=9.0,
    )

    doc.h2("The order")
    doc.bullet("Week 1", "Three items start now: the lawyer email, the SignPath application and the BAA requests. Two cost nothing.")
    doc.bullet("Week 2–4", "The pentest request, the signed risk analysis, the clinical data and the use policy.")
    doc.bullet("Month 1–2", "One pilot clinic, the real-device tests and the deploy.")
    doc.bullet("Month 2–3", "The buys: WAF, key in AWS KMS, warm standby, restore drill, DNS and certificate.")
    doc.bullet("Commercial only", "The last table. Do these only if you want to sell at scale.")

    doc.callout(
        "The HIPAA 60-day clock for the S8 exposure ends 2027-01-13. Send the counsel "
        "email first, today. Nothing else in this plan has a date that can cost you a "
        "legal deadline.",
        "The one deadline",
    )


def week_1(doc):
    doc.section(
        "Week 1 — deadline and no-cost items",
        "These three items have a clock or cost nothing. Send the messages this week.",
    )

    _step(doc, 1, "Send the lawyer the breach question (due 2027-01-13)", [
        ("What",
         "Ask a healthcare-privacy lawyer two questions. Decision A: which discovery "
         "date holds, because it sets the 60-day clock. Decision B: does a "
         "low-probability finding stand under HIPAA and India's DPDP Act."),
        ("Pointer",
         "reports/drafts/SEND-PACK.md section A has the email. Attach "
         "reports/S8-COUNSEL-BRIEF.md, reports/S8-DISCLOSURE-PACK.md and "
         "reports/SEPOLIA-DISCLOSURE-ASSESSMENT.md. Fill only your name, phone and email."),
        ("Done when",
         "A written answer to both questions exists. File it in clinic records and "
         "update COMPLIANCE-CHAIN.md."),
    ])

    _step(doc, 2, "Apply to SignPath for a free code-signing certificate", [
        ("What",
         "SignPath signs Windows installers free for open-source projects. The first "
         "choice is SignPath. If it stalls, use Certum (about 25 EUR a year)."),
        ("Pointer",
         "CERT-PATH.md and OWNER-ACTIONS.md A4. Put the certificate in two GitHub "
         "secrets: WINDOWS_PFX_BASE64 and WINDOWS_PFX_PASSWORD. Tag the next release "
         "and re-run the checksums, because the files change."),
        ("Done when",
         "A clean Windows PC installs the app and the publisher says VELTRUVIA, not "
         "Unknown publisher."),
    ])

    _step(doc, 3, "Send the four BAA requests", [
        ("What",
         "A BAA is the contract that makes a vendor responsible for patient data. One "
         "is signed: AWS, which holds the database. Cloudflare, Resend, Sentry and "
         "Twilio are open. The Gmail app password can never get a BAA."),
        ("Pointer",
         "reports/drafts/baa-request-email.md, one copy per vendor. Check the reply "
         "with the 8 clauses in BAA-TRACKER.md section 2. Turn Sentry off and keep "
         "Gmail mail off: both are free. Record the date, signer and PDF location in "
         "BAA-TRACKER.md section 1 and DATA-GOVERNANCE.md section 5."),
        ("Done when",
         "Every service that can see patient data has a signed BAA, or is off."),
    ])


def week_2_4(doc):
    doc.section(
        "Week 2–4 — people who take time",
        "These items need other people. Start them early, because quotes, reviews and "
        "pharmacist time run on their own clocks.",
    )

    _step(doc, 4, "Book a human penetration test", [
        ("What",
         "An expert tries to break in and writes down what worked. The ZAP scans are "
         "automatic tools, not an expert review."),
        ("Pointer",
         "reports/drafts/pentest-rfq-email.md to 2–3 firms. Scope: PENTEST-SCOPE.md. "
         "Give the demo host, test accounts for each role and /api/docs/openapi.json. "
         "Never real patient data. Lead time is 4–8 weeks."),
        ("Done when",
         "The report exists. Fix findings, book a retest, and write each finding in "
         "RISK-REGISTER.md with an owner and a date."),
    ])

    _step(doc, 5, "Get the risk analysis signed", [
        ("What",
         "The clinic's named security officer reads the risk register and signs the "
         "one-page risk analysis."),
        ("Pointer",
         "reports/RISK-ANALYSIS-SIGN-OFF.md. Attach RISK-REGISTER.md and "
         "HIPAA-CONTROLS.md. Keep the signed copy in clinic records, not in git."),
        ("Done when",
         "A signed copy with a date sits in clinic records."),
    ])

    _step(doc, 6, "Get the clinical data written (largest medical step)", [
        ("What",
         "Dose ranges exist for about 10 drugs. 31 of 201 supportive-care entries have "
         "no text. A pharmacist and a clinician write the rest. Do not fill them with "
         "placeholders."),
        ("Pointer",
         "Run npm run clinical:export. It writes contracts/dose-ranges-pharmacist.csv "
         "and contracts/supportive-care-blank.csv. Send the first to a pharmacist and "
         "the second to a clinician. Details: OWNER-ACTIONS.md C1 and C2."),
        ("Import",
         "Put the filled CSV back in contracts/ and run npm run clinical:import-dose. "
         "A bad row stops the import and writes nothing. For the 31 entries, type the "
         "text in VELTRUVIA Server/resources/app/src/db/drug-database.js and raise the "
         "test floor from 80% to 100%."),
        ("Done when",
         "Every drug on the clinic list has a range with a cited source, and all 201 "
         "entries have text."),
    ])

    _step(doc, 7, "Sign the decision-support use policy", [
        ("What",
         "The dose and interaction checks are advisory. A clinician signs every order. "
         "When the tool is silent, look the item up in the approved source."),
        ("Pointer",
         "reports/CDS-USE-POLICY.md. The clinic medical director signs it. Add it to "
         "staff induction and the yearly training record."),
        ("Done when",
         "A signed policy and a training list with names and dates exist."),
    ])


def month_1_2(doc):
    doc.section(
        "Month 1–2 — clinic and hardware",
        "The code is reviewed, not proven. These steps prove it in a real clinic and "
        "on real hardware.",
    )

    _step(doc, 8, "Run one pilot clinic", [
        ("What",
         "Demo data proves the code runs. It does not prove the clinic workflow fits. "
         "A pilot shows what breaks in real use before clinic #2 sees it."),
        ("Pointer",
         "PILOT-PREP.md: section 2 is the gate, section 5 the weekly plan, section 6 "
         "what to measure. Scope: 2–4 weeks, up to 10 patients, a named clinical lead, "
         "written stop criteria."),
        ("Done when",
         "A signed pilot report lists the dates, what broke and the fixes."),
    ])

    _step(doc, 9, "Test on real devices", [
        ("What",
         "No installer and no tablet app has been tested on real hardware yet. The "
         "update path and the alarm are reviewed, not seen."),
        ("Pointer",
         "OWNER-ACTIONS.md D1. On one clean Windows PC: install, log in, save a note, "
         "then update to the next release. On one Android tablet: install the Patient "
         "app, book an appointment, lock the tablet, check the alarm. Write each date "
         "and result in RELEASE-CHECKLIST.md."),
        ("Done when",
         "A dated record exists for install, update and alarm."),
    ])

    _step(doc, 10, "Deploy the current code", [
        ("What",
         "The running app must match the repository and this report."),
        ("Pointer",
         "On the server run: sudo ~/veltruvia-repo/scripts/vm-update-safe.sh. Then "
         "open /health?deep=1 and compare the version stamp with the release tag. "
         "Details: OWNER-ACTIONS.md E1."),
        ("Done when",
         "The live version stamp equals the commit, and the smoke run is green with a "
         "date."),
    ])


def month_2_3(doc):
    doc.section(
        "Month 2–3 — money and infrastructure",
        "These items need a purchase or account access. They make the system harder to "
        "attack and faster to recover. Do them in the order that helps the clinic most.",
    )

    doc.table(
        ["Item", "Pointer", "What to do"],
        [
            ("WAF in front of the server",
             "OWNER-ACTIONS.md A1",
             "A WAF filters bad web traffic before it reaches the server. Use a "
             "Cloudflare paid plan with a BAA, or AWS WAF. Turn the OWASP rule set to "
             "block mode. Watch the block log for one week."),
            ("Key in AWS KMS",
             "OWNER-ACTIONS.md A2",
             "Create the key in the server region. Wrap the key ring. Run "
             "scripts/reencrypt-phi.mjs once. Remove the old key from .env."),
            ("Warm standby server",
             "STANDBY-RUNBOOK.md; OWNER-ACTIONS.md A3",
             "Automatic snapshots are on. Add a second small server, copy the newest "
             "backup every hour, and practise the switch on a weekday."),
            ("Monthly restore drill",
             "OWNER-ACTIONS.md E4",
             "Restore the newest backup to a scratch folder, log in, read one patient, "
             "and write a dated line in the drill log."),
            ("DNS and certificate",
             "OWNER-ACTIONS.md E5",
             "Move DNS to a provider with an API. Force one renewal test. Add an "
             "expiry warning 14 days ahead."),
        ],
        [36, 54, 100],
        size=8.7,
        header_size=9.0,
    )

    doc.callout(
        "None of these block the pilot. They close the red flags a buyer's reviewer "
        "reads first: no WAF, the key on the same host, one server with no standby.",
        "Why these matter",
    )


def commercial(doc):
    doc.section(
        "Only for the commercial score",
        "These items do not raise the medical score. Do them only if you want to sell "
        "at scale, or when a buyer asks.",
    )

    doc.table(
        ["Item", "Pointer", "What it does"],
        [
            ("Support plan with staff and response times",
             "SUPPORT-POLICY.md",
             "Shows a buyer who answers at 2 a.m. and who owns each severity."),
            ("Multi-tenant version (v3.0)",
             "docs/ADR-001-tenancy.md; OWNER-ACTIONS.md F6",
             "Lets one service serve many clinics. It is months of work, not a setting. "
             "Today the rule is one clinic per install."),
            ("Inline-style cleanup",
             "docs/CSP-STYLE-MIGRATION.md; npm run audit:styles",
             "Clears the last scanner finding. Then tighten the security header. A "
             "dedicated pass, not a side change."),
            ("Generated client copies",
             "OWNER-ACTIONS.md F2",
             "One script builds the three client copies. No person copies a file by "
             "hand. The drift gate stays."),
        ],
        [46, 58, 86],
        size=8.7,
        header_size=9.0,
    )


def summary(doc):
    doc.section(
        "One-page summary",
        "If you do only a few things, do these. They start the clock-free items and "
        "the one item with a deadline.",
    )

    doc.h2("Send these four messages first")
    doc.bullet("1. Lawyer", "reports/drafts/SEND-PACK.md section A. Due 2027-01-13. Attach the S8 brief and the two evidence files.")
    doc.bullet("2. BAA", "reports/drafts/baa-request-email.md, one copy for each vendor. Start with Cloudflare and Resend.")
    doc.bullet("3. Pentest", "reports/drafts/pentest-rfq-email.md, to two or three security firms.")
    doc.bullet("4. SignPath", "The free code-signing application. Steps in CERT-PATH.md.")

    doc.h2("Then start the clinical review")
    doc.p(
        "Run npm run clinical:export. Send contracts/dose-ranges-pharmacist.csv to a "
        "pharmacist and contracts/supportive-care-blank.csv to a clinician. When the "
        "filled files come back, run npm run clinical:import-dose."
    )

    doc.h2("What moves each score")
    doc.table(
        ["Score", "What moves it", "Steps"],
        [
            ("Medical 5.5 to about 7",
             "A pilot clinic, signed BAAs, the S8 decision, and reviewed drug data.",
             "1, 3, 6, 8"),
            ("Commercial 3 and higher",
             "Signed installer, pentest, signed risk analysis, standby server, support "
             "team, multi-tenant version. This needs money and people.",
             "2, 4, 5, then the commercial table"),
        ],
        [38, 112, 40],
        size=8.9,
        header_size=9.0,
    )

    doc.callout(
        "Engineering is not the bottleneck. The code scores 8.5 of 10. The missing "
        "evidence, papers and people are what hold the other two scores down.",
        "The point",
    )


def pointer_index(doc):
    doc.section(
        "Pointer index",
        "Every file and command named in this plan, and what you do with it. All paths "
        "start at the repository root.",
    )

    rows = [
        ("reports/drafts/SEND-PACK.md",
         "Pre-filled emails for counsel, BAA, pentest and SignPath",
         "Copy, fill [YOU] and [CLINIC], send"),
        ("reports/drafts/baa-request-email.md",
         "The BAA request email",
         "Send one copy per vendor"),
        ("reports/drafts/pentest-rfq-email.md",
         "The pentest quote request",
         "Send to 2–3 security firms"),
        ("reports/S8-COUNSEL-BRIEF.md",
         "One-page brief for the lawyer",
         "Attach to the counsel email"),
        ("reports/S8-DISCLOSURE-PACK.md",
         "Notice templates and evidence",
         "Give to counsel"),
        ("reports/SEPOLIA-DISCLOSURE-ASSESSMENT.md",
         "The facts of the S8 exposure",
         "Give to counsel"),
        ("COMPLIANCE-CHAIN.md",
         "The four gates on one page",
         "Mark each gate closed with a date"),
        ("reports/RISK-ANALYSIS-SIGN-OFF.md",
         "One-page risk analysis to sign",
         "The clinic security officer signs"),
        ("RISK-REGISTER.md",
         "Every risk with evidence dates",
         "Attach; add new findings here"),
        ("HIPAA-CONTROLS.md",
         "Law-to-control crosswalk",
         "Attach to the risk analysis"),
        ("reports/CDS-USE-POLICY.md",
         "One-page decision-support policy",
         "The medical director signs"),
        ("CERT-PATH.md",
         "Code-signing steps and options",
         "Follow for SignPath or Certum"),
        ("BAA-TRACKER.md",
         "Vendor status and required clauses",
         "Check each BAA; update the row"),
        ("DATA-GOVERNANCE.md",
         "Subprocessors, retention, residency",
         "Update section 5 with each signed BAA"),
        ("PENTEST-SCOPE.md",
         "What the pentest covers",
         "Send to the firm"),
        ("OWNER-ACTIONS.md",
         "Full how-to for every open item",
         "Use for cost, who and proof"),
        ("PILOT-PREP.md",
         "Pilot gate, weekly plan, measures",
         "Follow for step 8"),
        ("RELEASE-CHECKLIST.md",
         "Release and device test record",
         "Write dated results"),
        ("STANDBY-RUNBOOK.md",
         "Switch-over to the standby server",
         "Practise the switch"),
        ("SUPPORT-POLICY.md",
         "Response times and recovery targets",
         "Reference for the support plan"),
        ("docs/ADR-001-tenancy.md",
         "One clinic per install decision",
         "Read before planning v3.0"),
        ("docs/CSP-STYLE-MIGRATION.md",
         "Plan to remove inline styles",
         "Follow for the header cleanup"),
        ("contracts/dose-ranges-pharmacist.csv",
         "Dose file for the pharmacist",
         "Send; import the filled file"),
        ("contracts/supportive-care-blank.csv",
         "The 31 blank entries for the clinician",
         "Send; type the text in the database"),
        ("VELTRUVIA Server/resources/app/src/db/drug-database.js",
         "Supportive-care text lives here",
         "Enter the 31 reviewed entries"),
        ("scripts/reencrypt-phi.mjs",
         "Re-encrypts records under a new key",
         "Run once after the KMS key is wrapped"),
        ("scripts/vm-update-safe.sh",
         "Safe update on the live server",
         "Run on the server to deploy"),
        ("npm run clinical:export",
         "Writes the two clinical CSV files",
         "Run here to start step 6"),
        ("npm run clinical:import-dose",
         "Imports the filled dose file",
         "Run after the pharmacist returns it"),
        ("npm run audit:styles",
         "Counts inline styles",
         "Run before the header cleanup"),
        ("/health?deep=1",
         "Server health and database check",
         "Check after each deploy"),
    ]
    doc.table(
        ["File or command", "What it is", "What you do with it"],
        rows,
        [75, 56, 59],
        size=8.2,
        header_size=8.8,
    )


def build(toc_pages=None, page_offset=0):
    doc = Action(toc_pages=toc_pages, page_offset=page_offset)
    register_fonts(doc)
    cover(doc)
    contents(doc)
    start_here(doc)
    week_1(doc)
    week_2_4(doc)
    month_1_2(doc)
    month_2_3(doc)
    commercial(doc)
    summary(doc)
    pointer_index(doc)
    return doc


if __name__ == "__main__":
    print("Build the combined PDF with: python3 report/build_all_in_one.py")
