# Draft: BAA Request Email — Subprocessors

**To:** [VENDOR] Compliance / Legal Team
**From:** [YOUR NAME], [YOUR TITLE]
**Date:** [TODAY'S DATE]
**Subject:** Business Associate Agreement request — VELTRUVIA healthcare application

---

Dear [VENDOR] Compliance Team,

I operate VELTRUVIA, a neuro-oncology electronic medical record (EMR) system
that is subject to HIPAA (45 CFR 164). We use [VENDOR PRODUCT/SERVICE] for
[describe use: e.g., transactional email delivery / SMS notifications /
cloud hosting / analytics].

We require a Business Associate Agreement (BAA) before we can send any
protected health information (PHI) through your service. Could you please:

1. Confirm whether you offer a BAA for [PRODUCT/SERVICE].
2. Provide the BAA document or a link to your self-serve BAA portal.
3. Let me know the process and timeline for execution.

**Our use of your service:**
- Service: [e.g., SendGrid for transactional email]
- Data sent: [e.g., appointment reminders, password reset emails — may contain
  patient name and appointment date]
- Volume: [e.g., ~50 emails/day]
- Account ID: [YOUR ACCOUNT ID]

Thank you for your assistance. Please reply at your earliest convenience.

[YOUR NAME]
[YOUR TITLE]
[YOUR PHONE]
[YOUR EMAIL]
[YOUR COMPANY/ORGANIZATION]

---

## Vendor-specific BAA links (check these first)

| Vendor | BAA link | Notes |
|---|---|---|
| SendGrid | https://sendgrid.com/policies/baa/ | Self-serve; requires paid plan |
| Twilio | https://www.twilio.com/legal/baa | Request via support ticket |
| AWS | https://aws.amazon.com/compliance/hipaa-compliance/ | Enable in console under "Account settings → BAA" |
| DigitalOcean | https://www.digitalocean.com/trust/compliance | Contact sales/compliance |
| Resend | https://resend.com/legal/baa | Contact support |
| Sentry | https://sentry.io/legal/baa/ | Enterprise plan required |
| Cloudflare | https://www.cloudflare.com/trust-hub/compliance/ | Contact enterprise sales |
| Google Workspace | https://workspace.google.com/terms/hipaa/ | Admin console → Compliance |

## How to use this draft

1. Copy for each vendor. Replace bracketed placeholders.
2. Check the vendor's BAA link above first — many are self-serve.
3. If no self-serve link, email the vendor's compliance team using this template.
4. Track responses in `ACCESS-CONTROL.md` or a new `BAA-TRACKER.md`:
   `vendor | contact | status | date signed`
5. Do not onboard real patients until email, SMS, and hosting BAAs are signed.
   The pilot can run with synthetic/seed data in the meantime.
