"""Build the VELTRUVIA App Guide pages.

Run from the repo root:
    python3 report/build_all_in_one.py     (single PDF: Build Report + App Guide)
    python3 report/build_app_guide.py      (App Guide alone: VELTRUVIA-App-Guide-v2.7.14.pdf)

In the combined PDF this is Part 2. The page numbers on its Contents page are
set to the pages of the whole file by page_offset.

If a screenshots/ folder exists with the named PNG files, the guide adds each
screen image above its entry. Without the folder, the guide still builds from
the text.
"""

from build_app_guide_next_pages import (
    BASE,
    Guide,
    NAVY,
    MUTED,
    TEAL,
    WHITE,
    add_next_pages,
    register_fonts,
)

TITLE = "VELTRUVIA App Guide"
VERSION = "2.7.14"
DATE = "21 December 2026"

SECTIONS = [
    ("Start here", "What the system is, who can see what, and what to do before you sign in."),
    ("Doctor app", "The 17 Doctor screens: sign-in, patients, appointments, labs, prescribing, billing, reports and settings."),
    ("Patient record tabs", "The 15 tabs inside one patient record, from identity to appointments."),
    ("Patient app", "The 8 Patient screens: symptoms, treatment, visits, messages, appointments, prescriptions and profile."),
    ("Lab app", "The 6 Lab screens: dashboard, tasks, result upload, history and settings."),
    ("Web pages", "The browser pages: download, docs, admin console, file check, audit chain and health check."),
    ("Notes", "Demo data, empty screens and link check date."),
    ("All links", "Live server, counsel, code signing, BAA and pentest links. Checked on 21 December 2026."),
    ("What to do next", "The 9 steps in order, with why, what you need and what done looks like."),
    ("What happens after", "What you get when each step is done, what to record, and what to do if it goes wrong."),
    ("The order of events", "The plan on one page with dates, owners and results."),
    ("The seven gates before clinic #2", "What must be true before clinic #2 starts, and where each proof is kept."),
    ("Plain-word list", "Short meanings for the words used in this guide."),
]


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
    doc.cell(0, 5, "PART 2 OF 3   ·   APP GUIDE")

    doc.set_xy(18, 34)
    doc.set_font("DejaVu", "B", 34)
    doc.set_text_color(*WHITE)
    doc.cell(0, 16, "VELTRUVIA")

    doc.set_xy(18, 53)
    doc.set_font("DejaVu", "B", 25)
    doc.cell(0, 12, "App Guide")

    doc.set_xy(18, 76)
    doc.set_font("DejaVu", "", 11.5)
    doc.set_text_color(205, 218, 238)
    doc.cell(0, 7, "Doctor app  ·  Patient records  ·  Patient app  ·  Lab app")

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
        ("Start here", "What the system is, who can see what, and what to do before you sign in."),
        ("The 46 screens", "Every Doctor screen, every patient record tab, the Patient app and the Lab app. Some entries show a real screenshot of the app. Each entry says what it is, how to use it and a tip."),
        ("Web pages and links", "The browser pages, and every link with a short note on what it is for."),
        ("What to do next", "The 9 steps in order, with why, what you need and what done looks like."),
        ("What happens after", "The result of each step, what to record, and what to do if it goes wrong."),
        ("Order, gates and words", "The plan on one page, the seven gates before clinic #2, and a plain-word list."),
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
        "Examples use demo data from a test server. Real clinics see their own patient data. "
        "Messages and symptom logs are not for emergencies.",
        align="L",
    )


def contents(doc):
    doc.add_page()
    doc.h1("Contents")
    doc.p(
        "The App Guide is Part 2 of the combined VELTRUVIA document. The page numbers "
        "below are the page numbers of the whole file. Part 2 starts with the apps, "
        "screen by screen, and ends with all links, the next steps, what happens after "
        "each step, and the gates before clinic #2.",
        size=10.0,
    )
    doc.ln(2)
    for title, desc in SECTIONS:
        doc.toc_line(title, desc)


# ----------------------------------------------------------------------
# Start here
# ----------------------------------------------------------------------

