## About this document

This document describes who uses Clinic Hub, what each person can see and do, which screens exist, and how the main journeys work, so that the clinic can confirm each point or correct it before we build further.

**How to read it.** Every screen and flow carries one of two statuses:

- **Built:** the screen exists, reads real data and its actions work. Where a connection to another system is not yet switched on, the flow says so.
- **Planned:** agreed in scope but not built. It shows in the menu as "Coming soon".

Where a flow uses data from another system (an API, a webhook or a lab feed) or sends an email, the flow says so in a line marked **Data in/out** or **Email**. Each flow ends with the questions we need the clinic to answer. All questions are collected again in the last section.

**What we ask of the clinic:** read the roles and the access table first, because they decide what the database allows; then the flows; then answer the open questions. Anything wrong or missing can be sent to the project team.

**A shorter view.** The Roadmap tab, next to this one, says what is built, what the clinic needs to confirm, what is holding us back and who can clear it. The **User flows** menu has a guide for each thing a person does in Clinic Hub: what it does, how it works and how to try it.

## The product in one page

Clinic Hub is a patient portal and a clinic portal built around one journey, the bloods loop. A patient's blood test goes from order to released result in one place, and the patient sees the trend over time.

1. **Order.** A doctor or PA orders a test panel for a patient. The due date is set 14 days before the appointment the bloods are for.
2. **Payment and barcode.** The patient pays through Stripe and receives a barcode for the sample.
3. **Sample.** The sample is taken and sent to a lab partner.
4. **Results arrive** in one of two ways: the lab sends them electronically (a lab feed), or a PDF arrives by patient upload or email.
5. **PA check (PDFs only).** An AI tool suggests the values in the PDF. A PA matches the PDF to a patient and confirms each value. Nothing is saved as a result without that confirmation.
6. **Doctor review, sign-off and release.** A doctor reviews the report, adds a comment if needed and signs it off (action, with the action, or no action). Releasing it to the patient is a separate step, normally after the patient has been seen.
7. **Patient view.** Only now can the patient see the results, with a trend against their earlier values.

Since 11 November, Clinic Hub has grown into the clinic's whole working system. It holds clinical notes, the diary and booking, call recordings with transcripts, letters (written, drafted from the note, signed, shared with the patient and sent to the GP), follow-up after each appointment, electronic signatures, education, wearables, team messages and every conversation from GoHighLevel. GoHighLevel sends patient email and WhatsApp and keeps invoices and marketing. Semble is being replaced entirely: the team will use Clinic Hub and GoHighLevel only. Prescriptions go out three ways: SignatureRx, CloudRx (the online pharmacy that posts medicine to the patient) and email to a pharmacy. The section on integrations lists every connection.

**Status today (4 December 2026):** everything in this document is built, apart from the patient's own results upload, which is left for later on purpose. What remains is switching things on, and each waits on something outside Clinic Hub:

- **Waiting on the clinic's answers or approvals:** appointment and blood reminders, saved cards and the late cancellation fee, prescriptions by email, letter drafts (the Anthropic account) and CloudRx (its keys, now requested).
- **Waiting on suppliers:** sending orders to TDL and matching its results by barcode, SignatureRx's live codes, Nordic's lab feed, Oura and WHOOP's approval, and AssemblyAI's data agreement.
- **Before real patients:** the test run on the Roadmap, clearing the test data, and moving the site to the clinic's domain.

The Waiting list tab says exactly what is needed from you for each.

## Roles

There are six roles, plus the guardian, who is a link to a patient rather than a role. What each role can reach is enforced in the database, not only on screen, so a missing button never means the data is hidden by accident.

| Role | Who | What they do in Clinic Hub | Home |
| --- | --- | --- | --- |
| Patient | A patient of the clinic | Sees their own record and released results, orders and pays for bloods, uploads results, requests repeat prescriptions, asks the clinic questions, reads shared letters | Patient portal |
| Guardian | A person verified by the clinic as able to see or act for a patient, for example a parent | Sees the patient's portal, and acts for them (pays, requests, asks) only if the clinic ticked "can act" | Patient portal, viewing that patient |
| Doctor | A clinician | For every patient: reviews and releases results, comments on values, writes and signs notes, writes letters, sees safeguarding alerts, orders bloods, invites the patient | Clinic portal |
| PA | A personal assistant or practice administrator | Matches and confirms imported PDFs, manages orders and repeat requests, invites patients and verifies guardians | Clinic portal |
| Longevity coach | A coaching team member | Sees everything about every patient, including safeguarding alerts, and writes and signs coaching notes | Clinic portal |
| Nurse | A nurse at the clinic | Works like a doctor on every patient: reads the record, enters results, records allergies, writes and signs notes, reads safeguarding alerts and opens the photo ID. Does not record diagnoses, prescribe, add safeguarding alerts or release results | Clinic portal |
| Admin | A clinic or system administrator | Manages the team, roles, settings, care teams and the education library, reads the activity logs, and reads every patient's clinical record | Clinic portal |

**Rules that apply to every role**

- A person can hold more than one role. A doctor who is also a patient has both a clinic view and a patient view, and switches between them from the top bar.
- A staff member only works while their staff profile is active. Switching it off ends their access at once, without deleting anything.
- A suspended account can do nothing, whatever roles it still holds.
- Records are archived, never deleted. People are suspended, never removed.
- Nobody can change their own role.

**How accounts are created.** By invitation. A PA invites patients and guardians, a doctor invites their own patients, and an admin invites anyone, from the Team and settings page. The person gets an email with a link that works for 3 days, chooses a password, and lands on their home page. Someone who already has an account signs in and accepts, and the new access is added to that same account.

**Questions**

- Who should be able to invite team members, the PA, the admin, or both? Should inviting a doctor or an admin need a second approval?
- The clinic calls this role longevity coach (3 December 2026). Other roles it listed that day, such as nutritionist, neurophysiologist, founder and office manager, are not built yet.

## Access by role

This table is what the database enforces since the clinic's decisions of 11 November. "Read" means can see; "add" and "change" mean can create or edit. A dash means no access at all. Guardian columns assume a verified link; where a guardian needs "can act", the cell says so.

| Information | Patient | Guardian | Doctor | Nurse | PA | Longevity coach | Admin |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Own account and contact details | Read, change | Read, change | Read, change | Read, change | Read, change | Read, change | Read, change |
| Profile photo | Own: add, replace, remove. Sees staff photos | Same as patient | Own: change. Sees everyone's | Own: change. Sees staff photos | Own: change. Sees everyone's | Own: change. Sees staff photos | Own: change. Sees everyone's |
| Signature for letters | - | - | Own: add, replace | - | - | - | - |
| Other people's accounts (name, email, status) | - | - | Read | - | Read | - | Read, change |
| Roles of every account | Own only | Own only | Own only | Own only | Own only | Own only | Read all |
| Team directory (names and job titles) | Read | Read | Read | Read | Read | Read | Read |
| Team staff profiles (work details) | - | - | Read | Own only | Read | Own only | Read, add, change |
| Patient details (name, date of birth, contact) | Own, read | Read | Read | Read | Read, add, change | Read | Read |
| Allergies | Read | Read | Read, add, change | Read, add, change | Read | Read, add, change | Read |
| Diagnoses | Read | Read | Read, add, change | Read | Read | Read | Read |
| Medications | Read | Read | Read, add, change | Read | Read | Read | Read |
| Consents | Read, add | Read, add if can act | Read | Read | Read | Read | Read |
| Registration form answers (address, next of kin, GP, reason for the visit) | Read their own; add once | Read; add once if can act | Read | Read | Read | Read | Read |
| Photo ID | Add once; cannot read it back | - | Read | Read | Read, mark as checked | Read | Read, mark as checked |
| Care team (who looks after whom) | - | - | Read, add, change | Read | Read, add, change | Read | Read, add, change |
| Clinical notes | - | - | Read; write and sign their own; record calls | Read; write and sign their own; record calls | Read | Read; write and sign their own; record calls | Read |
| Safeguarding alerts | - | - | Read, add, change | Read | Read | Read | Read |
| Invitations | - | - | Patient invitations they sent | - | Patient and guardian invitations | - | All invitations |
| Appointments | Read, book with their care team | Read, book if can act | Read, book, cancel | Read, book, cancel | Read, book, cancel | Read, book, cancel | Read, book, cancel |
| Saved card (type, last four figures, expiry) | Own: read, save, replace | Read; save if can act | - | - | Read | - | Read |
| Late cancellations and missed appointment fees | - | - | - | - | Read | - | Read, charge, waive |
| Lab orders | Read | Read | Read, add, change | Read | Read, add, change | Read | Read |
| Lab reports and results | Released only | Released only | Read all, comment, release | Read all, enter | Read all, enter | Read all | Read all |
| Imported PDFs and extracted values | - | - | Read, decide (matched to their patients) | Read, decide (matched to their patients) | Read, decide, including unmatched | - | Read, decide, including unmatched |
| Letters and documents | What the clinic shared, upload own | Same, upload if can act | Read, add, change | Read, add, change | Read, add, change | Read | Read |
| Prescriptions emailed to a pharmacy | - | - | Read; write and send for patients on their care team | - | Read | - | Read |
| Pharmacy email addresses | - | - | Read | - | Read | - | Read, add, change |
| Questions to the clinic | Read, ask | Read, ask if can act | Read, change status | Read | Read, change status | Read | Read, change status |
| Repeat prescription requests | Read, request, withdraw before paying | Read, request and withdraw if can act | Read, change status | Read | Read, request for a patient, change status | Read | Read |
| Submitted forms (repeat requests, questions and feedback, as asked and answered) | Read their own; never changed | Read those of the patient | Read | Read, except feedback | Read | Read, except feedback | Read |
| Patient feedback | Answer their own survey, read it | Answer if can act | Read for their care team, record the follow-up, check quotes, download | - | Read, record the follow-up, check quotes, download | - | Read, record the follow-up, check quotes, download |
| Education courses | Courses added to their portal, and their progress; mark lessons complete | Same, and mark lessons complete if can act | Read the library, add to a patient's portal | Same as doctor | Same as doctor | Same as doctor | Read, build and publish courses (outline, lessons, videos, files), add to any patient's portal |
| Wearable readings | Read, add, remove their own | Read, add if can act | Read | Read | Read | Read | Read |
| Own notifications and preferences | Read, change | Read, change | Read, change | Read, change | Read, change | Read, change | Read, change |
| Reference data (tests, markers, prices, lab partners, locations) | Read | Read | Read | Read | Read | Read | Read, add, change |
| Activity and integration logs | - | - | - | - | - | - | Read the activity log on the Activity screen |

**Points the table does not show**

- Every doctor, nurse, longevity coach, PA and admin sees every patient, and can read and write in any record within what their role allows (decided 27 November 2026). The care team no longer limits who opens a record: it says who looks after a patient, and where their results and alerts are sent first. PAs, admins and doctors keep it on the Patients page. Nobody opens their own record, or that of someone they look after, as staff.
- Appointments and payments are never entered by hand: they arrive from the booking system and from Stripe.
- Patients and guardians never reach unreleased results, safeguarding alerts, imports or the care team, however they ask. This is tested.
- Every change to a clinical record is written to a permanent log: who, what and when. The log never stores the clinical values themselves.
- Opening a patient's report is written to the same log: who, which record, which patient and when, once every ten minutes at most. Admins read it on the Activity screen. Other record screens will do the same as they are built.

**Questions**

