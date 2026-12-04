"use client";

import { useActionState, useState, useTransition } from "react";

import { FormMessage } from "@/components/profile/form-message";
import { Button } from "@/components/ui/button";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { cancelCloudRx, checkCloudRxStatus, searchCloudRxProducts, sendToCloudRx, settleCloudRxSend, type CloudRxFormState } from "@/lib/cloudrx/actions";
import type { CloudRxProduct } from "@/lib/cloudrx/client";

const initial: CloudRxFormState = {};

type Item = { search: string; productId: number; medication: string; pack: string; quantity: string; dosageInstructions: string; results: CloudRxProduct[] | null; searchError: string | null };

/** One medicine: find the CloudRx product, then packs, quantity and directions. */
function ItemFields({ index, item, onChange }: { index: number; item: Item; onChange: (change: Partial<Item>) => void }) {
  const [searching, startSearch] = useTransition();
  const search = () =>
    startSearch(async () => {
      const result = await searchCloudRxProducts(item.search);
      onChange({ results: result.products ?? [], searchError: result.error ?? (result.products?.length ? null : "Nothing starts with that at CloudRx.") });
    });
  return (
    <fieldset className="flex flex-col gap-3 rounded-card border border-surface-border p-4">
      <legend className="type-value px-1">Medicine {index + 1}</legend>
      {item.productId ? (
        <p className="type-body">
          CloudRx product: <span className="type-value">{item.medication}</span>{" "}
          <Button type="button" size="sm" variant="ghost" onClick={() => onChange({ productId: 0, results: null })}>
            Change
          </Button>
        </p>
      ) : (
        <div className="flex flex-col gap-2">
          <div className="flex flex-wrap items-end gap-2">
            <Field id={`cloudrx-search-${index}`} label="Find it at CloudRx: type the first three letters or more of its name">
              <Input
                id={`cloudrx-search-${index}`}
                value={item.search}
                onChange={(e) => onChange({ search: e.target.value })}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    if (item.search.trim().length >= 3) search();
                  }
                }}
                maxLength={60}
              />
            </Field>
            <Button type="button" variant="outline" size="sm" loading={searching} onClick={search} disabled={item.search.trim().length < 3}>
              Search
            </Button>
          </div>
          <div aria-live="polite" className="sr-only">
            {searching ? "Searching CloudRx" : item.results ? `${item.results.length} ${item.results.length === 1 ? "product" : "products"} found` : ""}
          </div>
          {item.searchError ? <p role="status" className="type-small text-content-muted">{item.searchError}</p> : null}
          {item.results && item.results.length > 0 ? (
            <ul className="flex flex-col divide-y divide-surface-border rounded-card border border-surface-border">
              {item.results.map((p) => (
                <li key={p.productId} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
                  <span className="type-small">
                    {p.name}
                    {p.packSize ? ` · pack of ${p.packSize}${p.units ? ` ${p.units}` : ""}` : ""}
                    {p.price !== null ? ` · £${p.price.toFixed(2)}` : ""}
                    {p.outOfStock ? " · out of stock" : ""}
                    {p.controlled ? " · controlled drug" : ""}
                  </span>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    disabled={p.controlled}
                    aria-label={p.controlled ? `${p.name} is a controlled drug and cannot be sent this way` : `Choose ${p.name}`}
                    onClick={() => onChange({ productId: p.productId, medication: p.name, quantity: item.quantity || (p.packSize ? String(p.packSize) : ""), results: null })}
                  >
                    Choose
                  </Button>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      )}
      <div className="grid gap-3 sm:grid-cols-[8rem_8rem_minmax(0,1fr)]">
        <Field id={`cloudrx-pack-${index}`} label="Packs">
          <Input id={`cloudrx-pack-${index}`} type="number" min={1} max={50} value={item.pack} onChange={(e) => onChange({ pack: e.target.value })} required />
        </Field>
        <Field id={`cloudrx-quantity-${index}`} label="Quantity">
          <Input id={`cloudrx-quantity-${index}`} type="number" min={0} step="any" value={item.quantity} onChange={(e) => onChange({ quantity: e.target.value })} required />
        </Field>
        <Field id={`cloudrx-directions-${index}`} label="Directions">
          <Input id={`cloudrx-directions-${index}`} value={item.dosageInstructions} onChange={(e) => onChange({ dosageInstructions: e.target.value })} maxLength={500} required />
        </Field>
      </div>
    </fieldset>
  );
}

/** A doctor sends an approved repeat request to CloudRx, item by item, with a delivery option. */
export function SendToCloudRxForm({ requestId, itemNames, couriers }: { requestId: string; itemNames: string[]; couriers: { code: string; label: string }[] }) {
  const [state, action, pending] = useActionState(sendToCloudRx, initial);
  const [items, setItems] = useState<Item[]>(() =>
    itemNames.map((name) => ({ search: name.split(/\s+/)[0] ?? "", productId: 0, medication: name, pack: "1", quantity: "", dosageInstructions: "", results: null, searchError: null })),
  );
  const [courier, setCourier] = useState(couriers[0]?.code ?? "");
  const [confirmed, setConfirmed] = useState(false);
  const payload = items.map((i) => ({ productId: i.productId, medication: i.medication, pack: Number(i.pack), quantity: Number(i.quantity), dosageInstructions: i.dosageInstructions }));
  return (
    <form action={action} className="flex flex-col gap-4">
      <input type="hidden" name="requestId" value={requestId} />
      <input type="hidden" name="items" value={JSON.stringify(payload)} />
      {items.map((item, i) => (
        <ItemFields key={i} index={i} item={item} onChange={(change) => setItems((all) => all.map((x, j) => (j === i ? { ...x, ...change } : x)))} />
      ))}
      <Field id="cloudrx-courier" label="Delivery">
        <Select id="cloudrx-courier" name="courier" value={courier} onChange={(e) => setCourier(e.target.value)} required>
          {couriers.map((c) => (
            <option key={c.code} value={c.code}>
              {c.label}
            </option>
          ))}
        </Select>
      </Field>
      <label className="type-body flex items-start gap-3">
        <input type="checkbox" name="confirmed" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} className="mt-1 size-4 shrink-0 accent-secondary" required />
        I have checked this prescription and I am the prescriber. CloudRx dispenses it and posts it to the patient.
      </label>
      <FormMessage state={state} />
      <div>
        <ConfirmButton
          loading={pending}
          disabled={items.some((i) => !i.productId)}
          confirmTitle="Send this prescription to CloudRx?"
          confirmText="It goes to CloudRx at once, in your name and with your GMC number."
          confirmLabel="Send"
        >
          Send to CloudRx
        </ConfirmButton>
      </div>
    </form>
  );
}

export function CheckCloudRxButton({ id }: { id: string }) {
  const [state, action, pending] = useActionState(checkCloudRxStatus, initial);
  return (
    <form action={action} className="flex flex-col gap-1">
      <input type="hidden" name="id" value={id} />
      <div>
        <Button type="submit" size="sm" variant="outline" loading={pending}>
          Check with CloudRx
        </Button>
      </div>
      <FormMessage state={state} />
    </form>
  );
}

export function CancelCloudRxForm({ id }: { id: string }) {
  const [state, action, pending] = useActionState(cancelCloudRx, initial);
  return (
    <form action={action} className="flex flex-wrap items-end gap-2">
      <input type="hidden" name="id" value={id} />
      <Field id={`cloudrx-cancel-${id}`} label="Reason for cancelling">
        <Input id={`cloudrx-cancel-${id}`} name="reason" maxLength={300} required />
      </Field>
      <ConfirmButton variant="destructive" size="sm" loading={pending} confirmTitle="Cancel this CloudRx order?" confirmText="CloudRx cancels it only if it has not been processed or paid yet." confirmLabel="Cancel order" confirmVariant="destructive">
        Cancel order
      </ConfirmButton>
      <div className="basis-full">
        <FormMessage state={state} />
      </div>
    </form>
  );
}

/** For a send CloudRx never confirmed: after checking with CloudRx, record what happened. */
export function SettleCloudRxForm({ id }: { id: string }) {
  const [state, action, pending] = useActionState(settleCloudRxSend, initial);
  const [outcome, setOutcome] = useState<"created" | "not_created">("created");
  return (
    <form action={action} className="flex flex-col gap-3 rounded-card border border-surface-border p-4">
      <input type="hidden" name="id" value={id} />
      <p className="type-small text-content-muted">Ask CloudRx whether they received this reference, then record the answer here.</p>
      <div className="flex flex-wrap gap-4">
        <label className="type-body flex items-center gap-2">
          <input type="radio" name="outcome" value="created" checked={outcome === "created"} onChange={() => setOutcome("created")} className="size-4 accent-secondary" />
          CloudRx has it
        </label>
        <label className="type-body flex items-center gap-2">
          <input type="radio" name="outcome" value="not_created" checked={outcome === "not_created"} onChange={() => setOutcome("not_created")} className="size-4 accent-secondary" />
          CloudRx does not have it
        </label>
      </div>
      {outcome === "created" ? (
        <Field id={`cloudrx-order-${id}`} label="CloudRx's order number">
          <Input id={`cloudrx-order-${id}`} name="orderNumber" inputMode="numeric" maxLength={9} required />
        </Field>
      ) : null}
      <FormMessage state={state} />
      <div>
        <Button type="submit" size="sm" variant="outline" loading={pending}>
          Record it
        </Button>
      </div>
    </form>
  );
}