def start_here(doc):
    doc.section(
        "Start here",
        "VELTRUVIA is a neuro-oncology electronic medical record system for one clinic. "
        "Three apps sit on one server. One clinic uses one install.",
    )

    doc.h2("The pieces")
    doc.table(
        ["Piece", "Where it runs", "What it does"],
        [
            ("VELTRUVIA Server",
             "Clinic server or cloud (AWS Lightsail, Mumbai)",
             "Holds the database, sign-in, sync, backups and the audit trail. The Doctor app can also embed the same backend, so a clinic installs one program."),
            ("VELTRUVIA Doctor",
             "Windows PC",
             "The clinical console: patients, records, appointments, labs, prescriptions, billing, reports and settings."),
            ("VELTRUVIA Patient",
             "Phone, Android tablet app or web browser",
             "Symptom tracker, treatment plan, visits, booking, prescriptions and messages."),
            ("VELTRUVIA Lab",
             "PC, Android app or web browser",
             "Lab tasks, result upload, batch CSV and result history."),
            ("Web pages",
             "Any browser",
             "Download, docs, admin console, file check, audit chain view and health check."),
        ],
        [40, 48, 102],
        size=8.9,
        header_size=9.0,
    )

    doc.h2("Who can see what")
    doc.table(
        ["Role", "What it can see and do"],
        [
            ("Admin",
             "Accounts and approvals, roles, backups, audit search and system health. Some settings are admin-only."),
            ("Doctor",
             "Patient records in the clinic, notes, prescriptions, labs, imaging, billing, reports and the audit trail."),
            ("Specialist",
             "Consulting clinicians. The admin grants this role. It sees a reduced Doctor surface."),
            ("Lab",
             "Its own lab tasks and results only. The account is scoped to one lab."),
            ("Patient",
             "Own record, own symptom logs, visits, messages, prescriptions and appointments."),
        ],
        [30, 160],
        size=9.0,
        header_size=9.0,
    )

    doc.h2("Before you begin")
    doc.bullet("Account", "You get your account from the clinic. Doctor accounts wait for admin approval. Lab accounts are scoped to one lab.")
    doc.bullet("Server address", "The installed apps default to the live server. If an app asks for a server address, use " + BASE + ".")
    doc.bullet("Session time", "If you leave the app idle for 30 minutes, it signs you out. A browser session also ends after 12 hours. 'Stay signed in' is only for your own device.")
    doc.bullet("Two-factor sign-in", "2FA is optional. A clinic can make it required for some roles.")
    doc.bullet("Demo data", "Examples in this guide come from a test server. Real clinics see their own patient data.")
    doc.bullet("Not for emergencies", "Messages and symptom logs are not for emergencies. Call your local emergency number.")

    doc.h2("How to use this guide")
    doc.p("1. Open the app for your role.")
    doc.p("2. Sign in with your account.")
    doc.p("3. Use the menus to open each screen.")
    doc.p("4. Read the entry for each screen: what it is, how to use it and a tip.")
    doc.callout(
        "Some screens show a real screenshot of the app above the text: Doctor sign-in, the "
        "Identity tab and the Tumor board tab. The other screens are listed in text only, so "
        "the guide works on any device and can be searched.",
        "About this version",
    )


# ----------------------------------------------------------------------
# Doctor app
# ----------------------------------------------------------------------