1. Should staff see every patient, or only those on their care team? If only the care team, who maintains it?
2. May admins read clinical records, or stay limited to team, settings and logs?
3. May the longevity coach see more than released results, for example diagnoses and medications, or less?
4. May a PA read diagnoses and medications, as in the table? (Allergies, 3 December 2026: a PA reads them and does not add them.)
5. May a doctor who is also a patient see their own unreleased results and safeguarding alerts?

## Pages by role

Almost every screen is now built, reads real data and its actions work (updated 4 December 2026). The one menu item still reading "Coming soon" is the patient's Upload results. The tables below began as the first eleven screens; the pages once marked planned are now built and say so.

**How the menus are organised** (4 December 2026)

The clinic sidebar is grouped by the job in hand. Each person sees only the items their role can use.

- Always shown, with no heading: Dashboard, Diary, Follow-up, Patients.
- Inbox, everything waiting on a reply: Patient messages, Team messages, Questions.
- Clinical, the work on patients: Results (the import queue is part of this page, and its count is added to Results), Letters, Lab orders, Prescriptions, Safeguarding, Feedback.
- Admin, set up once and opened now and then: Team and settings, Booking settings (with My calendar and Late cancellations linked from it), Panels and fees, Results sign-offs, Education, Activity, BrightHR.

The patient and guardian sidebar:

- Home, always shown.
- My health: My results, Lab orders, Wearables, Education, and Upload results (shown as "Coming soon" until it is built).
- Care: Appointments, Prescriptions, Ask the clinic.
- Documents: Forms, Letters and documents, Privacy and consent.

Sections start closed, apart from the one holding the page on screen, and the line above each page title names its section.

**Built**

| Page | Who sees it | What it shows |
| --- | --- | --- |
| Sign in | Everyone | Email and password. A short message if the session ended or a link expired. Accounts are by invitation: there is no sign-up |
| Forgot password | Everyone | Asks for an email address and always replies "if that address has an account, we have sent a link", so it never reveals who has an account |
| Choose a new password | Anyone with a valid link or a signed-in session | Sets a new password: at least 12 characters, with a lower-case letter, a capital and a number |
| Patient home | Patient, guardian | A greeting. A banner when bloods are due, with the date. Next appointment. Bloods due, with the panel name and progress (ordered, paid, sample taken, results in). New results, once a doctor has released them. Up to four of the patient's markers at a glance, out-of-range first. The latest letter and shared documents. A guardian sees the same, headed with the patient's name |
| Clinic home (Dashboard) | Doctor, nurse, PA, longevity coach, admin | Four figures: today's appointments, results to review, imports waiting, and Follow-up still to do today. A list of results needing attention. Today's diary at the chosen location. Appointments coming up that are missing bloods, each with a button to open the order or move the appointment (the patient is reminded automatically) |
| Profile | Everyone signed in | One page for patients and guardians and one for staff, in tabs. Details: photo, name and phone. Security: change password, change sign-in email, sign out other devices. Notifications: email and portal choices by topic. Patients also see the clinic's record of them (read only), guardians see the patients they look after, staff see their work details, and doctors keep their signature for letters |
| Team invitations | PAs and admins | A list of invitations with their status (pending, accepted, expired, cancelled), who sent them and when, and a button to invite someone. PAs see patient and guardian invitations. Admins see all of them. Each pending or expired invitation can be sent again, and a pending one can be cancelled |
| Your invitation | Anyone with an invitation link | A page, with no sign-in needed, where the invited person creates their account, or signs in to add the new access to the account they already have |
| My results | Patient, guardian | Every released marker with its latest value, the range, a status and a small trend. A marker opens a chart of every value over time with the range as a band, a table of the values and the doctor's comments | None |
| Results review | Doctor, PA, longevity coach | Files waiting for entry, reports to review, and recently released ones. A report shows each value, the value as the lab reported it, the range and a status. A doctor comments on markers and releases. A longevity coach sees released reports only | None |
| Add results | PA, doctor | Pick the patient, the sample date and optionally the lab's file, then enter each value with its unit. Values in another unit are converted to UK units, and the original is kept | None |
| Results sign-offs | Every results sign-off, newest first, with the date, the patient, whether it was action or no action, who signed it, who ordered the tests and whether another doctor signed. Filter by dates. Built | Admin | None |
| Activity | Who opened or changed a patient's record, and when: date, person and role, what was done, and the patient's name. No clinical values. Newest first, fifty at a time. Built | Admin | None |
| App frame | Everyone signed in | Menu, a bell for notifications, a location chooser (clinic only), and an account menu showing name and role, with sign out and, for people with both views, a switch between clinic and patient |

**First planned, patient and guardian** (status as of 4 December 2026)

| Page | What it does | Uses another system | Status |
| --- | --- | --- | --- |
| Lab orders | List orders, pay, show the barcode, follow progress | Stripe | Built |
| Upload results | Send PDFs from another lab, for example abroad: up to 5 files each time, PDF only, in the name the patient registered with | AI extraction (provider to be chosen) | Planned, left for later on purpose. Shown as "Coming soon" |
| Prescriptions | Current medicines; request a repeat for a fee | Stripe, GoHighLevel | Built |
| Appointments | Upcoming visits, and booking with the care team | Google Calendar | Built |
| Ask the clinic | Send a question, read replies and write back | Clinic Hub | Built |
| Letters and documents | Read what the clinic has shared, and sign what the clinic asks them to sign | None | Built |
| Privacy and consent | See and change consents, notification choices | GoHighLevel reads the choices | Built |

**First planned, clinic** (status as of 4 December 2026)

