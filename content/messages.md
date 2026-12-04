## How to read this page

Every email and WhatsApp message Clinic Hub sends, in the order a patient meets them. Under each one is when it is sent, who receives it, the wording and where it stands. The wording is taken from the system itself, so what you read here is what goes out. If a message needs different words, write the change next to it and send it to the project team.

**Status.** **Built** means it is sent today. **Proposed** means we have written it and it waits for your yes. **Planned** means it is not built yet.

**Rules for every message.** It never contains a result, a value, a diagnosis or a medicine, only that something is ready and a link to the portal. Emails open with "Dear" and the first name and close with "Regards, The Schoeman Clinic team", then the clinic's phone, email and WhatsApp. WhatsApp messages open with "Hello" and the first name.

**WhatsApp.** WhatsApp goes alongside every patient email to patients with a phone number, as you confirmed on 3 December. A patient can turn it off in their portal. A patient who was asked on the registration form and did not consent does not receive it unless they turn it on.

## Booking

### Appointment booked

**When:** the patient books online, or the team books. **To:** the patient. **Status:** Built.

> **Email.** Subject: *Your appointment is booked*
> Dear [first name], your appointment with [doctor] is booked for [day, date, time]. If you need to change or cancel it, please contact the clinic at least 48 hours before.
>
> **WhatsApp.** Hello [first name], your appointment with [doctor] is booked for [day, date, time]. To change it, please contact the clinic at least 48 hours before.

When a new patient books online, the email adds: before the appointment the clinic will be in touch to confirm your details and invite you to your portal, and a line to say if it was not them.

### Appointment moved or cancelled

**When:** the team moves or cancels an appointment. **To:** the patient. **Status:** Built.

> **Email.** Subject: *Your appointment has moved* or *Your appointment has been cancelled*
> Your appointment has moved. It is now with [doctor] on [day, date, time]. Or: your appointment with [doctor] on [day, date, time] has been cancelled. If you did not expect this, or would like a new time, please contact the clinic.
>
> **WhatsApp.** Hello [first name], your appointment has moved. It is now with [doctor] on [day, date, time]. Please contact the clinic if this time does not suit you. Or: your appointment on [day, date, time] has been cancelled. Please contact the clinic if you would like a new time.

## Joining the clinic

### Invitation to the portal

**When:** a PA or admin invites the person. **To:** the new patient, guardian or team member. **Status:** Built.

> **Email.** Subject: *Your invitation to The Schoeman Clinic*
> Dear [first name], [inviter] has invited you to [join Clinic Hub]. You will choose your own password. The link works once and expires after three days.

No WhatsApp: the person has no account yet.

## Blood tests

### Blood test ordered

**When:** a doctor or PA orders the test. **To:** the patient. **Status:** Built.

> **Email.** Subject: *Your blood test is ready to book*
> Dear [first name], your clinician has ordered a blood test for you. Please pay for it in your portal, and the sample details will follow.
>
> **WhatsApp.** Hello [first name], your clinician has ordered a blood test for you. Please sign in to your portal to pay and see how to prepare.

### Payment received

**When:** Stripe confirms the payment. **To:** the patient. **Status:** Built.

> **Email.** Subject: *We have received your payment*
> Dear [first name], thank you. We have received your payment of £[amount] for your blood test. Your request form and barcode, and how to prepare, are in your portal.
>
> **WhatsApp.** Hello [first name], we have received your payment for your blood test. Your barcode and how to prepare are in your portal.

### Payment reminder, then closing the order

**When:** 3 days and 7 days after the order if unpaid, then at 30 days the order closes. **To:** the patient. **Status:** Built.

> **Email.** Subject: *Your blood test is waiting for payment*
> Dear [first name], your blood test is still waiting for payment. Please open your order to pay and see how to prepare. If you no longer need it, you can ignore this email.
>
> **WhatsApp.** Hello [first name], your blood test is still waiting for payment. Please sign in to your portal to pay and see how to prepare.
>
> **At 30 days, email.** Subject: *Your blood test order has closed.* Your blood test order has now closed because it was not paid for within 30 days. If you still need the test, please contact the clinic and we will set up a new order.
>
> **At 30 days, WhatsApp.** Hello [first name], your blood test order has closed because it was not paid for within 30 days. Please contact the clinic if you still need the test.