def doctor_section(doc):
    doc.section(
        "Doctor app",
        "The Doctor software runs on a Windows PC. It holds patient records, appointments, "
        "labs, billing and settings. The left menu opens each section. Ctrl-K searches for a "
        "patient from any screen.",
    )

    items = [
        ("Sign-in", "Doctor sign-in screen.",
         "The door into the Doctor app. Only approved doctor accounts can open it.",
         "Enter your email and password. Enter the 6-digit email code when asked. Turn on 2FA if your clinic asks for it.",
         "Use the reset link if you forgot your password. Do not share your login.", "doctor-login.png"),
        ("Dashboard", "Doctor dashboard: patients, stats, and recent patients.",
         "The first screen after sign-in. It shows the patient count, today's work and the patients you opened last.",
         "Use the search box or Ctrl-K to find a patient. Click a recent patient to open the record. Use the left menu to move between sections.",
         "Ctrl-K works from any screen, not only the dashboard.", "doctor-dashboard.png"),
        ("Patients", "Patient records list with search and phase filter.",
         "The full list of patient records for this clinic.",
         "Type a name or an MRN to search. Use the phase filter to narrow the list. Click a row to open the record.",
         "MRN means medical record number. It is the clinic's number for a patient.", "doctor-patients.png"),
        ("Health calendar", "Health calendar for daily symptom logs.",
         "Shows the daily symptom logs that patients send from the Patient app.",
         "Pick a date to see that day's logs. Open a patient to read the full log.",
         "An empty day means the patient has not sent a log for that day yet.", "doctor-calendars.png"),
        ("Appointments", "Weekly appointments view.",
         "Shows the clinic appointments for the week.",
         "Move between weeks. Click an appointment to open it. Create or reschedule from here.",
         "Use the day view when a single day is busy.", "doctor-appt-calendar.png"),
        ("Availability", "Doctor availability and slot preview.",
         "Sets the times when patients can book a visit.",
         "Add or remove slots. Preview how the slots look to the patient. Save the changes.",
         "Patients see only the open slots. Closed slots do not show in their app.", "doctor-availability.png"),
        ("Video calls", "Video consultation start and active rooms.",
         "Starts and manages video visits.",
         "Create a room. Admit the patient from the waiting room. Use mute and camera as needed. End the call when done.",
         "Allow camera and microphone in the browser or desktop app before the call.", "doctor-telehealth.png"),
        ("Messages", "Patient messages.",
         "Messages that patients send from the Patient app.",
         "Open a thread to read and reply. Unread threads show a badge.",
         "Do not use messages for emergencies. Tell the patient to call the clinic.", "doctor-messages.png"),
        ("Labs", "Lab management: registered labs, pending submissions, assign tests.",
         "Shows the labs, the tests sent to them and the results waiting for review.",
         "Assign a test to a lab. Check submissions that are pending. Enter or import results when they arrive.",
         "Lab results also appear in the Labs tab of the patient record.", "doctor-labs.png"),
        ("Clinical decision support", "Clinical decision support: interactions, allergies, dosage.",
         "Advisory checks for drug interactions, allergies and dose. It is a check, not a prescription.",
         "Open it to check a drug against the patient's allergies and current medicines. Read each warning. The clinician makes the final decision.",
         "A clinician signs every order. Interaction rules are static (live: false) until a licensed feed is bought.", "doctor-cds.png"),
        ("Prescriptions", "Prescriptions: new and active.",
         "Lists prescriptions and starts new ones.",
         "Create a prescription. Read the allergy and interaction warnings. Sign with your second factor (Rx-TOTP).",
         "The dose calculator is a helper. Check the result yourself before you sign.", "doctor-rx.png"),
        ("Audit trail", "Audit trail search.",
         "Shows who did what, and when.",
         "Filter by user, action or date. Export the list to CSV when needed.",
         "Audit entries are hash-chained. A change to an entry breaks the chain.", "doctor-audit.png"),
        ("Billing", "Billing and claims tabs.",
         "Invoices, payments, insurance and claims.",
         "Create or update an invoice. Create a claim. Export a claim as 837P when needed.",
         "Print the invoice from the record or the latest invoice view.", "doctor-billing.png"),
        ("Reports", "Reports and analytics tabs.",
         "Reports on money, operations, quality and the cancer registry.",
         "Pick the report tab. Set the date range. Print or export the result.",
         "The NCCN tab and the biomarker entry sit with the reports.", "doctor-reports.png"),
        ("Settings", "Settings and compliance.",
         "Clinic settings: roles, lab reference ranges, 2FA, email, storage, letterhead and backup.",
         "Change a setting and save. Use the Data and Backup tools to export or restore.",
         "Some settings are admin-only. Ask the clinic admin if a setting is locked.", "doctor-settings.png"),
        ("Broadcast email", "Broadcast email.",
         "Sends one email to a group of patients.",
         "Write the subject and message. Choose the group. Send a test first, then send.",
         "Do not put patient details in bulk email unless the clinic allows it and a BAA is signed.", "doctor-broadcast.png"),
        ("Data and backup", "Data, backup, letterhead, FHIR, email setup.",
         "Tools for data export and import, backups, letterhead, FHIR export and email setup.",
         "Download a backup. Export data for a patient or the clinic. Set the letterhead used on printed papers. Export FHIR when another system asks for it.",
         "Keep backups in a safe place. Do not store them on a shared public drive.", "doctor-backup.png"),
    ]
    for i, (title, cap, what, how, tip, img) in enumerate(items, 1):
        doc.screen(i, title, cap, what, how, tip, image="screenshots/" + img)

    doc.h2("Good to know in the Doctor app")
    doc.bullet("Audit trail", "Every action is logged. The server check shows the audit chain as valid, gap or invalid.")
    doc.bullet("Decision support", "It is advisory. A clinician signs every order. Do not treat it as a full drug database while interactions are static.")
    doc.bullet("Backups", "The server takes a snapshot every 6 hours by default and keeps 30.")
    doc.bullet("Access", "Roles are checked on the server for every request. Hiding a button does not grant access, and a hidden button does not take it away.")