| Page | What it does | Roles | Uses another system | Status |
| --- | --- | --- | --- | --- |
| Patient list | Find a patient and open their record | The whole clinic team | None | Built |
| Registration form | Shown in place of the whole portal to a new patient until they complete it: personal details, next of kin and GP, about you, main concerns and health goals, photo ID and consent | Patient (new patients only), or a guardian who can act for a child | None | Built |
| Registration (on a patient's record) | The answers, who completed them and when. The team can open the photo ID; a PA or admin marks it as checked | Everyone who can open the record; PAs and admins to mark the ID checked | None | Built |
| Lab orders | Create and follow orders | Doctor, PA, admin | Stripe, lab partner | Built; sending the order to TDL waits for TDL |
| Safeguarding alerts | Add and review alerts | Doctor adds and closes; doctors, nurses, longevity coaches, PAs and admins read | None | Built |
| Team and settings | Invitations, and each doctor's GMC number. The clinic's panels and fees, and booking settings and locations, have their own pages | Admins; PAs and doctors for the invitations they may send | None | Built. Suspending a team member from a screen is not built yet (flow 13) |

Each person sees only the menu items their role can use (4 December 2026). The database still decides what each can open, so a hidden item is a convenience, not the protection.

**Questions**

1. Do the proposed roles per clinic page match how the team works?
2. Answered: a guardian who looks after several patients chooses between them from the top bar.
3. Which pages matter most for the first release, in order?

## Profile and account settings

Every person has a profile page. It is where they look after their own account, and nothing there can change what they are allowed to see.

| Tab | Who | What they can change | What is kept, and where |
| --- | --- | --- | --- |
| Details | Everyone | Photo, full name, phone | Name and phone in the account record. The photo in private storage, one per person |
| Your record | Patients | Nothing: read only | The clinic's own record of the patient. Changes go through the clinic |
| People you look after | Guardians | Nothing: read only | The guardian links the clinic has confirmed |
| Work profile | Staff | Nothing: read only | Job title, role, GMC number (doctors), locations and status, managed by an admin |
| Signature | Doctors | Upload or replace the signature | A separate private storage area that only that doctor can read |
| Notifications | Everyone | Email and portal, for results, payments, appointments and messages | One saved choice per topic and channel |
| Security | Everyone | Password, sign-in email, sign out other devices | The sign-in service, which holds the password safely and never shows it |

**Rules the screen follows**

- A photo is a JPEG, PNG or WebP. A large photo is made smaller in the browser, to 2 MB at most. HEIC from an iPhone has to be saved as JPEG first.
- A name has up to 120 characters. A phone number has up to 30 characters, with digits, spaces, plus, brackets and hyphens only. The database enforces this, not only the screen.
- A signature is 1 MB at most, and it is stored where no one else can read it, including patients, PAs and admins.
- A change of sign-in email is confirmed by a link, and the old address is told, so a stolen session cannot change it quietly. When it is confirmed, the account record is updated by itself.
- Every change to the account record is written to the permanent log, without its values.

**What changed behind the scenes**

- **Account record:** limits on name and phone, and an automatic update of the stored email when the sign-in email changes.
- **Photos:** each person can store one photo, at a fixed place only they can write to. The clinic team can see patients' photos, and anyone signed in can see staff photos.
- **Signatures:** a new private storage area, with its own rules, readable only by the signer.
- **Emails:** five sign-in emails now have the clinic's look, including a notice to the old address when the sign-in email changes.

**Questions**

1. May a patient change their own phone and contact email?
2. Who may see a patient's photo, and should patients see staff photos?
3. Answered: only doctors sign letters.

## Sign-in, sessions and passwords

Sign-in uses an email address and a password. There is no public sign-up: the clinic creates every account.

| Rule | What people experience |
| --- | --- |
| Password strength | At least 12 characters, with a lower-case letter, a capital and a number |
| Wrong details | One message for every failure, "We could not sign you in", so nobody can tell whether an address has an account |
| Too many attempts | Sign-in pauses for a few minutes after repeated tries. Password reset is limited in the same way |
| Staff sessions | Signed out after 12 hours, or after 30 minutes with no activity |
| Patient and guardian sessions | Signed out after 7 days, or after 2 hours with no activity |
| Being signed out | The person lands on the sign-in page with "You were signed out to protect your account. Please sign in again" |
| While working | An open screen keeps the session alive every few minutes while the person is active, and ends it once they stop |
| Forgot password | An emailed link, valid once, opens a page to choose a new password |
| Change password | In the profile. The person enters the current password first. Every other device is signed out, and an email tells them the password changed |
| Change sign-in email | In the profile, with the current password. A link goes to the new address to confirm, and the old address is told when the change is made |
| Other devices | A button in the profile signs the account out everywhere else, for a lost device or a shared computer |

**Email.** The sign-in emails (reset link, change of email, security code, and the notices that the password or email changed) are sent by the sign-in service through Resend, from an address on a test domain for now. They move to the clinic's own domain once it is verified.

**Not built yet.** Two-step verification for staff, and a check that a person is not a robot on the sign-in form. Both wait until the clinic has accounts to enrol.

**Questions**

1. Are the session lengths right? A shorter staff session is safer; a longer one is less disruptive.
2. Should staff sign in with a second step (a code from an authenticator app)? For everyone, or only doctors and admins?
3. Password or emailed sign-in link? The prototype showed a link; the build uses a password.
4. Who may reset a staff member's password: the admin, a PA, or only the person themselves?
5. Should shared computers at the clinic be treated differently, for example a shorter idle limit at reception?

## User flows

Each flow names who acts, the steps, whether it needs data from another system (**Data in/out**) or sends an email (**Email**), its status, and the questions for the clinic. Where the clinic has not yet decided how something works, the step says "proposed".

| # | Flow | Status | Other system | Email |
| --- | --- | --- | --- | --- |
| 1 | Create an account | Built | None | Yes |
| 2 | Sign in and reset a password | Built | None | Yes |
| 3 | Order bloods and pay | Built; Stripe needs the clinic's keys; sending the order to TDL waits for TDL | Stripe, lab partner | Built |
| 4 | Results by lab feed | Planned | Lab partner | Proposed |
| 5 | Results by PDF import | Built without AI: values entered by hand | None | Yes (inbound) |
| 6 | Doctor reviews and releases | Built | GoHighLevel | Built |
| 7 | Patient reads results and trends | Built | None | No |
| 8 | Request a repeat prescription | Built; Stripe needs the clinic's keys; the SignatureRx connection is built but switched off until its security review is done | Stripe | Yes |
| 9 | Ask the clinic | Built | Clinic Hub | Built |
| 10 | Booking and the diary | Built | Google Calendar | Yes |
| 11 | A guardian acts for a patient | Built; the guardian's email is a template, not yet sent | None | The invitation is built |
| 12 | Safeguarding alert | Built | None | No |
| 13 | A team member leaves | Built: Switch off under Team and settings | None | No |
| 14 | Update your profile and sign-in details | Built | None | Yes |
| 15 | Patient feedback after an appointment | Built | GoHighLevel for sending | Yes |

### 1. Create an account

**Who:** a PA or an admin invites; the new person accepts. **Status:** built.

1. On Team and settings, the PA or admin chooses what kind of invitation to send. PAs can invite patients and guardians. Admins can invite anyone: patients, guardians and team members (doctor, PA, longevity coach, nurse or admin).
2. For a patient or guardian, they choose a patient already in the clinic's records, or add a new patient with a name and date of birth. A guardian invitation also says how the guardian is related and whether they can act for the patient. A team invitation says the role and job title.
3. For a patient invitation, the address should be the one in the patient's record. If it is different, the sender sees a warning and has to switch on "Send to this address anyway" before the invitation goes. A new patient takes the address from the invitation.
4. The system emails a one-time link, valid for 3 days. The email never says who the patient is or anything clinical. When a doctor or an admin is invited, the other admins get a notice in the portal bell. When a guardian who can act for a patient is invited, the other PAs get one.
5. The person opens the link. For a patient or guardian, they are asked for a date of birth: their own for a patient, the patient's for a guardian. After five wrong dates the link is cancelled and the sender is told. If they have no account, they enter their name and choose a password. If they already have an account, they sign in and press one button to add the new access to it, for example a doctor who is also a patient.
6. The system checks that the link is unused and has not expired, that the person who sent it can still invite, that the address matches, that the date of birth matches (patient and guardian), and that the patient record has no account yet. It then adds the role or link, activates the account and tells the person who invited.
7. A patient added after 19 November 2026 lands on the registration form, the same one the clinic sends from Semble, and cannot use the portal until they have completed it (see below). Everyone else lands on their home page.

**The registration form (built, 19 November 2026).** A new patient completes it once, for themselves; for a child, or a patient with no account of their own, a guardian who can act completes it; an adult with an account completes their own (3 December 2026). It asks for their title, address, gender and phone; their next of kin (name, relationship, telephone) and GP (name, practice and address); their sex at birth and occupation; four questions on why they are coming and their health goals; and a photo ID (passport or driving licence, PDF, JPEG or PNG up to 10 MB). It ends with the consent: that their details are accurate and they agree to the Privacy Notice and the Terms of Treatment and Fees, a choice not to receive news and insights from the doctors, and a consent to WhatsApp messages about their care, which turns WhatsApp on for them. Their name, date of birth and email come from the invitation and are shown, not typed again. What they answer is kept as a permanent copy of the form in Submitted forms, as a Registration section on their record, and fills any gap on their record (address, phone, sex at birth, gender) without overwriting what is there. The photo ID is kept for good in a private store that only PAs and admins can open; opening it is written to the activity log, and a PA or admin marks it as checked once they have compared it with the patient. Patients who already existed, including those who come over from Semble, do not complete it. A patient with no account of their own, such as a child managed by a guardian, is registered by a guardian who can act for them (built, 3 December 2026); whether a child needs their own photo ID is still open (question 35).

A PA or admin can send an invitation again, which cancels the old link, or cancel it. Nobody else can invite. There is no second approval for doctors or admins, but every invitation and every access it grants is in the permanent log under the inviter's name.

**What each invitation needs.** Use this table whenever you ask about an invitation: it says what the sender must give, and what the invited person must give.

| Invitation | Who sends it | The sender gives | The invited person gives | Notice to others |
| --- | --- | --- | --- | --- |
| Patient | PA or admin | Email address (it should match the patient's record). Either a patient already in the records, or a new patient: first name, last name and date of birth | Their own date of birth, their name and a password (or their password, if they have an account) | None |
| Guardian | PA or admin | Email address. The patient. How the guardian is related (parent, carer or power of attorney). Whether they can act for the patient. The guardian's name is optional | The patient's date of birth, their own name and a password (or their password, if they have an account) | If the guardian can act, the other PAs |
| Doctor, PA, longevity coach or admin | Admin only | Email address. The role. Job title and name are optional | Their name and a password (or their password, if they have an account). No date of birth | If a doctor or an admin, the other admins |

For a new patient the clinic reference (SC- and six digits) is made automatically. Every invitation is logged under the sender's name.

**Email:** the invitation, sent through Resend. It carries no clinical information. **Data in/out:** none from other systems.

**Questions:** are the notices in the portal bell enough when a doctor, an admin or a guardian who can act is invited, or should they go by email, or need a second person to approve? Should a doctor be able to invite their own patients? Should a patient get an account at their first visit, or only when the clinic first orders bloods?

### 2. Sign in and reset a password

**Who:** anyone with an account. **Status:** built.

1. The person enters email and password. The system sends them to the clinic portal (staff) or the patient portal (patients and guardians).
2. If the account is suspended or has no role, they see "This account does not have access" and are signed out.
3. If they forgot the password, they ask for a link. The reply is the same whether or not the address has an account.
4. The link opens a page to choose a new password, then signs them in.

**Email:** the reset link, sent by the sign-in service through Resend. It works from a test domain today and moves to the clinic's domain later. **Data in/out:** none.

**Questions:** none beyond those under sign-in.

### 3. Order bloods and pay

**Who:** a doctor or PA creates the order; the patient (or a guardian who can act) pays. **Status:** built, except sending the request to TDL. Online payment starts when the clinic's Stripe keys are added.

1. From a patient's record, the doctor or PA picks a panel and how the sample is taken: at a TDL collection point, or with a TDL home kit. Only panels allowed for the patient's sex at birth are offered. The due date is the appointment date minus 14 days. Notes for the lab can be added; they are for the team only, and the patient cannot read them.
2. The price is the panel price plus the fee for the way chosen, set by an admin under Lab orders, then Panels and fees (starting values £45 at a TDL site and £15 for a home kit, to be confirmed). The same screen holds the list of panels, and an admin can load the whole list from a spreadsheet: it is checked and shown first, and nothing is deleted. It is fixed on the order when it is made. The patient is told by email, and by WhatsApp if they have it on. The message does not name the panel.
3. The patient sees a "bloods due" banner and opens the order. It shows the due date, how the sample is taken, whether to fast and how to prepare.
4. The patient pays through Stripe. Until then there is no barcode. An order not paid after 3 days gets a reminder, and another after 7 days. An order still unpaid after 30 days closes by itself: it is cancelled, stays on the record, and the patient is told (decided 18 November 2026).
5. Stripe confirms the payment. The order becomes "paid", gets its own barcode, and the patient gets a receipt. The barcode is shown in the portal.
6. When the sample has been taken, a PA or doctor records it and the order becomes "sample taken". An order nobody has paid for can be cancelled. An admin can refund a paid order in full from the orders screen: the whole payment goes back to the patient's card, the patient is told, and the order stays on the record as cancelled and refunded. A refund made in Stripe's own dashboard is recorded in Clinic Hub too. A part refund, or a refund once results are in, is decided in Stripe, and admins are told when one is made there.
7. When results arrive (flows 4 and 5), the order becomes "results in", then "reviewed" after a doctor's review.

**Not built yet.** Sending the electronic request, or the home-kit request, to TDL; the request form as a printable PDF; matching results by the order's barcode; a check that the results cover everything ordered. These wait for TDL's answer on how it takes electronic orders from another system.

**Cycle guidance.** For a patient whose sex at birth is female: with regular periods, the sample is taken on day 21 of the cycle; with irregular periods or none, any day. If sex at birth is missing, the order stops and a PA is told. It is never guessed.

**Data in/out:** Stripe, for the payment. The clinic never stores card details. Stripe sends a confirmation message that Clinic Hub records once, so a payment is never counted twice. The lab partner receives the barcode and panel (proposed). **Email:** built: a message when the test is ordered, a payment receipt, the unpaid reminders after 3 and 7 days, and a refund notice, by email and WhatsApp through GoHighLevel (or Resend without it), following the patient's choices. Blood test reminders before the appointment are built and switched on once the clinic agrees the wording.

**Questions:** how are barcodes created, by Clinic Hub or by the lab? Are the site and home-kit fees fixed, and who pays TDL?

### 4. Results by lab feed

**Who:** the lab partner (automatic), then the PA or doctor. **Status:** planned.

1. The lab partner sends results electronically. TDL is named in the data model as a source.
2. Clinic Hub stores the message first, then processes it. The unique event number stops a result being processed twice.
3. The system matches the barcode to an order and creates a report with one line per marker, using the clinic's shared marker list so trends work across labs.
4. The report waits for review. The patient cannot see it.

**Data in/out:** inbound from the lab partner. Every exchange is logged: what moved, when, and whether it worked. **Email:** none.

**Questions:** which labs will send a feed, and in what format? What happens to a result with an unknown barcode or marker? Who is alerted when a feed fails?

### 4a. A lab posts a report to Clinic Hub

**Who:** a blood or stool lab (automatic), then a PA, then a doctor. **Status:** built. It is switched on for a lab only when the clinic sets that lab's secret.

1. Each lab has its own address, ending in its short name, and its own secret. The lab posts the PDF with the patient's name, email and date of birth, once for each report.
2. Clinic Hub checks the secret. A wrong secret is refused, and an address with no secret set does not exist.
3. If exactly one patient has that email and date of birth, and the name the lab wrote agrees with theirs, the PDF is filed under them. If none or more than one does, or the name differs, the PDF waits in the import queue as "needs matching", with what the lab wrote beside it. The name is only a check, never used to find a patient.
4. The PA and the clinic inbox are told that a report has arrived, by a link only and never a name. A PA matches a waiting file by choosing the patient, then enters the values (flow 5, step 4).
5. Nothing is released and no value is read from the PDF. A report sent twice is kept once.
6. A PA or admin can turn a waiting file away, with a short reason (for example, the person is not a patient). It is archived with that reason and nothing is deleted. If a file was matched to the wrong patient and no values have been entered from it yet, "Wrong patient" sends it back to the queue.
7. A lab file nobody has matched is kept until someone on the team clears it (3 December 2026). A file a PA or admin turned away has its PDF removed 30 days later and the lab's name, email and date of birth cleared. The record that it arrived stays. Once a PA has entered the values from a lab file, the lab's name, email and date of birth are cleared too, and the PDF stays as part of the patient's record. A lab that sends the same report again is told it is a duplicate. This runs once a day.

**Data in/out:** inbound from the lab; the PDF holds health information, so each lab needs a data-processing agreement. A file over about 4.5 MB cannot be posted to Vercel, so a lab with larger files must send a link instead (not built). **Email:** an alert to the clinic inbox, with no patient details.

**Questions:** which lab sends first, and in what format? Does the lab sign what it sends, and does it retry? Who signs the data-processing agreement with each lab?

### 5. Results by PDF import

**Who:** the patient uploads, or a PDF arrives by email; a PA checks. **Status:** built without the AI step. A PA enters each value by hand from the lab's report. The AI reading is planned for later. A patient's own upload from the portal is planned too: PDF only, up to 5 files each time (a patient can upload again later), and the name on the report must match the name the patient registered with. A PA checks it is complete. Staff can add PDF, JPEG or PNG files up to 10 MB.

1. A PDF arrives: a PA or doctor attaches it when adding results, or (planned) the patient uploads it or the clinic's inbox forwards it.
2. The file is stored privately and appears in the import queue as "needs match".
3. Planned for later: an AI tool reads the file and proposes each value with a confidence level (high, medium or low). Today this step is done by hand.
4. A PA picks the patient, the sample date and the lab, and enters each value with the unit on the report. A value in another unit is converted to the clinic's UK unit, and the original value and unit are kept next to it. Each value gets a status: low or high against the range, borderline when it is inside the range but within 5% of an edge, otherwise in range. A doctor sets critical.
5. On sending, a report is created and waits for the doctor (flow 6). Nothing is visible to the patient yet.

**Data in/out:** a document reader sends the PDF's text to an AI provider and receives the values back. The provider is not chosen yet, and the file contains health information. **Email:** inbound only, the clinic's results inbox.

**Questions:** which AI provider, and what data-processing terms does the clinic accept? Which email address receives PDFs, and who owns it? May a patient's own upload, with no check by the clinic, ever count as a result? How long are the original PDFs kept?

### 6. Doctor reviews and releases

**Who:** a doctor. **Status:** built, except the message through GoHighLevel.

1. The report appears under "To review" on the Results review page.
2. The doctor checks each value against the lab's range and earlier results, and may add a comment to a value or a note to the whole report.
3. The doctor signs the report off: "action needed", with the action described, or "no action needed". The patient sees nothing yet. Releasing is a second step, by a doctor only and normally after the patient has been seen; any doctor may release what another signed, and both names are kept. The system records who signed off and when, and who ordered the tests. Another doctor may sign off when the ordering doctor is away; the record then shows it was a different doctor. Reports from outside labs with no order (GutMap, Nordic, Regenerus and others) are signed off the same way. The sign-off is for the team only, and nobody can change it afterwards (CQC, 12 November 2026).
4. The patient is told a result is ready, through the bell in the portal and by email ("A new result is ready in your portal"). The email holds no value or verdict, only a sign-in link, and it is not sent if the patient has switched results emails off in their profile. WhatsApp goes alongside the email once the clinic's messaging system is connected.
5. The order is marked reviewed.

**Data in/out:** the email is sent by Clinic Hub through Resend, as one of the portal's own messages. Once GoHighLevel is connected, patient notices go through it instead, with WhatsApp alongside. **Email:** "A new result is ready in your portal". It never contains a value or a verdict, only a prompt to sign in.

**Questions:** may a PA release normal results, or only doctors? Is a second doctor needed for critical values? How soon must a doctor review a report, and who is alerted if one waits too long? Should the doctor see a draft of the patient's view before release?

### 7. Patient reads results and trends

**Who:** a patient, or a guardian. **Status:** built.

1. The patient opens "My results" and sees released reports, newest first.
2. Each marker shows its latest value, the range, a status and a small trend.
3. A marker opens a chart of every released value over time, with the range as a band, a table of the values and the doctor's comments.

**Data in/out:** none. **Email:** none.

**Questions:** should patients see the lab's range or the clinic's own optimal range? Do some markers need a hold-back, for example HIV or fertility? How do we show a critical value without a comment?

### 8. Request a repeat prescription

**Who:** a patient or a guardian who can act (a PA for a patient is allowed by the database; the clinic screen for it is not built). **Status:** built, replacing the clinic's Typeform. Online payment starts when the clinic's Stripe keys are added.

1. The patient chooses up to ten medicines: their current medicines, medicines on the clinic's list, or one typed in when it is not listed. Each is for one or two months' supply (Dr Schoeman, 10 November 2026).
2. They say whether a future appointment is booked; the portal answers yes for them when it can see one. With none booked they are asked whether they would like to book, and pointed to booking. It does not block the request.
3. For a weight-loss medicine (Mounjaro, Ozempic, Wegovy, semaglutide) they answer whether they are still losing weight, how much in the last month, and whether they have side effects.
4. They review the request, then pay the £30 administration fee on Stripe's own page. Without Stripe keys the request is sent unpaid and the clinic arranges the fee.
5. When Stripe confirms the payment, admins, PAs and the patient's doctors are told in Clinic Hub, the clinic inbox is emailed, and the patient gets a receipt.
6. A doctor or PA approves, declines (with a reason the patient reads in the portal) or marks it sent to the pharmacy, after prescribing in SignatureRx, which a doctor can now do from the request page once that connection is switched on. The patient is told at each step, without the note or any medicine named. For a declined request whose fee was paid, an admin can refund the whole fee from the request page, and the patient is told. A refund made in Stripe's own dashboard is recorded too.
7. An unpaid request can be withdrawn by the patient side, a doctor or a PA. Without online payment, the team is told of each new request as it arrives.

Doctors add a patient's medicines on the record, with the day each supply starts and how long it lasts, and renew, pause or stop them there. Admins and doctors keep the clinic's medicine list, which starts with the Typeform's list. Patients are reminded three weeks before a prescription runs out: on the home screen, on the Prescriptions page, and by a daily email or WhatsApp, unless a repeat for it is already on its way.

**Data in/out:** Stripe is told the amount and the request's reference only, never a name, email or medicine. Prescribing itself is done in SignatureRx. From an approved request, a doctor can create the prescription there, typing their signing PIN, which Clinic Hub passes straight on and never keeps. It needs the patient's address, date of birth, sex, phone, email and country on the record, and it is switched off until a security review is done and SignatureRx's live credentials are in place. **Email:** receipt, each status change, the clinic alert and the three-week reminder, none naming a medicine.

**Questions:** should "no future appointment" block a request rather than warn? Could PCCA's Nexa portal or SignatureRx take approved repeats automatically? For SignatureRx: can a draft be saved without the doctor's PIN? How does each doctor get their integration code? Which events can SignatureRx send us when a prescription changes? What does each prescription cost, and who tops up the balance? Is a data processing agreement needed?

### 9. Ask the clinic

**Who:** a patient, or a guardian who can act. **Status:** built.

1. The patient writes a subject and message, and marks it routine or important. The page says it is not for emergencies and points to 999, A&E and NHS 111.
2. The clinic inbox is emailed that a question is waiting, with no details. The team sees it under Questions in Clinic Hub, and on the patient's record.
3. A team member who can open the patient replies. The patient is told by email, WhatsApp unless they have it off, and the portal bell, without the words of the reply.
4. The patient can write back; the team can close the conversation when nothing more is needed.

**Data in/out:** none outside Clinic Hub, apart from the notices. **Email:** an alert to the clinic inbox, and a reply notice to the patient.

**Questions:** how quickly does the clinic aim to reply, and who on the team answers which questions?

### 10. Booking and the diary

**Who:** patients, the team, and new patients booking online. **Status:** built. The full guide is under User flows, "Booking and the diary".

1. Each clinician sets their weekly hours and connects their Google Calendar. An admin sets which appointment types are offered online.
2. A patient books with the clinicians on their care team. The team books for any patient they can open. A new patient books on the clinic's public page: the initial consultation only, no deposit, at least a day ahead.
3. The diary shows every clinician's bookings to the whole team. Each booking goes into the clinician's Google Calendar with the clinic reference only, and the patient gets a confirmation.
4. Patients cannot cancel or move a booking. The team does it from the diary, and the patient is told. A doctor, PA or admin can mark a no-show, and a PA or admin can undo it.
5. A new record made by an online booking that looks like someone already on the books is flagged, and nobody is merged automatically. A new patient not checked after two working days is reminded to the team.
6. When an appointment needs bloods, the due date is 14 days before it.

**Data in/out:** Google Calendar, one way out. **Email:** the booking confirmation, which mentions the 48-hour policy.

**Questions:** which appointment types need bloods, and is 14 days right for all? Is the initial consultation the only type to offer online?

### 11. A guardian acts for a patient

**Who:** a PA verifies; the guardian then uses the patient portal. **Status:** built (first marked planned). The guardian is invited from Team and settings, and a PA or admin removes a guardian from the patient's record.

1. A PA or admin sends a guardian invitation, saying how the guardian is related (parent, carer or power of attorney) and whether they can only view or can also act (pay, request, ask). The guardian confirms the patient's date of birth when accepting.
2. Accepting creates the verified link. A guardian who can act also registers a child, or a patient with no account of their own.
3. The guardian signs in and sees the patient's portal, with the patient's name at the top. A guardian of several patients chooses between them from the top bar.
4. A guardian who can only view sees no action buttons.

**Data in/out:** none. **Email:** the invitation. A separate message when a link is created is written as a template and not sent yet.

**Questions:** what age and consent rules apply, for example under-18s and the move to adult access? Can one PA create a link alone, or is a second approver needed before "can act"? Does a guardian of several patients need a switcher? Can a patient see and remove a guardian?

### 12. Safeguarding alert

**Who:** a doctor. **Status:** built (first marked planned). Alerts are on the patient's record, and the Safeguarding page lists them.

1. A doctor adds an alert to a patient's file with a type, severity (low, moderate, high), a note and a review date.
2. Doctors, nurses, longevity coaches, PAs and admins can read alerts, so whoever speaks to a vulnerable patient knows. Only doctors add or close them. Patients and guardians never see them.
3. The alert is reviewed on its date and then closed.

**Data in/out:** none. **Email:** none.

**Questions:** should a PA see that an alert exists, without its content? Who is reminded when a review date arrives?

### 13. A team member leaves

**Who:** an admin. **Status:** built (4 December 2026).

1. Under Team and settings, the admin presses "Switch off" beside the person and confirms.
2. Access to every clinic screen and record ends at once, even if the person stays signed in. Their history and audit trail remain.
3. The account is suspended and their Google Calendar access is withdrawn. Nothing is deleted. "Switch back on" restores it.

**Data in/out:** none. **Email:** none.

**Questions:** should the admin also remove the person from GoHighLevel and Semble from here, or is that a separate step? Should a leaver's tasks be reassigned automatically?

### 14. Update your profile and sign-in details

**Who:** anyone signed in. **Status:** built.

1. The person opens Profile from the account menu (top right).
2. In **Details** they change their photo, name and phone. A large photo is made smaller in the browser before it is sent. A photo in HEIC format has to be saved as JPEG first.
3. In **Notifications** they choose, per topic and for email and for the portal, what they want to hear about. A choice that has never been saved counts as on.
4. In **Security** they can change the password (the current one is asked for, and every other device is signed out), ask to change the sign-in email (a link goes to the new address, and the old address is told when it changes), or sign out other devices.
5. Patients also see the clinic's record of them, read only. Guardians see the patients they look after. Staff see their work details, and doctors can store a signature for letters that only they can read.

**Data in/out:** none from other systems. **Email:** the password changed notice, the email change confirmation, and the email changed notice, all sent by the sign-in service.

**Questions:** may patients change their own phone and contact email, or only the clinic?

### 15. Patient feedback after an appointment

**Who:** the patient, or a guardian who can act; admins, PAs and the patient's doctors follow up. **Status:** built (Dr Schoeman's CQC email of 8 November 2026, point 1).

1. One to three days after an appointment, a daily job asks the patient for feedback. It counts a visit marked completed, or one still booked or confirmed once it has ended, because the diary sync does not mark visits completed yet. Cancelled visits and no-shows are left out. The survey goes by email, and by WhatsApp unless they have it off. A patient is asked at most once every 90 days, and only if they or a guardian can sign in. One reminder goes three days later. A survey closes after 30 days.
2. In the portal they answer: how likely they are to recommend the clinic (0 to 10), what went well, what could be better, whether they would like to be contacted, and whether their comments may be used without their name as evidence.
3. The answer is rated. 9 or 10 is green (positive). 7 or 8 is amber (mixed). 0 to 6, or asking to be contacted, is red (needs attention).
4. Patients who give positive feedback (9 or 10) are offered the clinic's Google review link. Others are thanked and told someone from the clinic will be in touch, as every amber and red answer is followed up. This is the clinic's decision (12 November 2026), taken knowing that Google's review policy and the CMA's guidance on reviews discourage asking only satisfied patients, and that the clinic carries that risk.
5. Amber alerts admins and PAs, with a follow-up due within two working days. Red also alerts the patient's doctors, with a follow-up due the same working day. Working days skip weekends and bank holidays in England and Wales. The clinic inbox is emailed with a link, never a name or a comment.
6. On the Feedback screen the team sees what is waiting, contacts the patient and records what was done and the outcome. A follow-up cannot be changed once recorded.
7. For the CQC, the Feedback screen downloads positive feedback the patient agreed may be used, without names, and a full log with follow-ups. Before a comment goes into the evidence download, an admin, PA or doctor checks it names nobody and says nothing about the patient's health, and marks it checked. Every download is written to the activity log.

Every form a patient sends (feedback, repeat requests and questions to the clinic) is also kept on their record as asked and answered, in **Forms** in the portal and **Submitted forms** on the clinic record. Nobody can change or remove one. Nurses and longevity coaches see the record's other forms but not feedback, which may be about them.

**Data in/out:** messages go through GoHighLevel, or Resend without it, naming nothing about the visit. **Email:** the survey, the reminder, and the follow-up alert to the clinic inbox.

**Questions:** are 9 to 10, 7 to 8 and 0 to 6 the right bands? Who should own follow-ups day to day? What is the clinic's Google review link? Should video calls be included as well as visits?

### 16. Connect a wearable

**Who:** the patient, or a guardian who can act for them; the clinic team reads the figures. **Status:** built for Oura and WHOOP; it needs each provider's keys, which the clinic's builder holds. Garmin and Withings are not built.

1. On **Wearables**, the patient reads what is shared and agrees to "Connecting my wearables". This is a consent like the others on Privacy and consent, recorded with the wording's version. The wording is a first draft for the clinic to review and expand.
2. They press **Connect Oura** or **Connect WHOOP**, sign in at the provider and allow access to their daily figures only. Clinic Hub never sees their provider password.
3. Once a day Clinic Hub reads each linked account and saves one figure per day for sleep, sleep score, readiness or recovery, resting heart rate, heart rate variability, steps, active minutes, blood oxygen, temperature change and VO2 max, as far as the provider offers them. The first read happens at once and goes back 30 days.
4. Figures read this way show the device's name and sit next to readings typed in by hand. A patient cannot remove one: they disconnect instead.
5. **Disconnect** stops the reading and removes the stored access. Withdrawing the consent does the same for every wearable, at the next daily run. Figures already saved stay on the record.
6. If a provider stops accepting the link, the screen asks the patient to connect again.

**Data in/out:** inbound from Oura and WHOOP. The stored access codes are encrypted and never shown to anyone. The figures are health information. **Email:** none.

**Questions:** may the care team see wearable figures for patients who have not agreed? (no: it needs the consent.) Which devices do patients use, and which should come next? Should the team be alerted to a worrying trend, or only see the figures? Who reviews the consent wording and the privacy notice?

## Integrations

Clinic Hub connects to the systems below. Each row says whether that connection is built and what it still needs. Every exchange with an outside system will be logged: what moved, in which direction, when, and whether it worked.

| System | Used for | Data direction | What is exchanged | Status |
| --- | --- | --- | --- | --- |
| Supabase | The database, sign-in and private file storage | Both | Everything Clinic Hub stores | Built. Region and data processing agreement to be confirmed |
| Vercel | Hosting, page-speed measures, visit counts | Out | Page address (without query), device and performance data. No cookies | Set-up in progress |
| Stripe | Payments for bloods, repeat-request fees, saved cards and late cancellation fees | Both | Payment amounts and a reference. The clinic never holds card details | Built for bloods and repeat fees; saved cards built and not yet switched on. Needs the clinic's keys |
| Lab partners (TDL is named) | Results by electronic feed; barcodes | In (and out, proposed) | Results per marker, with the barcode that links them to an order | Planned |
| Lab report webhook | A lab posts a PDF with the patient's name, email and date of birth | In | The PDF and those three details. A PA enters the values | Built; needs a secret per lab and a data agreement |
| GoHighLevel | Patient email and WhatsApp (as texts its plug-in diverts), tasks, invoices, marketing | Out | Contact details and message text; never a result value | Built; needs the clinic's key |
| Semble | To be replaced entirely: notes, bookings, letters and follow-up now live in Clinic Hub | In | Records to move across | Migration planned |
| SignatureRx | Prescribing, signed by the doctor with a PIN | Out | An approved repeat request as a prescription, and its state back when a doctor or PA asks | Built, off by default, staging only |
| Resend | Email from Clinic Hub and the sign-in emails (invitations, password reset, security notices) | Out | Only links and neutral wording. No clinical values | In place on a test domain. It moves to the clinic's own domain later |
| AI document reader | Reads values from imported PDFs | Both | The PDF's content out; proposed values back | Planned. Provider not chosen |
| Anthropic (Claude) | Drafts a consultation letter from the doctor's note, for the doctor to check and sign | Out and back | The note with the patient's surname, date of birth, address, phone, email and clinic reference taken out, and their first name; the draft back. Each request is logged | Built, off until the data agreement is signed |
| AssemblyAI (EU) | Transcribes call recordings; replaces Fathom | Out and back | A short-lived link to the audio out; the transcript back, then deleted there | Built; needs the clinic's key and data agreement |
| Oura and WHOOP | A patient's daily figures: sleep, heart rate, steps and similar | In | The figures only, read once a day after the patient agrees. Access codes are encrypted | Built; needs each provider's app keys, and WHOOP's approval above 10 patients |
| Google Calendar | Each staff member's own calendar, and bookings added to it | Both | Event times and titles with the clinic reference, never a name | Built; needs the Google keys |

**How incoming messages are handled.** Stripe, the labs and GoHighLevel push messages to Clinic Hub. Each message is stored first, then processed, and its unique number stops it being applied twice. A failed message can be retried.

**Questions**

1. Which lab partners will send results, and in which format? Is TDL the first?
2. Answered: Fathom is replaced by call recording in Clinic Hub (decision 16).
3. Which system is the source of truth for bookings, and for patient contact details, GoHighLevel, Semble or Clinic Hub?
4. Which AI provider, where is it hosted, and does the clinic accept its data terms?
5. Does the clinic have an existing Stripe account, and is the lab fee passed through or invoiced separately?
6. Who in the clinic is the owner of each connection, for example whoever holds the GoHighLevel and Stripe logins?

## Emails and notifications

Every message has a template in the clinic's look. The sign-in emails (reset, change of email, security code and the two notices) are live through Resend on a test domain; most of the rest are built too, as the table shows. The Messages tab has the wording of each. The sender moves to the clinic's own domain once it is verified. Each message still needs the clinic's approval of its wording.

| Message | Sent when | To | Sent through | Status |
| --- | --- | --- | --- | --- |
| Password reset link | The person asks for a reset | The person | Sign-in service, sent through Resend | Live on a test domain |
| Email address change | The person changes their sign-in email | The old and the new address | Sign-in service, sent through Resend | Live on a test domain |
| Email changed notice | The sign-in email on an account changes | The address the account had before | Sign-in service, sent through Resend | Live on a test domain |
| Security code | A sensitive action asks the person to confirm it is them | The person | Sign-in service, sent through Resend | Template built; used when a sensitive action asks for it |
| Password changed notice | The password on an account changes | The person | Sign-in service, sent through Resend | Live on a test domain |
| Invitation | A PA or admin invites someone | The new person | Resend | Built. Sent from the invitations page |
| Bloods ordered, and reminders | An order is created; unpaid after 3 and 7 days; about 4, 2 and 1 weeks before an appointment that needs bloods | The patient | GoHighLevel, or Resend without it | Built. The reminders before the appointment are switched on once the clinic agrees the wording |
| Payment receipt | Stripe confirms a payment | The payer | GoHighLevel, or Resend without it | Built |
| A result is ready | A doctor releases a report | The patient | Resend, from Clinic Hub, following the patient's choice for results emails | Built. A guardian is not emailed yet |
| Repeat request received | Stripe confirms the repeat fee | The patient | GoHighLevel, or Resend without it | Built |
| Repeat request update | The request is approved, declined or sent | The patient | GoHighLevel, or Resend without it | Built. The reason for a decline is read in the portal |
| Repeat request paid | Stripe confirms the repeat fee | Admins, PAs and the patient's doctors in Clinic Hub; the clinic inbox by email | Resend | Built |
| Prescription running out | Three weeks before a supply ends, daily | The patient | GoHighLevel, or Resend without it | Built |
| Feedback survey, and one reminder | The day after an appointment is completed; three days later if unanswered | The patient | GoHighLevel, or Resend without it | Built |
| Feedback to follow up | A patient gives amber or red feedback | Admins and PAs (red: also the patient's doctors) in Clinic Hub; the clinic inbox by email | Resend | Built |
| Question answered | The team replies | The patient | GoHighLevel, or Resend without it, and the portal bell | Built |
| Guardian link created | A PA verifies a guardian | The guardian | Resend (proposed) | Template built and not sent yet. The guardian flow itself is built |
| Results PDF received | A PDF is emailed to the clinic's inbox | The import queue, not a person | The clinic's mailbox | Planned (inbound) |

**Who sends what.** Clinic Hub sends the emails that belong to the portal (sign-in, invitations, a result being ready) through Resend. GoHighLevel sends the clinic's own reminders, follow-ups and WhatsApp messages, and the clinic's team manage those there.

**In the portal.** The bell in the top bar shows notifications on four topics: results, payments, appointments and messages. Each person chooses, per topic, whether they also want email, and the portal. WhatsApp goes alongside email once the clinic's messaging system is connected. A choice that has never been saved counts as on, except WhatsApp for a patient who did not consent to it on the registration form. GoHighLevel reads those choices before it sends anything. Emails about sign-in security are always sent.

**Rules for every message**

- It never contains a result, a value, a diagnosis or a medicine. It says that something is ready and links to the portal.
- It closes with the same line: the clinic's phone, email and WhatsApp. Emails from Clinic Hub are signed "The Schoeman Clinic team" and open with "Dear" and the first name.
- It uses a neutral subject line, for example "You have a new message from The Schoeman Clinic".
- It is in British English, with no exclamation marks and no medical promises.
- Links lead to the sign-in page. Nobody is signed in by clicking a link in a message, except a password reset or an invitation, which work once.

**Questions**

1. Which domain and sender name should emails use, and who owns that domain's settings?
2. Do patients want SMS as well as email and WhatsApp? WhatsApp alongside email was confirmed on 3 December 2026.
3. Who approves the wording of each message? The closing line with phone, email and WhatsApp is agreed.
4. Should some messages ignore a patient's choices, for example a critical result?
5. Is there a reply-to address, and who monitors it?

## Open questions for the clinic

Six questions remain open, waiting on the clinic, TDL or Semble: 8, 9, 10, 12, 31 and 35. Questions 11 and 29 were settled on 18 November 2026 and are under Decisions already taken. They keep their original numbers. Under each one is what we heard on the call on 6 November, what we have learned since, and what we assume until the clinic answers.

The clinic answered the rest on 11 November. Those answers are under Decisions already taken, each marked as built or not built yet. The short question lists earlier in this document may still mention questions that are now answered.

**8. Bloods.** How are barcodes made, where are samples taken, and are prices fixed?

*What it decides: The ordering flow.*

> **Heard on the call, 6 November.** The TDL barcode is "quite complicated". We will ask TDL for the details we need.
>
> **Update, November.** Each order gets its own barcode, never a shared one, because the lab scans it to know which tests to run. It is most likely TDL's own request barcode; we confirm with TDL. No barcode is sent until the order is paid. Payment runs through the clinic's own Stripe account, not Semble Pay.
>
> **What we assume.** Prices come from the clinic's price list (flow 3). We hold the barcode design until TDL's requirements arrive. An unpaid order is not sent to the lab.

**9. Bloods.** Which labs send results electronically, in what format, and what happens to an unknown barcode or marker?

*What it decides: The lab feed.*

> **Heard on the call, 6 November.** Labs named: TDL, Nordic Health, Regenerus and GutMap. Today they email when results are ready and staff download the PDF into the patient record. We will ask each lab whether it has an API. Adding new labs and pharmacies must be easy.
>
> **Seen in the clinic's current plan (patient flow V8 and the emails since).** The options a patient chooses from are the clinic's own lab (not yet live; the patient pays the lab directly), TDL, a TDL home kit and "I have my own results". Randox, GutMapDx, Genova and Nordic also appear. Results are matched by barcode, then by surname and date of birth, and anything unsure goes to a PA.
>
> **Update, November.** TDL results already arrive in Semble automatically. Until TDL sends results to Clinic Hub directly, we copy them across through the Semble API. Every other lab goes through PDF entry, and patients abroad upload their own results.
>
> **What we assume.** Every lab goes through PDF import (flow 5) until a lab confirms an electronic feed. An unknown barcode or marker goes to a PA to match.

**10. Bloods.** Which AI provider reads PDFs, which terms does the clinic accept, which inbox receives them, and how long are originals kept?

*What it decides: PDF imports.*

> **Heard on the call, 6 November.** Patients abroad would upload their own results. The clinic converts units today with a general AI assistant.
>
> **Seen in the clinic's current plan (patient flow V8 and the emails since).** Own results are uploaded as PDF only, up to 5 files, in the name the patient registered with, and a PA checks they are complete.
>
> **What we assume.** A patient's own upload takes PDF only, up to 5 files each time. For now a PA enters every value by hand, and a doctor reviews before release. The AI reading comes later, and it will only suggest values that a PA confirms. Provider and inbox are still to be decided. Lab files from a webhook are kept 30 days if nobody matches them (flow 4a).

**11. Bloods.** Settled on 18 November 2026: only a doctor releases, one doctor is enough, and there are no hold-backs. See Decisions already taken.

**12. Bloods.** Which markers do you test, and what are your base units and ranges in UK units? When a lab's range differs from the clinic's, which one does the patient see? Is it right to call a value borderline when it is inside the range but within 5% of an edge?

*What it decides: How results are shown.*

> **Heard on the call, 6 November.** Results from US, Middle East and UK labs use different units, so they must be converted to UK units to compare like for like. The clinic will send its base units. We also need the list of markers with their ranges. Reworded after the call.
>
> **Seen in the clinic's current plan (patient flow V8 and the emails since).** Results are due two weeks before the appointment (about three weeks for Randox). The doctor's own limits for an abnormal result are still to come and may differ from the lab's range. HbA1c is held in mmol/mol, so "HbA1c above 6%" means above 42. Panels in use include GS5 (female hormone and metabolic, fasting), GS10 (male hormone, no fasting) and GS11 (comprehensive male health, fasting).
>
> **What we assume.** All values are converted to UK units when entered, and the original value and unit are kept. The conversions in use are the standard factors, and they are replaced by the clinic's list when it arrives. The patient sees the range held for each marker, with a status: low or high against the range, borderline within 5% of an edge, and critical only when a doctor sets it.

**29. Identity.** Answered on 19 November 2026 with the clinic's own registration form: the photo ID is required and kept, and the consent is part of the form. See Decisions already taken.

**31. Moving over.** What must move from Semble: historical PDFs, notes, contacts? Who in the clinic checks they are accurate? Which weekend suits for training the doctors and admin team? New after the call.

*What it decides: Migration and go-live.*

> **Heard on the call, 6 November.** We need a Semble login to see what its API can export. The change would be best done over a quiet weekend with training in advance, starting from clean data. A Christmas email about prescriptions should go to patients only, so the list needs to come from Semble, not the 1,400 contacts in GoHighLevel.
>
> **Update, November.** The Semble login has been shared, so we can now check what its API exports.
>
> **What we assume.** Nothing moves until we know what Semble can export.

**35. Registration form.** The clinic's Semble form is recreated and built. What is still open:

- For a patient under 18 or looked after: whether a child needs their own photo ID (today the form asks for the patient's), and whether the guardian's ID is wanted too.
- How patients who already exist, and those who come over from Semble, are handled. Today none of them completes it; how their details and photo ID are brought across is part of the Semble migration (question 31).
- Whether the answers should also become a clinical note. Today they are a permanent form and a Registration section on the record, not a signed note.
- Whether the choice not to receive news and insights from the doctors must reach GoHighLevel, which sends the marketing. Today it is kept in Clinic Hub only.
- The final addresses of the Privacy Notice and the Terms of Treatment and Fees, and the list of titles offered.

*What it decides: Whether the registration form covers everyone.*

> **What we assume.** Adult patients with their own account complete it themselves, and a guardian who can act completes it for a child or a patient with no account (3 December 2026). The answers are a form on the record. GoHighLevel is not told of the news choice. The two links are those on the Semble form.

## Decisions already taken

**Agreed on 19 November 2026, with George, from Dr Schoeman's list.** These are agreed and not built yet unless the line says built. Each is on the Roadmap.

- Proof of what the clinic sends: a record on each patient of every document shared and every result released, with the date and who did it. The date and the person are kept today; a timeline of every message and when it was delivered is to build. Built (4 December 2026): "Sent to the patient" on each record, with what the patient opened.
- Outstanding results: when a patient has a blood test order, it shows clearly on their record. Built for TDL orders in the Blood tests part of the record; a clearer indicator and the other labs are to build. The clearer indicator is built (4 December 2026): a notice at the top of the record for paid blood tests still waiting for results. Other labs wait on the clinic's choice.
- Electronic signature: instead of connecting DocuSign, a doctor, nurse or PA asks the patient to sign a letter, referral or other PDF on their record; the patient, or a guardian who can act, signs in the portal by typing their full name, and a signature record is filed. Built (4 December 2026).
- Conversations: the WhatsApp, text and email conversations kept in GoHighLevel will show in Clinic Hub, so the team works in one place. GoHighLevel's own WhatsApp connection already brings the messages in, and Clinic Hub is already connected to GoHighLevel. Built (4 December 2026), as Patient messages.
- Missed calls: a text sent back to the caller is set up in GoHighLevel and will show in Conversations. The phone system is added by the clinic in GoHighLevel with a regulatory bundle.
- Cancellation: 48 hours' notice. A patient who cancels later, or does not attend, is charged in full. The card is saved in Stripe, and after the appointment the team can charge it from the patient's record. The policy is shown wherever a patient books or is reminded. Built (3 December 2026): a late change or a missed appointment is listed for the admins, who charge or waive the fee; switched on once the clinic agrees the card wording and the fees.
- Reminders before an appointment, for patients who need bloods: 6, 4, 2 and 1 weeks and 3 days before, and the clinic can change those times later. Reminders about a pending order are built (after 3 and 7 days). Built as blood test reminders at about 4, 2 and 1 weeks before, and an appointment reminder 3 days before (3 December 2026); switched on once the clinic agrees the wording and Semble stops sending its own.
- Call transcripts: built. The transcript arrives on the patient's record as a draft note to check and sign, and the audio is kept in the clinic's own private store. It needs AssemblyAI's agreement signed.
- Clinical enquiries: when Conversations is in Clinic Hub, a patient's clinical message can be added to their notes. Built (4 December 2026), as "Add to notes".
- Registration data and Semble: what moves over is the contacts, appointments, notes, documents and lists, and the registration form is only for new patients.
- Fees and units: the £45 site fee and the £15 kit fee are the clinic's prices to the patient and are fixed. The clinic's markers, base units and ranges in UK units are confirmed.

- Agreed on the call, 6 November: a banner and an email three weeks before a prescription runs out.
- Agreed on the call, 6 November: results from other countries are converted to UK units, from a list of base units the clinic will send.
- Agreed on the call, 6 November: at the first sign-in a patient uploads photo ID and signs the consent form. Replaced on 19 November 2026: the clinic's own registration form, with photo ID and consent, is built (question 29).
- Agreed on the call, 6 November: questions from patients go to info@theschoemanclinic.com, where staff triage them.
- Agreed on the call, 6 November: reminders go by email and by WhatsApp through GoHighLevel's automatic WhatsApp, in place of SMS.
- The first release is the bloods loop. Messaging, reminders, invoices and marketing stay in GoHighLevel. Clinical notes and appointments move into Clinic Hub (11 November, question 15), and Semble is retired in stages. Prescribing goes through SignatureRx.
- Who sees which patient was decided on 11 November (questions 1 to 3, below).
- A patient sees a result only after a doctor releases it. Safeguarding alerts are read by the whole clinic team and added or closed by doctors only (27 November 2026).
- Sign-in is by email and password. There is no public sign-up.
- Staff sessions end after 12 hours, or 30 minutes idle. Patient sessions end after 7 days, or 2 hours idle.
- Records are archived, never deleted. Accounts are suspended, never removed.
- From the clinic's patient flow: rescheduling and cancelling are done by the team. There is no cancel or reschedule button anywhere. Messages ask the patient to contact the team and refer to the 48-hour policy.
- Every email closes with the clinic's phone, email and WhatsApp. WhatsApp goes alongside email, and never to a patient who turned it off or did not consent on the registration form (updated 3 December 2026).
- Clinic Hub sends the portal's own emails through Resend. Anything GoHighLevel sends, the clinic's team manage there.
- Sex at birth and gender identity are both kept. Sex at birth decides blood panels and cycle guidance. If it is missing, those steps stop and a PA is told. It is never guessed.
- A nurse role exists. Since 11 November a nurse works like a doctor on the patients of their care team (question 7, below).
- Opening a patient's report is written to the activity log, and admins read it on the Activity screen.
- Until go-live, the clinic can try the platform with fictional patients and results. Before the clinic goes live, the test data will be cleared once, so the live system holds only real patients and nothing from testing. This is a one-off clean-up, not a way to delete records once the clinic is live.
- Every change to a clinical record is logged with who made it, and the log cannot be edited.
- Two-step sign-in for staff and a robot check are deferred until the clinic has accounts to enrol.
- Page-speed and visit counts use no cookies, and each address is cut to its path before it is sent.

- Everyone can change their own photo, name, phone, notification choices, password and sign-in email. The clinic keeps roles, account status, the clinical record and a patient's contact details.
- Changing a password needs the current one and signs out other devices. Changing the sign-in email needs the password and a confirmation link, and the old address is told.
- For now, notification choices cover email and the portal only. WhatsApp and SMS wait for the messaging connection. (Changed 3 December 2026: WhatsApp goes alongside email once the connection is in.)
- A doctor's signature is private to that doctor. Letters read it on the server.
- Invitations: PAs invite patients and guardians, admins invite anyone, and doctors invite their own patients (since 11 November). A link works for 3 days. Doctors and admins can be invited without a second approval, and everything is logged.
- Patient and guardian invitations ask for the patient's date of birth when accepted. Five wrong dates cancel the link and tell the sender.
- A patient invitation should go to the address in the patient's record. If it is different, the sender sees a warning and has to confirm.
- Other admins are told when a doctor or admin is invited, and other PAs when a guardian who can act is invited. These are notices only, not approvals (see question 28).
- Someone who already has an account accepts an invitation by signing in. The new access is added to that account, and the person always has to press accept.
- Admins see every invitation and the names of patients for the invitation form, and since 11 November every patient's clinical record.

**Decided by the clinic on 11 November.** Answers to the open questions, shown with their old numbers. "Built" means it is in Clinic Hub now; "not built yet" means it is agreed and still to do.

- The whole team sees every patient: doctors, nurses, longevity coaches, PAs and admins (27 November 2026, replacing the care-team rule of 11 November). PAs, admins and doctors keep the care team up to date on the Patient list, which now says who looks after a patient. Built. (Question 1)
- Admins can read every patient's clinical record, including locked notes. Built. (Questions 2 and 27)
- A longevity coach sees everything about every patient, including safeguarding alerts since 27 November 2026. Built. (Question 3)
- A doctor who is also a patient sees, as a patient, only what any patient sees. Built. (Question 4)
- A PA can create a link that lets a guardian act, with no second approver. A patient cannot remove a guardian; a PA or an admin does, from the patient's record. Built. Age and consent rules for under-18s are still to be set. (Question 5)
- Doctors invite their own patients. A new patient a doctor invites joins that doctor's care team as primary doctor. Whenever a doctor or an admin is invited, drgina@theschoemanclinic.com is emailed, as well as the notice in the portal bell. No second approval. Built. (Question 6)
- The roles are doctor, nurse, longevity coach, PA and admin, plus patients and guardians. A nurse works like a doctor on the patients of their care team: reads the record, enters results, records allergies and writes notes. Diagnoses, prescribing, safeguarding alerts and releasing results stay with doctors. Built. (Question 7)
- Repeat prescriptions are requested three weeks before they run out. When the patient has paid, the admins, the PAs and the doctor are told that payment is made and the prescription is to be offered. Built, with Stripe for the fee; prescribing through SignatureRx is connected and off until the clinic turns it on. (Question 13)
- Replies to questions show in the portal with a status. The page says it is not for emergencies. Response times are agreed later. Built. (Question 14)
- Everything moves into Clinic Hub. Clinical notes are written here, and a signed note is final: nobody edits or corrects it (decided 12 November). Staff connect their own Google Calendar. Patients book with the clinicians on their care team, and staff book for any patient they can open, inside each clinician's weekly hours; a booking goes into the clinician's Google Calendar with the clinic reference only, and the patient gets a confirmation. Patients cannot cancel or move a booking; the team does. Built. (Questions 15 and 32)
- The clinic diary shows every clinician's bookings by day, week or month, as in Semble, with a column or colour per clinician and filters by clinician and location. The whole team sees every clinician's diary (27 November 2026, replacing the rule of 12 November under which a doctor, nurse or longevity coach saw only their own). Admins, PAs and staff who can open the record move or cancel a booking from the diary, and the patient is told. Built (12 November 2026).
- New patients book online on the clinic's own booking page instead of GoHighLevel calendars: they choose an appointment type offered online, a clinician or the first available, and a free time at least a day ahead, and give their name, date of birth, email and mobile. Someone already on the clinic's books (matched by email and date of birth) is booked on their own record, which nothing they type changes; anyone else gets a new record, and if that record looks like someone already on the books (the same name and date of birth with a different email, the same name and email with a different date of birth, or the same date of birth and phone), the team is told and shown the likely record so a person decides: nothing is merged for them. Clinic Hub makes the booking, puts it in the clinician's Google Calendar, emails a confirmation, and tells admins and PAs to check the details and invite them. Every online booking is confirmed by email straight away; an existing patient's email goes to an address the clinic holds for them (their sign-in email, or the record's contact email if they have no account), not the one typed, so they hear about a booking they did not make: this email is sent even if they have turned appointment emails off, it asks them to contact the clinic if they did not book, and admins and PAs are told if it could not be delivered. The clinic chose this over a confirm link that holds the slot until clicked (12 November 2026). Adults only; two open online bookings per person. Bookings already in GoHighLevel calendars stay there and are not copied in. Built (12 November 2026).
- Fathom is replaced. From a patient's record, a doctor, nurse or longevity coach records the call (their microphone and the call's sound, or the microphone only), and the transcript arrives as a draft note in their name to check and sign. Transcription is by AssemblyAI in the EU. The clinic already has patients' consent to record. Built; needs the AssemblyAI key. Every account is in the clinic's name. (Question 16)
- Messages go by email and WhatsApp through GoHighLevel, which the clinic connects with a private integration key; until it is connected, email goes through the portal's own email service. Built; needs the GoHighLevel key. (Question 17)
- Session lengths stay as built. Staff have no second sign-in step yet. Staff reset their own password. Built. (Question 18)
- Nothing is deleted. Records are archived and accounts suspended. The one exception is a lab file that was turned away: 30 days later its PDF is removed and the lab's personal details cleared, and a record that it arrived stays. Built. (Question 19)
- Privacy follows the clinic's policy at https://theschoemanclinic.com/privacy/, and questions go to info@theschoemanclinic.com. (Question 20)
- Everything heard on the call matters. The Christmas prescription email is separate and is sent from GoHighLevel. Education content and wearables are part of the build. (Question 21)
- Education: admins build courses of sections and modules, with text and video links, and staff add them to a patient's portal. Built, starting empty for the clinic's content. (Questions 21 and 30)
- Education works like a course platform such as Kajabi (12 November 2026). Admins build each course from an outline of sections and lessons, reorder them, and write each lesson in an editor with headings, bold, lists and links, a YouTube, Vimeo or Loom video that plays on the page, and PDF or image downloads. Lessons stay drafts until published, and the team can preview a course as a patient sees it. Patients see course cards with a cover image and their progress, take one lesson at a time with the outline beside it, and mark lessons complete; the team sees each patient's progress on their record. There are no comments, quizzes or drip release. Built.
- Wearables: patients type in readings by hand, or link an Oura or WHOOP account so the figures arrive daily, after agreeing to the wearables consent. Both are built. Garmin and Withings come later. (Question 21)
- The clinic keeps a patient's contact details. A patient who wants one changed messages the clinic. Built, including Ask the clinic. (Question 22)
- Staff see the team's photos and the photos of patients they can open. Patients see only their own photo. Built. (Question 23)
- Only doctors sign letters, and prescribing will go through SignatureRx. Signatures are built, and so is a first version of letter writing (3 December 2026): a doctor writes a consultation letter on the patient's record, edits it and signs it, after which it cannot be changed. Signing needs the doctor's GMC number, which an admin adds under Team and settings. Sending it to the patient is built too (3 December 2026): a doctor or PA shares the signed letter as a PDF, and the patient finds it under Letters and documents. The SignatureRx connection is built too, but switched off by default until its security review and the data agreement are done (flow 8). (Question 24)
- WhatsApp goes through GoHighLevel: a plug-in diverts GoHighLevel's text messages to WhatsApp, so a message sent as a text arrives as a WhatsApp. WhatsApp appears in a patient's notification choices once GoHighLevel is connected, on unless they turn it off or did not consent on the registration form (changed 3 December 2026). Built; needs the GoHighLevel key. (Question 25)
- The email confirmation is enough for a staff member to change their sign-in email, and the old address is told. Built. (Question 26)
- When a doctor, an admin or a guardian who can act is invited, other admins or PAs get a notice in the portal bell, and for doctors and admins an email to Dr Gina Schoeman. The date of birth is the check at the invitation, and a new patient also completes the registration form. Built. (Question 28)
- Lab files and imports not yet matched to a patient are for PAs and admins only (decided 12 November). Built.
- Clinic Hub follows the clinic's four choices for bloods: the clinic's own lab, TDL, a TDL home kit, or the patient's own results. Only TDL and the home kit are paid through Stripe and get a barcode. Ordering, payment and the barcode are built for TDL and the home kit; sending the order to TDL is not. (Question 33)
- Repeat prescriptions move from the Typeform into the portal: up to ten medicines at a time, each for one or two months' supply, with the Typeform's appointment and weight-loss questions and the £30 fee through Stripe. Built. (10 and 12 November 2026)
- For CQC, each lab report is signed off by a doctor when released: action (described) or no action, with who ordered and who signed off. A different doctor may sign off and it is shown. Built. (12 November 2026)
- For CQC, a clinical note records that all available treatment options, customised options and NICE guideline options, and side effects, were discussed, with the options offered. Fixed once the note is signed. Built. (12 November 2026)
- Patient feedback is built in Clinic Hub after all, not GoHighLevel, so the answers stay with the patient's record: a survey after each appointment, green, amber and red routing with a recorded follow-up, the Google review link offered after positive feedback only (the clinic's decision, knowing Google's policy and the CMA's guidance discourage it), and positive feedback kept for the CQC. Built. (12 November 2026)
- Every form a patient submits is kept on their record, with the questions as asked and the answers, and cannot be changed. Built for repeat requests, questions and feedback; new forms will be added the same way. (12 November 2026)

**Decided on 18 November 2026** (by the team building Clinic Hub, to be changed if the clinic says otherwise):

- Refunds. Only an admin refunds. Since 3 December 2026 an admin can also refund part of any paid blood test order or repeat fee from Clinic Hub, with a reason. A full refund covers what is still paid: a paid blood test order, while it is paid or the sample is taken, and the fee of a declined repeat prescription request. The patient is told. A refund made in Stripe's own dashboard is recorded in Clinic Hub. A part refund made in Stripe, or a full refund of a blood test once results are in, is decided in Stripe, and admins are told. Built.
- An unpaid blood test order gets a reminder after 3 days and after 7 days, and closes by itself after 30 days. It is cancelled and kept on the record, and the patient is told. Built.
- The notes a doctor or PA adds to a blood test order are for the team only. The patient cannot read them. Built.
- The clinic's choice is that online booking offers new patients the initial consultation only, and takes no deposit. An admin sets which appointment types are offered under Booking settings; nothing is charged when booking. A new patient booked online who has not been checked or invited two working days later is reminded to admins and PAs, once. Built.
- A possible duplicate record from an online booking is shown to the team, with the likely record, and nobody is merged automatically. If it is a duplicate, the team archives the extra record: nothing is deleted. Built.
- Releasing results: only a doctor releases, one doctor is enough, and no marker is held back. This can be revisited with the clinic. (Question 11)
- Identity and consent (changed on 19 November 2026): the clinic's registration form is built, so a new patient uploads a photo ID and gives the consent on the form before using the portal. The decision of 18 November, that no ID was needed, is replaced. (Question 29)
- Questions to the clinic are answered by any team member who can open the patient, and the portal promises a reply within two working days.
- Feedback: 9 to 10 is green, 7 to 8 amber and 0 to 6 red. Admins and PAs own the follow-ups.
- Appointments: a visit that has ended counts as completed on its own. A PA, doctor or admin marks a no-show with "Did not attend" on the booking page. Built.
- Lab files nobody matched are kept until the team clears them (changed 3 December 2026; before, 30 days).
- CQC: the four treatment-option confirmations are not required before a note is signed. Admins have a list of every results sign-off to show an inspector. Built.
- The education videos can be on YouTube, Vimeo or Loom. Clinic Hub does not host video.
- Clinic Hub has a light theme only.
- The first round of testing covers the bloods loop, clinical notes and booking. Wearables and call recording are left for a later round, because they wait on outside approvals.

**Decided on 19 November 2026** (George, for the clinic, with the team building Clinic Hub):

- The registration form the clinic sends from Semble is recreated in Clinic Hub. Every patient added after today completes it once, for themselves, and cannot use the portal until they have. Built.
- The photo ID is kept for good, not only until it is checked. Anyone on the team who can open the record can open it (3 December 2026), opening it is logged, and a PA or admin marks it as checked once. Built.
- Patients who already exist do not complete the form. How they are brought across from Semble is part of that migration (question 31, question 35).
- What a patient answers is kept as a permanent form on their record and as a Registration section, not as a signed clinical note. This is for now and will be revisited (question 35). Built.
- The choice not to receive news and insights from the doctors stays in Clinic Hub for now. GoHighLevel is not told.
- A child, or a patient with no account of their own, is registered by a guardian who can act for them, who is asked when that record is open in the portal. The record keeps who completed it. A patient with no account and no email of their own has their messages sent to that guardian. Built. (3 December 2026)
- The Privacy Notice and Terms of Treatment and Fees links on the form are used as they are, and are to be confirmed by the clinic as final.

**Decided on 27 November 2026** (Dr Gina Schoeman, Medical Director, for the clinic):

- Doctors, nurses, longevity coaches and admin staff see all patients and their records, and read and write in any record, including adding notes to a patient who is under another care team. What each role may do is unchanged: only doctors prescribe, record diagnoses and release results, and a nurse or a longevity coach does not. Built.
- Blood results are sent first to the patient's own care team, and every doctor can see and release them, so the Medical Director and the rest of the team can cover leave and watch incoming results. Built.
- The whole team sees each other's diaries, to coordinate appointments and find time to discuss a patient. Built.
- Safeguarding alerts are read by doctors, nurses, longevity coaches, PAs and admins, because the admin team may be the first contact for a vulnerable patient. Only doctors add or close them. Built.
- The care team stays on the Patient list. It says who looks after a patient and where results and alerts go first; it no longer limits who can open a record.
- Not changed: SignatureRx prescribing stays with the doctors on the patient's care team, and the photo ID stays with PAs and admins (changed on 3 December 2026: the whole team opens it).
- Signing off and releasing results are two steps: only a doctor releases, normally after the patient has been seen. Built. (3 December 2026)
- Before an appointment booked in Clinic Hub: blood test reminders at about 4, 2 and 1 weeks while bloods are needed and not in, a notice to the clinic inbox, admins and PAs a week before, and an appointment reminder 3 days before. Patient messages wait for the wording to be agreed before they are switched on. Built. (3 December 2026)
- Unpaid blood test orders: an admin can close one by hand, saying why, and an order that closes unpaid is flagged to the team until someone records what happened. Built. (3 December 2026)
- The first time a patient or guardian opens a shared document or their released results is kept and shown to the team. Built. (3 December 2026)
- Signed letters as PDFs. The team can open any signed letter as a PDF with the author's signature. A doctor or PA shares it with the patient, who finds it under Letters and documents. A letter that writes about results cannot be shared while a report of that patient is unreleased, and any other letter then needs a doctor to confirm it says nothing about them. The signature image appears on the PDF only for doctors and on the copy shared with the patient. Built. (3 December 2026)
- Prescriptions by email. For pharmacies that do not use SignatureRx, a doctor on the care team writes the prescription from an approved repeat and sends it as a PDF with their signature; a copy stays on the record. Built, and switched off until the pharmacies confirm they accept it. (3 December 2026)
- Saved cards and the cancellation fee. A patient, or a guardian who can act, saves a card on Stripe's own page; Clinic Hub keeps only its type, last four figures and expiry. A cancellation or move with less than 48 hours' notice, not counting weekends and bank holidays, or a missed appointment, is listed for the admins, who charge the fee for that kind of appointment or waive it with a reason. Nothing is charged automatically, and a fee is taken only if a card was saved when the appointment was changed. A card can be removed once no booking with a fee is ahead and no fee waits to be decided. This covers appointments booked in Clinic Hub; new patients booking on the public page are not yet asked for a card. Built, not yet switched on. (3 December 2026)
- GutMap is ordered by the team on the provider's page for the clinic, linked from lab orders and the patient record. Built. (3 December 2026)
- A new look across every portal view, from Dr Schoeman's design: a dark sidebar, serif headings and figures, rounded status pills and bronze links. Nothing moved and no wording changed. Built. (4 December 2026)
- Team messages replace Slack, inside Clinic Hub and for staff only. Open channels can be read and joined by the whole team; private channels and direct messages can be read only by the people in them, admins included. Threads, mentions (with a notice in the bell), reactions, PDF and image files, unread counts and search. A message can be edited or removed by its author; it then shows as removed, and the earlier text is kept by the clinic but not shown. Started fresh, with nothing brought across from Slack. Built. (4 December 2026)
- Patient messages: every email and WhatsApp between a patient and the clinic is kept in Clinic Hub and synced both ways with GoHighLevel. The team replies from Clinic Hub by email or WhatsApp; GoHighLevel sends it, and the clinic's AutoWA plug-in delivers texts on WhatsApp. Replies arrive through a GoHighLevel workflow ("Customer replied" to a Clinic Hub webhook), and conversations are fetched again when opened, so messages sent from GoHighLevel appear too. Everyone who can open the patient's record sees them. A reply from someone who is not a patient yet waits in an Unmatched list for a PA or admin to link to a patient or dismiss. Built. (4 December 2026)
- The sidebar folds to a strip of icons. Its sections start closed, apart from the one holding the page you are on, so it stays uncluttered; a section opened or closed by hand stays that way in that browser. Softer edges throughout: rounder cards, buttons, fields and menus. Built. (4 December 2026)
- Simpler menus: the clinic sidebar is grouped as Inbox, Clinical and Admin under Dashboard, Diary and Patients, and the patient sidebar as My health, Care and Documents under Home. Import queue is no longer a separate item: its count shows on Results. My calendar is reached from Booking settings. Nothing was removed and nobody sees more than before. Built. (4 December 2026)
- Patient messages mirror everything GoHighLevel holds: every contact's conversations, on every channel (email, WhatsApp, Facebook, Instagram, Google, the website chat and phone calls), as far back as GoHighLevel keeps them. Clinic Hub stays in step while the team is using it and once a day; an admin can import the whole history at once (changed later the same day: the history now comes across by itself, see below). Replies from Clinic Hub are by email or WhatsApp; the other channels are answered in GoHighLevel. There is no matching step: PAs and admins see everyone in GoHighLevel in the same inbox as patients, open anyone to read the conversation and reply, and can link a contact to a patient record or dismiss them if they wish; a dismissed contact stays dismissed until restored. Past patient records are imported separately, later. Built. (4 December 2026)
- Clinic Hub replaces Semble entirely: the team will use GoHighLevel and Clinic Hub only. Dr Schoeman's separate patient tracker and letters tool are replaced by Clinic Hub too. (4 December 2026)
- Follow-up after each appointment: a day list of appointments, each with five steps to finish (letter, tasks, prescription, referral, special investigations), a status and a short note for each, saved as you go. Everyone who can open the patient's record can see and change them; patients cannot. A Letters page lists drafts and signed letters across patients. Built. (4 December 2026)
- Letters can be drafted by Claude (Anthropic) from the consultation note. The doctor checks, corrects and signs every letter; nothing is saved or sent until they do. The patient's surname, date of birth, address, phone, email and clinic reference are taken out of the note before it is sent, and each request is logged. Built, and switched off until the clinic has signed Anthropic's data processing terms. (4 December 2026)
- Team messages read more like a chat app: a one-line reply box, messages from the same person grouped, a line showing where you left off, and a start page showing what is unread. Built. (4 December 2026)
- Letters follow their appointment: a letter started from Follow-up belongs to it, and signing it ticks the Letter step. New letters list the patient's current supplements. Built. (4 December 2026)
- Letters to the GP: a PA records the patient's GP (an nhs.net email only) and the patient's agreement; a doctor or PA then emails a signed letter to the GP as a PDF. A letter about results waits until the results are released. Built. (4 December 2026)
- On each record: a notice for paid blood tests still waiting for results, a history of what was sent to the patient and what they opened, and "Add to notes" on a patient's message. Built. (4 December 2026)
- Locations: Online is now Virtual everywhere, and Harley Street and Wimbledon are added; admins set each address in Booking settings. Built. (4 December 2026)
- CloudRx is an online pharmacy that posts medicine to the patient. Clinic Hub will send to it through CloudRx's own API, separately from SignatureRx; it waits for the clinic's sandbox access. A card saved during public online booking is left for later on purpose: new patients save a card in their portal. (4 December 2026)
- Send to CloudRx: a doctor on the patient's care team sends an approved repeat request to CloudRx, choosing each medicine from CloudRx's own list, the packs, quantity, directions and delivery. CloudRx dispenses and posts it; Clinic Hub keeps the order number, checks its state and tracking, and can cancel it before it is processed. The patient's allergies go with it. Built, switched on once CloudRx's keys arrive. (4 December 2026)
- Patient messages bring across GoHighLevel's whole history by themselves, in the background; there is no import button. Admins see how far back it has come. Built. (4 December 2026)
- Patient messages show All or Unread. Contacts who are not patients count as unread too, for messages from the last 30 days. Questions shows a count of questions waiting for a reply. Built. (4 December 2026)
- Every sign-in lands on the Dashboard (patients and guardians on Home), with the sidebar folded to icons. Signing out resets it for the next person, for a shared computer. Built. (4 December 2026)
- The Dashboard's fourth figure is now Follow-up still to do today. Each appointment missing bloods has a button to open the order or move the appointment; the patient is reminded automatically. Follow-up has "Everything still to do", covering the last two weeks. Built. (4 December 2026)
- This knowledge base is for the clinic team only: patients and guardians cannot open it. Built. (4 December 2026)
- A team member leaves: an admin switches their account off, or back on, under Team and settings. They can no longer sign in and their Google Calendar access is withdrawn; nothing they wrote is removed. Built. (4 December 2026)
- Conversations from GoHighLevel, with patients and with everyone else, are kept in Clinic Hub for as long as GoHighLevel keeps them, with no separate end date (George, for the clinic, 4 December 2026). Unread counts cover the last 30 days, for patients and contacts alike.
- Clinic intelligence (Dr Schoeman, 5 December 2026), towards a Clinic Hub that keeps learning and builds a knowledge base for research:
  - A clinic **Library** of protocols, guides, example letters (with patient details removed) and research. Letter drafts follow it and write in the voice of the example letters; the assistant cites it.
  - **Ask the record**, on each patient: a question about that patient is answered from their record (signed notes, results, letters, medicines, wearables), with every source numbered and linked. For doctors, nurses and longevity coaches.
  - **Ask across patients**: for example, which patients on HRT have a ferritin under 30, or whose bloods are missing before an appointment. It only looks at patients the person can open, and its lookups give it clinic references, not names. Doctors, nurses and longevity coaches can use it.
  - **Ask the library**: questions answered from the clinic's own documents.
  - **Suggest from the note** on Follow-up: the five steps proposed from that day's consultation note, for the team to apply or ignore.
  - **Research outcomes** (doctors and admins): how a marker moved after patients started a medicine or supplement, only from patients who agreed to anonymised research, with no names and nothing shown for fewer than five patients.
  - **Environmental data**: daily air quality, pollen, UV and temperature for the postcode area of each patient who agrees, shown on their record and used by the assistant. Only the area (such as SW19) is used, never an address.
  - Every question to the assistant is logged (who and which patient, never the question). Claude informs; the clinician decides.
  - Built. The assistant switches on with the Anthropic account; environmental data switches on with a paid weather data key and the clinic's agreement to the new consent wording. (5 December 2026)
