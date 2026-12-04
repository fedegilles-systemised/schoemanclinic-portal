/** One step of the admin import from GoHighLevel, as `/api/clinic/ghl/import` answers it. */
export type ImportStep = { next: number | null; contacts: number; added: number; error?: string };