# ----------------------------------------------------------------------
# Patient record tabs
# ----------------------------------------------------------------------

def record_tabs_section(doc):
    doc.section(
        "Patient record tabs",
        "Open a patient record to see these tabs. Each tab shows one part of the record. "
        "Changes are saved to the record and written to the audit trail.",
    )

    items = [
        ("Identity", "Identity tab: demographics, emergency contact, insurance.",
         "Name, contact details, emergency contact, insurance and IDs. Age, BMI and other calculated values show at the top.",
         "Edit the fields and save. Keep the phone and email current.",
         "Messages and reminders use the phone and email on this tab.", "doctor-record-identity.png"),
        ("Metrics", "Metrics tab: vitals and clinical measures.",
         "Records vitals and measures such as temperature, blood pressure, weight and oxygen level. Calculated values include BMI, eGFR and BSA.",
         "Add a new value with the date and time. Check the latest values at the top.",
         "Charts of these values over time are in the Trends tab.", "doctor-record-metrics.png"),
        ("Diagnosis", "Diagnosis tab: diagnosis details.",
         "The main diagnosis, ICD code, stage and other health problems.",
         "Add or edit the diagnosis. Use the ICD lookup to pick the code.",
         "Other conditions show as a badge at a glance.", "doctor-record-diagnosis.png"),
        ("Prescriptions", "Prescriptions tab: medications.",
         "The medicines for this patient.",
         "Add a prescription. Read the warning if the patient has an allergy. Review active and past medicines here.",
         "The allergy warning shows when you prescribe, not only on this tab.", "doctor-record-prescriptions.png"),
        ("Clinical support", "Clinical support tab: drug interactions and allergies.",
         "Checks medicines against allergies and other medicines.",
         "Open it before you prescribe. Read each warning and record your decision.",
         "Advisory only. The clinician decides and signs every order.", "doctor-record-cds.png"),
        ("Treatment", "Treatment tab: plan and status.",
         "The treatment plan and its status.",
         "Update the plan and the status as the treatment moves on.",
         "The Patient app shows the plan in read-only form.", "doctor-record-treatment.png"),
        ("Chemo", "Chemo tab: chemotherapy cycles.",
         "Chemo protocols and cycles for this patient.",
         "Load the protocol. Record each cycle. Advance the status when a cycle is done.",
         "Only a clinician enters a protocol or a cycle.", "doctor-record-chemo.png"),
        ("Labs", "Labs tab: lab requests and results.",
         "Lab requests and the results that come back.",
         "Create a request for a test. Read the results when the lab sends them.",
         "Reference ranges can be set in Settings.", "doctor-record-labs.png"),
        ("Imaging", "Imaging tab: studies and reports.",
         "Imaging studies, reports and files.",
         "Upload a report. Open a study from the gallery. Share a file with a token link only when needed.",
         "A share link works for anyone who has it. Share only with the care team.", "doctor-record-imaging.png"),
        ("Daily logs", "Daily logs tab: symptom entries.",
         "Symptom entries that the patient sent from the Patient app.",
         "Pick a date. Read the entry and check the scores.",
         "The Patient app asks 9 short symptom questions each day.", "doctor-record-logs.png"),
        ("Trends", "Trends tab: charts over time.",
         "Charts of vitals, labs and symptom scores over time.",
         "Choose the measure to plot. Compare it with earlier visits.",
         "Trends help you see change faster than a single value.", "doctor-record-trends.png"),
        ("Tumor board", "Tumor board tab: MDT notes.",
         "Notes for the multidisciplinary team meeting.",
         "Add notes. Open a board session to review cases and decisions.",
         "MDT means multidisciplinary team.", "doctor-record-mdt.png"),
        ("Notes", "Notes tab: clinical notes.",
         "Clinical notes for the patient.",
         "Pick a template or write freely. Save the note. Sign the note when it is final. Ask for a co-signature if needed.",
         "The audit trail records the change. Sign only when the note is final.", "doctor-record-notes.png"),
        ("Docs", "Docs tab: attached files.",
         "Files attached to the record, such as referral letters and reports.",
         "Upload a file. Click a file to open or download it.",
         "Give each file a clear name so the team can find it later.", "doctor-record-docs.png"),
        ("Appointments", "Appointments tab: patient appointments.",
         "The appointments for this patient.",
         "Create, reschedule or change the status of a visit.",
         "Patients can also book open slots from their own app.", "doctor-record-appointments.png"),
    ]
    for i, (title, cap, what, how, tip, img) in enumerate(items, 1):
        doc.screen(i, title, cap, what, how, tip, image="screenshots/" + img)


