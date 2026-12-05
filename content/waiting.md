## How to use this page

This is the one list of what we need from you, in order of priority. Everything else in the knowledge base is information: how Clinic Hub works, the guides and the wording of each message. Work from this page, and answer in the knowledge base or by one reply to the project team. We update the list as items are done.

**Why the order.** The first group stops us finishing the first usable version this month. The second group is needed before we go live in January. The third can wait until after go-live.

## This week

| # | What we need | Why | How |
| --- | --- | --- | --- |
| 1 | Read the **[Messages](/knowledge-base/messages)** page and tell us any wording to change. Answer its questions: the WhatsApp box on the registration form, who may release results, the three-day reminder wording | The reminders are built and wait for your agreement before they are switched on | Write on the page or reply once to the project team |
| 2 | Send the **TDL email**. The text is base email A on the [Roadmap](/knowledge-base/roadmap#base-emails) | Until TDL answers we cannot send orders to TDL or match its results automatically | Copy, fill the square brackets, send from the clinic's address |
| 3 | Check the **cancellation fees** on Booking settings, tell us the fee for the **60-minute follow-up**, and agree the **card consent wording** on the [Messages](/knowledge-base/messages) page. We use Stripe as the card provider | Saved cards and the late-cancellation fee are built and wait for your agreement before they are switched on | Reply |
| 4 | Which appointment types **need bloods before the visit** | The blood reminders follow this list | Reply with the list |
| 5 | **Full addresses for Harley Street and Wimbledon**, as patients should see them in reminders | They are added as locations and the reminders give the address | Reply, or an admin adds them under Booking settings |
| 6 | **Prescriptions by email.** Each pharmacy's email address, each doctor's signature image and GMC number, and **written confirmation from the pharmacies that they accept a prescription signed with a signature image**. UK rules ask for an advanced electronic signature on electronic prescriptions, so please ask them. Please also have each pharmacy confirm its address, and that it is content to receive prescriptions by email | It is built and stays switched off until then | Add the addresses under Prescriptions; each doctor adds their signature on their profile; forward the pharmacies' replies |

## Before we go live

| # | What we need | Why | How |
| --- | --- | --- | --- |
| 7 | **SignatureRx.** The connection with PCCA and SignatureRx, and each doctor's integration code (CloudRx is item 9) | A doctor cannot send a prescription from Clinic Hub until the codes are in | Base email B on the [Roadmap](/knowledge-base/roadmap#base-emails) |
| 8 | **AssemblyAI's data processing agreement.** The clinic signs it on its own AssemblyAI account | Call recording stays off until it is signed | Base email E on the [Roadmap](/knowledge-base/roadmap#base-emails) |
| 9 | **CloudRx (Molecule).** Sandbox access is requested and George has asked Andy for the clinic code and whether each doctor needs their own code. Please confirm: **(a)** should orders be Patient Pay (CloudRx sends the patient a payment link) or Account (CloudRx invoices the clinic)? The onboarding form says Patient Pay. **(b)** How should the £30 prescriber fee work with orders sent from Clinic Hub? **(c)** Ask CloudRx to confirm in writing that an order sent from Clinic Hub, with the doctor's name and GMC number, is accepted as the prescription. **(d)** Ask CloudRx for their data processing agreement. Please also change the CloudRx portal password, as it was sent by email | Sending prescriptions straight to CloudRx, which posts the medicine to the patient. It is built and switches on when CloudRx's keys arrive | Reply to us with (a) and (b); (c) and (d) by email to CloudRx, or on a call |
| 10 | **Anthropic developer account** for letter drafts and the assistant (Ask the record, across patients and the library, and suggested follow-up). Set up an account in the clinic's name on Anthropic's console, accept its data processing terms (and zero data retention if offered), set a monthly spend limit, and send us an API key through the password manager | Drafting letters from the consultation note is built and stays switched off until then | We can do it together on a call |
| 11 | **The clinic's AI and research choices.** Agree the privacy notice wording for sending records to Anthropic when the team asks the assistant, and for anonymised research; agree the new consent wording "Environmental data from my area"; and approve a paid weather data service (Open-Meteo) for environmental data | The assistant, research outcomes and environmental data are built and switched off until then | Reply, or on a call |
| 12 | **Stripe webhook check.** On the clinic's Stripe account, under Developers and Webhooks, the Clinic Hub address must listen for: checkout.session.completed, checkout.session.async_payment_succeeded, charge.refunded, refund.failed and charge.refund.updated | Payments and refunds are only recorded in Clinic Hub if Stripe tells it | On a call with Dr Schoeman |
| 13 | **GoHighLevel telephone registration** (regulatory bundle) | The phone system, texts after a missed call and Conversations in Clinic Hub need it | Base item D on the [Roadmap](/knowledge-base/roadmap#base-emails). We can do it on a call |
| 14 | **Oura and WHOOP.** Register a developer application in the clinic's name with each, and send us the keys | We cannot connect wearables without them | Base item F on the [Roadmap](/knowledge-base/roadmap#base-emails) |
| 15 | **GutMap and Regenerus.** Whether they are ordered and paid in Clinic Hub, or only recorded as awaited | Decides what we build for them. GutMap has a landing page; Regenerus needs a manual order in their platform | Reply |
| 16 | **Supplements for your letters.** The supplements spreadsheet, your discount codes and the Healf storefront link | So each letter can end with a summary of supplements and where to buy them | Send the three items |
| 17 | **Moving from Semble.** What must come across: historical PDFs, notes, contacts, and who checks them | Nothing moves until we know what Semble can export | Reply |
| 18 | **Your domain.** Who manages the clinic's domain, and when it can move to the new site and portal | Going live means swapping the portal and website to your domain | Tell us when you are ready |

## After go-live

| # | What | Note |
| --- | --- | --- |
| 19 | Packages and clinical pathways | Planned, once notes, orders and follow-ups are in use |
| 20 | Giving Claude access to the website on GitHub | A short call after go-live |
| 21 | A call with the clinic team | To go through the portal together |

## What is done on our side

- The dashboard boxes open their list when clicked, and its fourth box shows the follow-up still to do today.
- Letters: a doctor writes a consultation letter, edits and signs it; it opens as a PDF with their signature, and a doctor or PA can share it with the patient.
- Reminders before appointments, sign-off and release as two steps, registration of children by a guardian, saved cards with the late cancellation fee, and prescriptions by email. Reminders, cards and prescriptions by email stay switched off until your answers above.
- WhatsApp alongside every patient email, ready for when the messaging system is connected.
- Electronic signatures in the portal, letters to the GP, a timeline of what was sent, results still awaited, and patients' messages filed into notes.
- Follow-up after each appointment: the day's patients with five steps each (letter, tasks, prescription, referral, special investigations), replacing the separate tracker.
- Letter drafts: Claude drafts a consultation letter from the doctor's note for the doctor to check and sign. Switched off until the Anthropic account above is set up.
- A Letters page across all patients, and team messages that read more like a chat app.
- Send to CloudRx: a doctor sends an approved repeat to CloudRx, which posts the medicine to the patient. It switches on when CloudRx's keys arrive (item 9).
- Locations: Harley Street, Wimbledon and Virtual (which replaces "Online"), each with its address under Booking settings.
- Patient messages bring across GoHighLevel's whole history by themselves and keep it as long as GoHighLevel does; an Unread view, with contacts who are not patients counted too.
- Clinic intelligence: a Library of the clinic's protocols and example letters, an assistant that answers from a patient's record, across patients or from the library with its sources, suggested follow-up from the note, research outcomes from consenting patients, and environmental data by area. Switched off until items 10 and 11.
- Every sign-in starts on the Dashboard with the sidebar folded; Follow-up "Everything still to do"; a count on Questions; and switching a team member's account off when they leave.
- This page, the Messages page and the user flow chart.
- The answers you gave on 2 December, now in the flow chart and the messages.