### Blood test refunded

**When:** an admin refunds the order, or it is refunded in Stripe. **To:** the patient. **Status:** Built.

> **Email.** Subject: *Your blood test has been refunded*
> Dear [first name], we have refunded £[amount] for your blood test, to the card you paid with. Your bank decides when it shows on your statement, usually within 10 working days.
>
> **WhatsApp.** Hello [first name], we have refunded £[amount] for your blood test. Your bank decides when it shows on your statement, usually within 10 working days.

### Reminders to have the blood test taken

**When:** about 4, 2 and 1 weeks before the appointment, while no bloods are in. The due date for the sample stays at 14 days before the appointment. **To:** the patient, for every appointment booked in Clinic Hub that needs bloods: initial appointments do, and the doctor, nurse, PA or admin can say otherwise for any appointment. **Status:** Built, not yet switched on. We switch it on once you agree the wording and Semble has stopped sending its own.

> **Email.** Subject: *A reminder to have your blood test*
> Dear [first name], your appointment with [doctor] is in [number] weeks. Please have your blood test taken by [date], so your doctor has your results at your appointment. Your order is in your portal: [link].
>
> **WhatsApp.** Hello [first name], your appointment is in [number] weeks. Please have your blood test taken by [date]. Your order is in your portal.

### Bloods still missing a week before the appointment

**When:** 7 days before the appointment, if no bloods are in. **To:** the clinic inbox, and admins and PAs on the dashboard, never one person, so nothing is lost when someone is away. **Status:** Built.

> **Email to the team.** Subject: *Bloods still missing for an appointment*
> Hello, a patient has no blood results a week before their appointment. Open the dashboard to chase them or move the appointment. No name or result is in this email.

## Before the appointment

### Reminder three days before

**When:** 3 days before the appointment. It is for the appointment only, not for blood tests. **To:** the patient. **Status:** Built. The cancellation fee and card paragraphs are included once saved cards are switched on, for appointment types that have a fee. Not yet switched on: we need your agreement to the wording.

> **Email.** Subject: *Looking forward to seeing you on [day, date]*
> Dear [first name], we are looking forward to welcoming you for your appointment with [doctor] on [day, date] at [time] UK time. Your appointment will be [at our Harley Street clinic, 96 Harley Street, London W1G 7HY / at our Wimbledon clinic, 4 St Marks Place, Wimbledon, London SW19 7NP / online, using the secure link below].
>
> If you are joining us from outside the UK, please check the time where you are. London is on Greenwich Mean Time (GMT) from late October to late March, and British Summer Time (BST, GMT+1) for the rest of the year.
>
> **Before your appointment.** If we asked you to complete blood tests or questionnaires before your visit, please make sure these are done so your doctor can review everything with you in full. For appointments in clinic, please arrive a few minutes early. For virtual appointments, join from somewhere quiet and private, with a good internet connection.
>
> **If your plans change.** We understand that life does not always go to plan, and we would always rather hear from you than not. Each consultation is time set aside especially for you. We keep a waiting list of patients hoping for an earlier appointment, so when we have enough notice we can offer your time to someone else.
>
> **Our cancellation policy.** We ask for at least 48 hours' notice to cancel or reschedule, not counting weekends and UK bank holidays. Our team is available Monday to Friday, 9am to 5pm UK time. A message that reaches us outside these hours is treated as received when the clinic next opens. If we receive less than 48 hours' notice, or you are unable to attend, a late cancellation fee equal to your consultation fee (£[amount]) will be taken from the card you registered when booking. This is the only charge for a late cancellation or a missed appointment, and we will send a receipt. If something unexpected or serious happens, please talk to us.
>
> **How to make changes.** Reply to this email, email info@theschoemanclinic.com, or call +44 (0)20 3006 3224, Monday to Friday, 9am to 5pm UK time.
>
> **Your card details.** Your card is held securely by our payment provider, Stripe, and is never stored by the clinic. It is only used for charges described in our booking terms.
>
> **WhatsApp.** Hello [first name], we look forward to seeing you on [day, date] at [time] UK time. To move or cancel, we need at least 48 hours' notice, not counting weekends and UK bank holidays. Reply here or call +44 (0)20 3006 3224.