# ----------------------------------------------------------------------
# Patient app
# ----------------------------------------------------------------------

def patient_section(doc):
    doc.section(
        "Patient app",
        "The Patient app runs on a phone, on an Android tablet, or in a web browser. "
        "Patients log symptoms, view their treatment plan, book visits and message the "
        "care team.",
    )

    items = [
        ("Sign-in", "Patient sign-in screen.",
         "The door into the Patient app. The clinic gives each patient a username and password.",
         "Enter your details. If you forgot your password, use the recovery option and ask the clinic for the 6-digit code.",
         "Use 'Stay signed in' only on your own device.", "patient-login.png"),
        ("Home and symptom tracker", "Patient home: symptom tracker and calendar.",
         "Today's symptom check and the month calendar. The tracker asks 9 short questions: thinking, seizures, vision and balance, headache, tiredness, nausea or vomiting, appetite, sleep and mood.",
         "Answer the questions. Add temperature, blood pressure, weight and whether you took your medicines. Send the log. Pick a day in the calendar to see it again.",
         "Send a log daily. The care team sees it in the Doctor app. A quality-of-life survey appears when it is due.", "patient-dashboard.png"),
        ("Treatment plan", "Treatment plan screen.",
         "The care plan your doctor entered.",
         "Read the plan. It is read-only in this app.",
         "Ask questions with the Messages screen.", "patient-treatment.png"),
        ("Visits", "Visits screen.",
         "The visits set by the clinic.",
         "Check the date, time and doctor.",
         "If a visit looks wrong, message the care team.", "patient-visits.png"),
        ("Messages", "Messages screen.",
         "Messages between the patient and the care team.",
         "Open a thread. Write your message and send.",
         "For an emergency, call your local emergency number. Do not use messages for emergencies.", "patient-messages.png"),
        ("Appointments", "Appointments: book and view.",
         "Books a free slot and shows upcoming visits.",
         "Pick a date and a free slot. Add the visit type and notes. View or cancel from My appointments.",
         "On the Android app, the alarm rings 1 day before the visit. If you book less than 1 day ahead, it rings 2 hours before. If the visit is less than 2 hours away, it rings 10 minutes before.", "patient-appointments.png"),
        ("Prescriptions", "Prescriptions screen.",
         "Your medicines, medicines you take on your own, and refill requests.",
         "Tick each dose when you take it. Add a medicine you take on your own. Ask for a refill.",
         "On the Android app, dose reminders help you take medicines on time.", "patient-rx.png"),
        ("Profile", "Profile screen.",
         "Your details, data export, password help and theme.",
         "Check your details. Export your data if you want a copy. Change the light or dark theme.",
         "To change your password, the clinic sends a 6-digit code to approve it.", "patient-profile.png"),
    ]
    for i, (title, cap, what, how, tip, img) in enumerate(items, 1):
        doc.screen(i, title, cap, what, how, tip, image="screenshots/" + img)

    doc.h2("Good to know in the Patient app")
    doc.bullet("Daily log", "Each log goes to the care team. Missing days show as empty in the Doctor calendar.")
    doc.bullet("Reminders", "The Android app sets its own alarm for visits and doses. Check the alarm on a real tablet before the pilot.")
    doc.bullet("Privacy", "A patient sees only their own record. The server checks the role on every request.")


# ----------------------------------------------------------------------
# Lab app
# ----------------------------------------------------------------------

