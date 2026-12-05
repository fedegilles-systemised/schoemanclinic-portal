## At a glance

Updated 4 December 2026. This page says where Clinic Hub stands, what we assumed and need you to confirm, what is holding us back, and exactly what clears each thing. It lists only what needs the clinic. Where something needs an email, a base email is at the end, ready to copy.

| Stage | Where it stands |
| --- | --- |
| The bloods loop: order, payment, barcode, results, review, release, trend | **Built.** Sending orders to TDL and matching its results wait on TDL |
| Patient care and the clinic's daily tools | **Built** |
| Booking and the diary | **Built** |
| Registration of new patients | **Built** (19 November) |
| Repeat prescriptions, SignatureRx and CloudRx | **Built.** SignatureRx is switched off until its questions are answered and its review is done; CloudRx is switched on when CloudRx's keys arrive |
| Wearables and call recording | **Built.** Waiting on approvals in the clinic's name |
| Items from Dr Schoeman's list of 19 November | **Built.** Listed below; some are switched on once you agree their wording |
| Moving over from Semble | **Agreed scope.** Starts once the clinic is ready to switch |
| Going live | **To plan** once the blockers below are cleared |

## What we have done

### Accounts and access

- Sign-in by invitation only, with roles for patients, guardians, doctors, nurses, longevity coaches, PAs and admins.
- Access follows each patient's care team: a doctor, nurse or longevity coach sees the patients they look after; PAs and admins see everyone.
- Profile and sign-in settings for everyone, and the team invitations list.
- A permanent activity log of who opened or changed a patient's record.

### Registration of new patients

- The clinic's own registration form, recreated from Semble. Every patient added from now on completes it once, before they can use the portal.
- It collects their details, next of kin, GP, why they are coming, their health goals, a photo ID and their consent.
- The answers stay on the record and as a permanent copy of the form. Only PAs and admins can open the photo ID, every opening is logged, and a PA or admin marks it as checked.

### Blood tests

- A doctor or PA orders a panel, at a TDL collection point or as a home kit. Only panels allowed for the patient's sex at birth are offered.
- The patient pays through Stripe and then gets a barcode. There is no barcode before payment.
- An unpaid order gets a reminder after 3 days and after 7, and closes by itself after 30.
- An admin can refund a paid order in full. A refund made in Stripe itself is also recorded.
- The panel list and the two route fees are kept in Clinic Hub, and a whole list can be loaded from a spreadsheet.
- Results arrive by hand entry, by a PDF import or by a lab posting a report. A PA checks them, a doctor reviews and releases them with a sign-off, and the patient sees the values and how they have changed over time. A patient never sees a result before release.

### Care of the patient

- Clinical notes, final once signed, with the treatment options discussed.
- Allergies, diagnoses, medicines and safeguarding alerts, with safeguarding for doctors only.
- Letters and documents shared with the patient, and a place for the patient to ask the clinic a question.
- Every form a patient sends is kept on their record as asked and answered.

### Booking and the diary

- Patients book with their care team. New patients book online from a public page.
- The diary shows each person what they should see, and each clinician's Google Calendar receives the bookings.
- A doctor or PA marks a visit as a no-show, and a wrong mark can be put right.
- A new record made by an online booking that looks like someone already on the books is flagged to the team, and nobody is merged automatically.
- A new patient who booked online and has not been checked after two working days is reminded to the team.

### Prescriptions

- Repeat requests replace the clinic's Typeform: up to ten medicines at a time, with the £30 fee through Stripe.
- A doctor or PA approves, declines or sends the request on. An admin can refund the fee of a declined request.
- The connection to SignatureRx for sending a prescription is built and switched off until its codes, answers and review are in place.
- Send to CloudRx, the online pharmacy that posts medicine to the patient, is built and switched on when CloudRx's keys arrive.

### Education, feedback and the CQC

- Courses and lessons for patients, built by the clinic.
- Feedback after each appointment, with green, amber and red routing and a recorded follow-up.
- Every results sign-off is listed for admins, to show an inspector.