### Short policy for the end of every email

**When:** at the foot of every patient email. **Status:** Proposed, with your wording.

> Our cancellation policy: We ask for at least 48 hours' notice to cancel or reschedule an appointment, not counting weekends and UK bank holidays. All times are UK time (GMT/BST). Messages received outside our opening hours (Monday to Friday, 9am to 5pm) are treated as received when the clinic next opens. As set out in our booking terms, if we receive less notice, or you are unable to attend, the full consultation fee will be charged to the card you registered when booking. If something unexpected happens, please contact us on +44 (0)20 3006 3224 or at info@theschoemanclinic.com.

## Results

### A new result is ready

**When:** a doctor releases a report, which is a separate step after signing it off, normally once you have seen the patient. **To:** the patient. **Status:** Built.

> **Email.** Subject: *A new result is ready in your portal*
> Dear [first name], a doctor at The Schoeman Clinic has reviewed one of your tests and shared it with you in your portal. For your privacy, we never send results by email. You will be asked to sign in.
>
> **WhatsApp.** Hello [first name], a doctor at The Schoeman Clinic has shared a new result with you. Sign in to see it: [link]

### A lab file is waiting

**When:** a lab report arrives that no one has matched yet. **To:** the clinic's PAs and admins, by email and in Clinic Hub. **Status:** Built. It carries no name and no value.

> **Email to the team.** Subject: *A lab report is waiting in the import queue*

## After the appointment

### Feedback survey, and one reminder

**When:** the day after an appointment, and a reminder 3 days later if unanswered. **To:** the patient. **Status:** Built.

> **Email.** Subject: *How was your appointment?*
> Dear [first name], thank you for your recent appointment. We would value a minute of your time to hear how it went. Every answer is read by the clinic.
>
> **WhatsApp.** Hello [first name], thank you for your recent appointment. We would value your feedback: it takes less than a minute in your portal.
>
> **Reminder.** Subject: *A reminder: how was your appointment?* Dear [first name], a few days ago we asked how your recent appointment went. We would value your answer if you have a moment.