def lab_section(doc):
    doc.section(
        "Lab app",
        "The Lab app runs on a PC, an Android phone or tablet, or in a web browser. "
        "Labs view tasks, upload results and review history. A lab account sees only its "
        "own tasks.",
    )

    items = [
        ("Sign-in", "Lab sign-in screen.",
         "The door into the Lab app. The clinic gives each lab its own account.",
         "Enter the lab username and password.",
         "The account is scoped to one lab. It cannot see another lab's tasks.", "lab-login.png"),
        ("Dashboard", "Lab dashboard: pending, completed, urgent, patients.",
         "Tiles with counts, recent activity and the instrument feed status.",
         "Click a tile to open the matching list. Check the instrument feed status.",
         "An urgent task should be opened first.", "lab-dashboard.png"),
        ("Tasks", "Assigned tasks list.",
         "Tests that the clinic assigned to this lab.",
         "Search for a task. Open it to read the patient and the test. Start the upload.",
         "Take the MRN and the date from the task, not from memory.", "lab-tasks.png"),
        ("Upload results", "Upload results and batch CSV.",
         "Enter one result, or upload many results from a CSV file.",
         "Pick the test. Enter the result and a note. Mark if the result is abnormal. Attach a file if needed. For many results, use batch CSV with columns: MRN, Test Name, Date, Results, Notes. Check the preview before submit.",
         "Check the MRN, date and test name in the preview. If a row is wrong, fix the file and upload it again.", "lab-upload.png"),
        ("Results history", "Results history.",
         "Past results sent by this lab.",
         "Search by MRN or test name. Open a result to see the details.",
         "The clinic sees the same result in the patient Labs tab.", "lab-history.png"),
        ("Settings", "Lab settings and profile.",
         "Lab profile, preferences and theme.",
         "Keep the lab name and contact details current.",
         "Tell the clinic if the lab name or contact person changes.", "lab-settings.png"),
    ]
    for i, (title, cap, what, how, tip, img) in enumerate(items, 1):
        doc.screen(i, title, cap, what, how, tip, image="screenshots/" + img)


# ----------------------------------------------------------------------
# Web pages and notes
# ----------------------------------------------------------------------

def web_pages_section(doc):
    doc.section(
        "Web pages",
        "These pages open in a web browser. Some are public, and some need an admin account.",
    )
    doc.link_item(
        "Base address",
        BASE,
        "Every web page below starts with this address.",
    )

    doc.table(
        ["Page", "Address", "What it is for"],
        [
            ("Download", "/download.html", "Windows installers for Doctor, Patient and Lab, the Android files and checksums."),
            ("Documentation", "/docs.html", "Apps and roles, sign-in, sync, the API table and download checks."),
            ("Admin console", "/admin.html", "Accounts and approvals, backups, audit search and system health."),
            ("File check", "/verify.html", "Check a downloaded installer in your browser. The file is not uploaded."),
            ("Audit chain", "/blockchain.html", "Audit chain status and blocks. Metadata and hashes only."),
            ("Health check", "/health?deep=1", "Server status and a database check. Shows ok and the audit chain state."),
            ("Doctor web portal", "/", "Sends a web browser to the download page. Install the Doctor app on a Windows PC."),
        ],
        [36, 38, 116],
        size=8.9,
        header_size=9.0,
    )

    doc.h2("How to install the apps")
    doc.bullet("Doctor", "Open the download page on a Windows PC. Download the Doctor installer. Run it, then sign in.")
    doc.bullet("Patient", "Use the Patient web page in a browser, or install the Windows or Android file from the download page.")
    doc.bullet("Lab", "Use the Lab web page in a browser, or install the Windows or Android file from the download page.")
    doc.bullet("File check", "After a download, open the File check page and compare the checksum with the list on the download page. The check runs in your browser.")


def notes_section(doc):
    doc.section("Notes")
    doc.p("Version: 2.7.14. Date: 21 December 2026.")
    doc.p("Screens show demo data from a test server. Real clinics see their own patient data.")
    doc.p("Some screens are empty when no data is entered yet.")
    doc.p("Pictures in this guide are real captures of the app. Three entries have a picture: Doctor sign-in, the Identity tab and the Tumor board tab. The other entries are text only.")
    doc.p("Links in this guide were checked on 21 December 2026. The live server answered ok with version 2.7.14 and a valid audit chain.")
    doc.callout(
        "This guide is Part 2 of the combined VELTRUVIA document. The app pages come first, "
        "then all links, what to do next, what happens after, the order of events, the seven "
        "gates before clinic #2, and a plain-word list. Part 1 is the Build Report. Part 3 is "
        "the Action Plan: every open item with its file or command.",
        "About this guide",
    )


def build(toc_pages=None, page_offset=0):
    doc = Guide(toc_pages=toc_pages, page_offset=page_offset)
    register_fonts(doc)
    cover(doc)
    contents(doc)
    start_here(doc)
    doctor_section(doc)
    record_tabs_section(doc)
    patient_section(doc)
    lab_section(doc)
    web_pages_section(doc)
    notes_section(doc)
    add_next_pages(doc)
    return doc


if __name__ == "__main__":
    first = build()
    pages = dict(first.section_pages)
    doc = build(pages)
    out = "VELTRUVIA-App-Guide-v2.7.14.pdf"
    doc.output(out)
    print("done:", out, "pages:", doc.page_no())
