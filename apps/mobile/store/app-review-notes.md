# App Review notes

Paste the reply below into App Store Connect (Resolution Center) and into **App Review Information → Notes**. Replace each `[bracket]` first. Put the passwords only in App Store Connect's private sign-in fields and notes, never in this file.

---

Hello, and thank you for reviewing Zimba. The information you asked for is below.

**1. Screen recording**

The attached recording was captured on an iPhone running iOS [version]. It starts at app launch and shows sign-in, the main expense and payroll flows, and account deletion (Home → profile picture → Profile → Delete account).

Zimba is sold to construction companies under a business subscription agreed with our team. A company's owner can pay that company's bill by mobile money, in the app or on our website. There are no purchases for individual users. The records people create (expenses, receipt photos, payroll entries) are private to their company's workspace and are never shown to anyone outside that company. Because there is no public or shared user-generated content, the app has no reporting or blocking features.

**2. Purpose and audience**

Zimba is a cost-tracking app for construction companies, starting in Uganda. Owners, accountants and site managers use it to record site expenses with receipt photos, check spending against each project's budget lines, track unpaid supplier bills, log crew working days and record wage payments. Site spending is usually tracked on paper and in phone messages, so owners only find a budget overrun weeks later. Zimba records each cost on site as it happens, so the whole company sees the same up-to-date budget.

**3. How to access the app**

- Demo account: [reviewer email] / password in the Sign-in Information field. It is the owner of the "[workspace name]" workspace, which contains sample projects, suppliers, expenses, payments and crew.
- Sign in with email and password, or with Sign in with Apple or Google.
- After signing in: Home shows this month's spending. Projects → choose a project to see budget lines and expenses. The + button records an expense (you can attach a receipt photo). Payroll covers crew days and pay runs. Expenses → the document icon creates a PDF project report.
- Account deletion: tap the profile picture on Home (or More → Profile & account), then Delete account. A second account, [second reviewer email], is provided so you can test deletion without losing the main demo account.
- Registration: a new company taps "Request access" on the welcome screen and is approved by our team, usually within [approval time]. Members of an existing company join through an emailed invitation from their company's owner.

**4. External services**

- Zimba's own backend at app.zimba.digital, which serves the API, sign-in and accounts (Better Auth, hosted by us)
- PostgreSQL database hosted by [database host]
- Sign in with Apple and Google Sign-In, for optional sign-in
- UploadThing, for storing receipt photos and generated PDFs
- Resend, for sending invitation and account emails

- Collecto (CissyTech, Uganda), for collecting a company's subscription by MTN or Airtel mobile money

Zimba does not use AI services.

**5. Regional differences**

The app works the same way in every region. Amounts are shown in each project's chosen currency (Ugandan shilling by default).

**6. Regulated industries**

Zimba does not operate in a regulated industry. It records payments that a company has already made, by cash, mobile money or bank, but it never moves money between those parties. The only payment Zimba collects is a company's own subscription: the owner enters a mobile money number and approves the prompt on their phone. Zimba never sees their PIN.

**7. In-App Purchase**

The app does not use In-App Purchase. It is free to download, and it opens workspaces of companies that subscribe to Zimba. The subscription is a business service sold directly to those companies for their staff, not to individual users.

Thank you,
[name], Sents Holding Limited

---

## Recording checklist

Record on a physical iPhone running the latest iOS, starting with the app closed:

1. Launch Zimba and sign in with the demo account.
2. Home: open a project, then a budget line and an expense.
3. Tap + and record an expense with a receipt photo, then save it.
4. Payroll: mark crew days and open a pay run.
5. More → Documents: create a report PDF.
6. Tap the profile picture → Profile, and show Sign out.
7. Sign out, sign in with the second reviewer account, open Profile → Delete account, confirm, and end on the sign-in screen showing "Your account has been deleted."