An amber or red answer alerts the team (red also the patient's doctors), without the patient's name in the email.

### A document or letter is shared

**When:** the team shares a document or a letter in the portal. **To:** the patient. **Status:** Built.

> **Email.** Subject: *A new document is in your portal*
> Dear [first name], the clinic has shared a new letter or document with you in your portal.
>
> **WhatsApp.** Hello [first name], the clinic has shared a new document with you. Please sign in to your portal to read it.

### The clinic replies to a question

**When:** the team answers a question from the portal. **To:** the patient. **Status:** Built.

> **Email.** Subject: *The clinic has replied to your question*
> Dear [first name], the clinic has replied to your question. For your privacy, the reply is in your portal.
>
> **WhatsApp.** Hello [first name], the clinic has replied to your question. Please sign in to your portal to read it.

## Prescriptions

### Repeat request received

**When:** the patient has paid the repeat fee. **To:** the patient, and the clinic inbox. **Status:** Built.

> **Email.** Subject: *We have received your repeat prescription request*
> Dear [first name], thank you. We have received your repeat prescription request and your payment. The clinic will review it, and you can follow its progress in your portal.
>
> **WhatsApp.** Hello [first name], we have received your repeat prescription request and payment. You can follow it in your portal.

### Repeat request approved, sent to the pharmacy or declined

**When:** the team changes the request. **To:** the patient. **Status:** Built.

> **Email.** Subject: *Your repeat prescription request is approved*, or *Your repeat prescription has gone to the pharmacy*, or *An update on your repeat prescription request*
> Dear [first name], your repeat prescription request has been approved. You can follow it in your portal until it goes to the pharmacy. Or: your repeat prescription has been sent to the pharmacy. Or, for a decline: there is an update on your repeat prescription request. For your privacy, the details are in your portal.
>
> **WhatsApp.** Hello [first name], there is an update on your repeat prescription request. Please sign in to your portal to see it.

### Part of a payment refunded

**When:** an admin refunds part of a blood test or repeat fee payment. **To:** the patient. **Status:** Built.

> **Email.** Subject: *Part of your payment has been refunded*
> Dear [first name], we have refunded £[amount], part of a payment you made, to the card you paid with. Your bank decides when it shows on your statement, usually within 10 working days. If you have any questions, please reply to this email.
>
> **WhatsApp.** Hello [first name], we have refunded £[amount] to the card you paid with. Your bank decides when it shows on your statement, usually within 10 working days.

### Saving a card

**When:** shown in the portal when a patient saves a card. **Status:** Built; not yet switched on. Please agree the wording.

> I agree that my card is saved securely by Stripe, the clinic's card payment provider, and that if I give less than 48 hours' notice to cancel or move an appointment, not counting weekends and UK bank holidays, or do not attend, a fee equal to my consultation fee will be charged to it.

### Cancellation fee receipt

**When:** an admin charges the fee for a late cancellation, a late move or a missed appointment. Nothing is charged automatically. **To:** the patient. **Status:** Built; saved cards are not yet switched on.

> **Email.** Subject: *Your receipt: cancellation fee*
> Dear [first name], this is your receipt for £[amount], charged to your saved card under our cancellation policy for your appointment on [date]. This is the only charge for a late cancellation or a missed appointment. If something unexpected or serious happened, please talk to us: reply to this email, write to info@theschoemanclinic.com or call +44 (0)20 3006 3224.
>
> **WhatsApp.** Hello [first name], £[amount] has been charged to your saved card under our cancellation policy. We have emailed your receipt.

### Repeat fee refunded

**When:** the fee is refunded. **To:** the patient. **Status:** Built.

> **Email.** Subject: *Your repeat prescription fee has been refunded*
> Dear [first name], we have refunded £[amount], the fee for your repeat prescription request, to the card you paid with. Your bank decides when it shows on your statement, usually within 10 working days.
>
> **WhatsApp.** Hello [first name], we have refunded £[amount], the fee for your repeat prescription request. Your bank decides when it shows on your statement, usually within 10 working days.

### A prescription is running out

**When:** three weeks before a supply ends, checked daily. **To:** the patient. **Status:** Built.

> **Email.** Subject: *Time to request your repeat prescription*
> Dear [first name], one of your prescriptions runs out within the next three weeks. Please request a repeat in your portal now, so there is time to prepare it and send it to you.
>
> **WhatsApp.** Hello [first name], one of your prescriptions runs out within three weeks. Please request a repeat in your portal.

### A prescription by email

**When:** a doctor on the patient's care team sends an approved repeat to a pharmacy that does not use SignatureRx. **To:** the pharmacy, with the prescription attached as a PDF carrying the doctor's signature. **Status:** Built; not yet switched on. We need each pharmacy's email address, each doctor's signature and your confirmation that the pharmacies accept it.

> **Email.** Subject: *Prescription from The Schoeman Clinic, reference [reference]*
> Please find attached a private prescription from The Schoeman Clinic, reference [reference]. If anything is unclear, or you cannot dispense it, please call us on +44 (0)20 3006 3224 or reply to info@theschoemanclinic.com.

## Questions for you

1. **WhatsApp on the registration form.** The form asks new patients to tick a box to receive WhatsApp, and those who leave it empty do not receive it. Is that right, or should the wording change?
2. **Releasing results.** Signing off and releasing are now two steps. For now any doctor can release what another signed, and both names are kept. Should only the doctor who signed be able to release?
3. **The wording.** Please read each message. For any you want changed, write the new words under the message and tell us. We will update the system.
4. **The three-day reminder.** Please agree the wording above, with its cancellation fee and card paragraphs.
