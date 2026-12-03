import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { RemoveCardForm, SaveCardForm } from "@/components/cards/forms";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { getSavedCardFor } from "@/lib/data/cards";
import { getPortalPatientId } from "@/lib/data/education";
import { isCardSavingOn } from "@/lib/env";
import { formatDate } from "@/lib/format";

export const metadata: Metadata = { title: "Payment card · The Schoeman Clinic" };

/** The card saved for the cancellation fee. */
export default async function PortalCardPage({ searchParams }: { searchParams: Promise<{ saved?: string; booked?: string; removed?: string }> }) {
  if (!isCardSavingOn()) redirect("/portal/appointments");
  const { saved, booked, removed } = await searchParams;
  const patient = await getPortalPatientId();
  if (!patient) return <EmptyState>Your record is not ready yet.</EmptyState>;
  const card = await getSavedCardFor(patient.id);
  return (
    <>
      <PageHeader eyebrow="Appointments" title="Payment " accent="card" description="A card is kept for our cancellation policy. It is held by Stripe and never stored by the clinic." />
      {booked && !card ? (
        <div className="mb-6">
          <Alert variant="info">
            <AlertDescription>Your appointment is booked. Please save a card to go with it.</AlertDescription>
          </Alert>
        </div>
      ) : null}
      {saved ? (
        <div className="mb-6">
          <Alert variant="success">
            <AlertDescription>Thank you. Your card is saved; it can take a moment to show here.</AlertDescription>
          </Alert>
        </div>
      ) : null}
      {removed && !card ? (
        <div className="mb-6">
          <Alert variant="success">
            <AlertDescription>Your card has been removed.</AlertDescription>
          </Alert>
        </div>
      ) : null}
      {card ? (
        <p className="type-body mb-6">
          Saved: {card.brand} ending {card.last4}, expires {String(card.expMonth).padStart(2, "0")}/{card.expYear}. Agreed on {formatDate(card.savedAt)}.
        </p>
      ) : null}
      {patient.canAct ? <SaveCardForm replacing={Boolean(card)} /> : <p className="type-body text-content-muted">Someone who can act for this person saves the card.</p>}
      {card && patient.canAct ? (
        <div className="mt-8">
          <RemoveCardForm />
        </div>
      ) : null}
    </>
  );
}
