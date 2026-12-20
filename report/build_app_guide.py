from fpdf import FPDF

doc = FPDF()
doc.set_auto_page_break(auto=True, margin=12)
doc.add_font("DejaVu", "", "report/fonts/DejaVuSans.ttf")
doc.add_font("DejaVu", "B", "report/fonts/DejaVuSans-Bold.ttf")
doc.add_font("DejaVu", "I", "report/fonts/DejaVuSans.ttf")

W = 190

class Guide(FPDF):
    def header(self):
        self.set_font("DejaVu", "I", 8)
        self.set_text_color(120, 120, 120)
        self.cell(0, 6, "VELTRUVIA App Guide v2.7.14", align="R")
        self.ln(8)

    def footer(self):
        self.set_y(-10)
        self.set_font("DejaVu", "I", 8)
        self.set_text_color(120, 120, 120)
        self.cell(0, 6, f"Page {self.page_no()}", align="C")

    def heading(self, text):
        self.set_font("DejaVu", "B", 18)
        self.set_text_color(0, 0, 0)
        self.cell(0, 12, text, align="C")
        self.ln(14)

    def h2(self, text):
        self.set_font("DejaVu", "B", 13)
        self.set_text_color(0, 0, 0)
        self.cell(0, 10, text)
        self.ln(12)

    def p(self, text):
        self.set_font("DejaVu", "", 10.5)
        self.set_text_color(30, 30, 30)
        self.multi_cell(W, 6, text)
        self.ln(2)

    def add_image(self, name, caption=None):
        path = "screenshots/" + name
        if self.get_y() > 140:
            self.add_page()
        self.image(path, x=10, w=95)
        self.ln(2)
        if caption:
            self.set_font("DejaVu", "I", 8.5)
            self.set_text_color(60, 60, 60)
            self.multi_cell(W, 4.5, caption)
            self.ln(4)

doc = Guide()
doc.add_font("DejaVu", "", "report/fonts/DejaVuSans.ttf")
doc.add_font("DejaVu", "B", "report/fonts/DejaVuSans-Bold.ttf")
doc.add_font("DejaVu", "I", "report/fonts/DejaVuSans.ttf")
doc.add_page()

doc.heading("VELTRUVIA App Guide")
doc.p("Version 2.7.14")
doc.p("This guide shows the Doctor, Patient, and Lab apps.")
doc.p("Each screen is shown as a short image in 9:16 size.")
doc.p("Use it to learn where each feature is and what it does.")

doc.h2("How to use this guide")
doc.p("1. Open the app for your role.")
doc.p("2. Sign in with your account.")
doc.p("3. Use the menus to open each screen.")
doc.p("4. Read the caption under each image.")

# Doctor
doc.add_page()
doc.heading("Doctor Software")
doc.p("The Doctor software runs on a Windows PC.")
doc.p("It holds patient records, appointments, labs, billing, and settings.")

doctor_items = [
 ("doctor-login.png", "Doctor sign-in screen."),
 ("doctor-dashboard.png", "Doctor dashboard: patients, stats, and recent patients."),
 ("doctor-patients.png", "Patient records list with search and phase filter."),
 ("doctor-calendars.png", "Health calendar for daily symptom logs."),
 ("doctor-appt-calendar.png", "Weekly appointments view."),
 ("doctor-availability.png", "Doctor availability and slot preview."),
 ("doctor-telehealth.png", "Video consultation start and active rooms."),
 ("doctor-messages.png", "Patient messages."),
 ("doctor-labs.png", "Lab management: registered labs, pending submissions, assign tests."),
 ("doctor-cds.png", "Clinical decision support: interactions, allergies, dosage."),
 ("doctor-rx.png", "Prescriptions: new and active."),
 ("doctor-audit.png", "Audit trail search."),
 ("doctor-billing.png", "Billing and claims tabs."),
 ("doctor-reports.png", "Reports and analytics tabs."),
 ("doctor-settings.png", "Settings and compliance."),
 ("doctor-broadcast.png", "Broadcast email."),
 ("doctor-backup.png", "Data, backup, letterhead, FHIR, email setup."),
]
for f, c in doctor_items:
    doc.add_image(f, c)

doc.h2("Patient record tabs")
doc.p("Open a patient record to see these tabs.")

record_items = [
 ("doctor-record-identity.png", "Identity tab: demographics, emergency contact, insurance."),
 ("doctor-record-metrics.png", "Metrics tab: vitals and clinical measures."),
 ("doctor-record-diagnosis.png", "Diagnosis tab: diagnosis details."),
 ("doctor-record-prescriptions.png", "Prescriptions tab: medications."),
 ("doctor-record-cds.png", "Clinical support tab: drug interactions and allergies."),
 ("doctor-record-treatment.png", "Treatment tab: plan and status."),
 ("doctor-record-chemo.png", "Chemo tab: chemotherapy cycles."),
 ("doctor-record-labs.png", "Labs tab: lab requests and results."),
 ("doctor-record-imaging.png", "Imaging tab: studies and reports."),
 ("doctor-record-logs.png", "Daily logs tab: symptom entries."),
 ("doctor-record-trends.png", "Trends tab: charts over time."),
 ("doctor-record-mdt.png", "Tumor board tab: MDT notes."),
 ("doctor-record-notes.png", "Notes tab: clinical notes."),
 ("doctor-record-docs.png", "Docs tab: attached files."),
 ("doctor-record-appointments.png", "Appointments tab: patient appointments."),
]
for f, c in record_items:
    doc.add_image(f, c)

# Patient
doc.add_page()
doc.heading("Patient App")
doc.p("The Patient app runs on a phone or PC.")
doc.p("Patients log symptoms, view treatment, book visits, and message the care team.")

patient_items = [
 ("patient-login.png", "Patient sign-in screen."),
 ("patient-dashboard.png", "Patient home: symptom tracker and calendar."),
 ("patient-treatment.png", "Treatment plan screen."),
 ("patient-visits.png", "Visits screen."),
 ("patient-messages.png", "Messages screen."),
 ("patient-appointments.png", "Appointments: book and view."),
 ("patient-rx.png", "Prescriptions screen."),
 ("patient-profile.png", "Profile screen."),
]
for f, c in patient_items:
    doc.add_image(f, c)

# Lab
doc.add_page()
doc.heading("Lab App")
doc.p("The Lab app runs on a PC or phone.")
doc.p("Labs view tasks, upload results, and review history.")

lab_items = [
 ("lab-login.png", "Lab sign-in screen."),
 ("lab-dashboard.png", "Lab dashboard: pending, completed, urgent, patients."),
 ("lab-tasks.png", "Assigned tasks list."),
 ("lab-upload.png", "Upload results and batch CSV."),
 ("lab-history.png", "Results history."),
 ("lab-settings.png", "Lab settings and profile."),
]
for f, c in lab_items:
    doc.add_image(f, c)

doc.add_page()
doc.heading("Notes")
doc.p("Screens show demo data from a test server.")
doc.p("Real clinics see their own patient data.")
doc.p("Some screens are empty when no data is entered yet.")

doc.output("VELTRUVIA-App-Guide-v2.7.14.pdf")
print("done")