### Wearables and call recording

- Oura and WHOOP can be connected by a patient who consents, and their readings show on the record.
- Calls can be recorded and transcribed. The transcript arrives on the patient's record as a draft note to check and sign. Both are built and waiting on approvals.

### Messages and safety

- Patient messages go by email, with WhatsApp alongside unless the patient has turned it off or did not consent to it, through GoHighLevel.
- Access rules are enforced in the database itself, not only on screen, and every change is security-reviewed.

## What we assumed, and need you to confirm

We made these choices to keep moving. Each is built as described. If one is wrong, tell us and we change it. If you say nothing, we treat it as agreed.

| What we assumed | What is built | Who confirms |
| --- | --- | --- |
| The photo ID in the registration form is kept for good | Stored privately, opened only by PAs and admins, every opening logged | The clinic, in writing: a retention period, or "for good" |
| The registration form is for new patients only | Existing patients, and those who come from Semble, are not asked | The clinic |
| The registration answers stay on the record and are not copied into a note | A permanent copy of the form, and a Registration section | The clinic |
| A child, or a patient with no account of their own, is registered by a guardian who can act for them (3 December 2026) | Built: the guardian completes the form, and the record keeps who did | The clinic: whether a child needs their own photo ID, and whether the guardian's is wanted too |
| The links and titles for the Privacy Notice and the Terms of Treatment and Fees | The registration form links to the clinic's pages | The clinic: the final links and titles |
| A patient who declines news and insights is not told to GoHighLevel | Kept on the record only | The clinic |
| Only an admin refunds, and always the whole payment | Blood tests while paid or sampled, and the fee of a declined repeat | The clinic |
| An unpaid order is chased after 3 and 7 days and closes after 30 | Built | The clinic |
| The notes on a blood test order are for the team only | Hidden from patients | The clinic |
| Online booking offers the initial consultation only, with no deposit | Built; an admin can change which types are offered | The clinic |
| Only a doctor releases a result, one doctor is enough, and no marker is held back | Built | The clinic |
| Feedback bands: 9 to 10 green, 7 to 8 amber, 0 to 6 red | Built | The clinic |
| What moves over from Semble: contacts, appointments, notes, documents and lists | Not started | The clinic |
| Lab files nobody matched are kept; turned-away ones are cleared after 30 days | Built | The clinic |
| The audio and the transcript of a recorded call are kept, with no end date | Kept in the clinic's private store | The clinic: a retention period |
| A patient's opening of a document or a result is not recorded; only the sharing and the release are | Dates and people are kept | The clinic: is that enough as proof of sending? |

## What is still to do

### Agreed on 19 November, now built

| What | What it does | Status |
| --- | --- | --- |
| Conversations | Every GoHighLevel conversation (email, WhatsApp, Facebook, Instagram, Google, website chat, calls) inside Clinic Hub, with replies by email or WhatsApp | Built |
| Clinical enquiries into notes | "Add to notes" on a patient's message files it as a draft note to check and sign | Built |
| Cancellation policy and charging | The 48-hour policy, saved cards in Stripe and the late fee decided by an admin | Built; switched on once you agree the card wording and the 60-minute fee |
| Reminders before an appointment | Three-day reminders, and blood reminders for appointment types that need bloods | Built; switched on once you agree the wording and stop Semble's own |
| Electronic signature | The team asks a patient to sign a PDF; they sign in their portal and a signature record is filed | Built |
| A record of what was sent | "Sent to the patient" on each record: messages, documents, released results, letters to the GP, and what the patient opened | Built |
| Outstanding results | A notice at the top of the record for paid blood tests still waiting for results | Built for blood tests ordered in Clinic Hub |

### Built since 4 December

- **Clinic intelligence (5 December):** the clinic Library; Ask the record, across patients and the library, with sources; suggested follow-up from the note; research outcomes from patients who agreed to anonymised research; and environmental data by postcode area. Switched on with the Anthropic account and the clinic's agreement to the privacy and consent wording.
- **Follow-up** after each appointment: letter, tasks, prescription, referral and special investigations, with signing a letter ticking its step.
- **Letters drafted by Claude** from the consultation note, switched on once the Anthropic account is set up; supplements fill in from the record.
- **Letters to the GP**, with the patient's agreement, emailed as a PDF.
- **Locations**: Harley Street, Wimbledon and Virtual, each with its address in Booking settings.
- **Send to CloudRx**: a doctor sends an approved repeat to CloudRx, which dispenses and posts it; Clinic Hub follows the order and its tracking. Switched on when CloudRx's keys arrive (see H below).
- **Patient messages**: GoHighLevel's whole history comes across by itself, with All and Unread, and a count of questions waiting for a reply.
- **Tidier start**: every sign-in lands on the Dashboard (patients on Home), and the Dashboard shows Follow-up still to do today.

### To build, or switch on, once the blockers are cleared

| What | Waiting for |
| --- | --- |
| Send the electronic order, or the home-kit request, to TDL | TDL's answer on how it takes orders |
| The request form as a printable PDF with the barcode | TDL accepting our barcode and layout |
| Match a lab's results to the order by its barcode, and check nothing is missing | TDL returning results with our barcode |
| Bring over patients already in Semble | The clinic deciding when to switch |
| Switch on sending prescriptions to SignatureRx (built and switched off) | SignatureRx's answers, each doctor's code, live credentials and the security review |

### To do before going live

- Load the clinic's real list of panels, prices, tubes and preparation.
- Run the whole bloods loop with test payments, from order to released result, with the clinic's own team (the test run below).
- Clear the test data, so that only real patients remain. Some messages go out without a switch once the site is live (prescription run-out reminders, feedback surveys and unpaid-order reminders), so this comes first.
- Set the site's two remaining safeguards: the secret the daily jobs need (without it no reminders or catch-ups run) and the check on the public booking page that stops automated bookings.
- Train the doctors and the administration team, and agree a quiet weekend for the switch.
- Make the final security check before real patients use it.

#### The test run

Done once on the live site with Stripe in test mode, with one made-up patient whose email and phone are the tester's own. Tick each line.

1. **Register.** A PA invites the test patient; the invitation email arrives; the patient sets a password and fills in registration.
2. **Book.** The patient books a virtual appointment in the portal; it appears in the Diary and in the clinician's Google Calendar; the booking email and WhatsApp arrive.
3. **Card.** The patient saves Stripe's test card 4242 4242 4242 4242 on the Card page; the record shows the card's last four figures.
4. **Order bloods.** A doctor orders a panel; the patient pays with the test card; Stripe's webhook marks it paid and the barcode appears.
5. **Results.** A PA uploads a sample results PDF, matches it and confirms the values; a doctor signs it off, then releases it; the patient is told and sees the trend.
6. **Follow-up.** On the Follow-up page the appointment shows five steps; the doctor writes a letter from the note, signs it, and the Letter step ticks itself.
7. **Share and send.** The letter is shared with the patient; with the GP fields filled in and agreed, it is sent to a test GP address (the tester's own).
8. **Sign.** A PA asks the patient to sign a PDF; the patient signs in the portal; the signature record appears on both sides.
9. **Messages.** The patient replies to a WhatsApp; it appears in Patient messages; "Add to notes" files it.
10. **Cancel late.** The patient cancels inside 48 hours; it is listed for the admins, who charge the fee to the test card, then refund part of it.
11. **Clean up.** Archive the test patient, and switch Stripe to live keys only after every line passes.

### Left for later, on purpose

- Letting a patient upload their own lab results as PDFs for a PA to check. The screen is in the menu and switched off.
- A screen to merge duplicate records (today the team decides and archives the extra one).
- A dark theme. Clinic Hub is light only.
- A card saved while booking on the public page. A new patient saves their card in their portal after booking instead, because a card there is tied to a checked account.
- Asking questions of a patient's file with an AI assistant. It is not agreed, and needs a decision on data protection first.

## What is blocking us

Each row says what it holds up, what has to happen, and what you do to clear it. The letters point to the base emails at the end.

| What we need | What it holds up | What has to happen | What you do | Email |
| --- | --- | --- | --- | --- |
| How a third party sends TDL an electronic order: an API, a standard laboratory message, a portal or email | Sending orders to TDL, and the request form | TDL gives its integration documents or a technical contact | Email TDL, because only the clinic's account holder can ask TDL for them | A |
| Whether TDL accepts the barcode Clinic Hub makes (SCH- and a number, Code 39) | The barcode on the request form, matching results | TDL confirms in writing, or says what format it needs | Email TDL | A |
| How results come back, and whether they carry our barcode | Matching results to the order, the completeness check | TDL sends a sample result with an order reference | Email TDL | A |
| How the home-kit request is sent: the address and the format | The home-kit request | TDL gives the address and the format | Email TDL | A |
| SignatureRx: the data processing agreement, each doctor's integration code, whether the PIN is needed for a draft, which events it can notify us about, the cost per prescription and who tops up the balance, and the live credentials | Sending prescriptions from Clinic Hub | SignatureRx answers; the clinic signs the agreement | Email SignatureRx and sign the agreement, because the account and the agreement are the clinic's | B |
| The clinic's panel list: code, name, price, fasting, tubes, who each is for and the preparation | Real ordering | The list reaches us in a spreadsheet | Reply to us with the "Complete TDL Blood Tests" document or the internal spreadsheet | C |
| The clinic's Google review link | The review link offered after positive feedback | The link reaches us | Reply with the link | C |
| The answers to the registration and the assumptions above | Treating them as final | The clinic reads the table above and replies | Reply with a yes, or the changes | C |
| The fee for each appointment type, and the wording of the cancellation policy | Charging a late cancellation | The fee list and the wording reach us | Reply with both. The wording may be worth a legal check, because it is a charge to a patient | C |
| Which appointment types need bloods before the visit | Reminders before an appointment | The list reaches us | Reply with the list | C |
| Which documents need a patient's signature | The electronic signature | The documents reach us | Reply with the documents | C |
| The clinic's choice for GutMap, Nordic and Regenerus: ordered and paid in Clinic Hub, or only recorded as awaited | Showing outstanding results | The clinic chooses | Reply with the choice | C |
| A phone system with a regulatory bundle in GoHighLevel | Conversations, and the text sent back after a missed call | The clinic adds the bundle | In GoHighLevel, open Settings, then Phone system, then Regulatory bundle, and add a bundle. The clinic holds the account | D |
| AssemblyAI: the data processing agreement | Call recording and transcription | The agreement is signed | Ask AssemblyAI for its data processing agreement, sign it as the clinic (the data controller) and tell us it is done | E |
| Oura and WHOOP: an approved developer app for each | Wearables | Each app is approved | Register a developer app with each provider, in the clinic's name, and send us the keys. Only the clinic can, because each provider approves an organisation | F |
| How long the photo ID, call audio and transcripts are kept | Data protection records | A period is decided in writing | Decide and reply | C |
| CloudRx: sandbox access, then the live keys | Sending approved repeats to CloudRx | CloudRx approves the clinic's access | Request access in CloudRx's partner portal and share the keys with us through the password manager | H |
| Login for the platform | Reading and trying everything | A new password | Use "Forgot password" on the sign-in page | G |

## Base emails

Copy each, add the missing details in square brackets, and send it from the clinic's address.

### A. To TDL, about orders and results

**To:** the clinic's account contact at TDL, or their technical contact.

**Why you send it:** the clinic holds the account with TDL, and TDL will only share integration details with its customer.

> Subject: Electronic orders and results for The Schoeman Clinic
>
> Hello [name],
>
> We are setting up a patient portal, Clinic Hub, to order TDL tests and receive results. Could you tell us:
>
> 1. How a system sends you an order electronically: an API, a standard laboratory message, a portal or email? Please send the integration documents or put us in touch with your technical contact.
> 2. Whether you accept our barcode. Each order carries a code such as SCH-000123, printed as Code 39. If you need another format, tell us which.
> 3. How results come back, and whether they carry that barcode or another order reference. A sample result would help.
> 4. For home kits: the address and format for the request.
>
> Please reply to me, with [builder's email] in copy.
>
> Thank you,
> [Name], The Schoeman Clinic

### B. To SignatureRx

**To:** your SignatureRx account manager, or their support address.

**Why you send it:** the account, the agreement and each doctor's code belong to the clinic.

> Subject: Connecting Clinic Hub to SignatureRx
>
> Hello [name],
>
> We are connecting our portal to SignatureRx so that a doctor can create a prescription from an approved repeat request. Please could you tell us:
>
> 1. Do you have a data processing agreement for us to sign? Please send it.
> 2. How does each doctor get their integration code?
> 3. Can a prescription be saved as a draft without the doctor's signing PIN?
> 4. Which events can you notify us about when a prescription changes?
> 5. What does each prescription cost, and who tops up the balance?
> 6. Please send the live credentials once the agreement is signed.
>
> Thank you,
> [Name], The Schoeman Clinic

### C. Reply to us, with the clinic's answers

**To:** the person building Clinic Hub (we will give you the address).

**Why you send it:** the answers are the clinic's own decisions, and no one else can give them.

> Subject: Clinic Hub: our answers
>
> Hello,
>
> Here are our answers.
>
> 1. Panels: attached is [the "Complete TDL Blood Tests" document or spreadsheet].
> 2. Google review link: [link].
> 3. Photo ID, call audio and transcripts are kept for [period / for good].
> 4. Registration: for a child or a managed patient, [who completes it]. The final links are [Privacy Notice link] and [Terms link].
> 5. Cancellation: the fee is [£] for [appointment type]. The policy wording is [text].
> 6. Appointment types that need bloods before the visit: [list].
> 7. Documents that need a signature: [list].
> 8. For GutMap, Nordic and Regenerus: [ordered and paid in Clinic Hub / recorded as awaited].
> 9. The assumptions table: we agree with all of them, except [list].
>
> [Name]

### D. In GoHighLevel, not an email

Open **Settings**, then **Phone system**, then **Regulatory bundle**, and add a bundle for the clinic. It is needed for the phone system, for texts sent back after a missed call and for Conversations in Clinic Hub. Tell us when it is done.

### E. AssemblyAI's data processing agreement

Ask AssemblyAI, through its support or your account, for its data processing agreement. Read it, sign it as the clinic, and tell us it is done. Recording is switched on after that.

### F. Oura and WHOOP

Each provider asks an organisation to register an application. Register one in the clinic's name with each, and send us the keys they give you. We then connect them.

### G. Your login

Open the sign-in page and choose **Forgot password**. A link arrives at your address.

### H. CloudRx

Sandbox access is requested in CloudRx's partner portal under the clinic's account. When CloudRx approve it, sign in again and copy the client ID and secret straight into the password manager: the secret is shown once. Change the portal password first if it was ever sent by email.

Sent to Andy Pal at Molecule on the existing thread (4 December 2026):

> Thank you for the API document and access. We have requested sandbox access in the partner portal under the clinic's account, and the integration on our side is built and ready to test as soon as it is approved.
>
> 1. Is our clinic code TSC80RR, the one you gave us for Semble, or is there a separate code for the API?
> 2. Does each prescribing doctor need their own code or credential, or is one clinic login with each doctor's name and GMC number on the order enough?

Still for the clinic to confirm (item 9 on the Waiting list): Patient Pay or Account, the £30 prescriber fee, CloudRx's written confirmation that an order from Clinic Hub is accepted as the prescription, and their data processing agreement.
