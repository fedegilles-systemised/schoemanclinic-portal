import { createHash } from "node:crypto";

/**
 * Nordic's web service, with nothing that touches the network or the environment, so it can be
 * checked on its own. Nordic signs every call with a HashString: the values of the parameters, in
 * the order of the function, followed by the shared key, run through MD5 and written in capitals.
 * Nordic's note says to put the text in capitals first; their server does not (checked against
 * their sandbox on 1 December 2026), so only the result is in capitals.
 */

const NAMESPACE = "http://tempuri.org/";

export type NordicParams = ReadonlyArray<readonly [name: string, value: string]>;

export function nordicHash(params: NordicParams, hashKey: string): string {
  const text = params.map(([, value]) => value).join("") + hashKey;
  return createHash("md5").update(text, "utf8").digest("hex").toUpperCase();
}

function escapeXml(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function unescapeXml(value: string): string {
  return value
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, "&");
}

/** The SOAP request for one operation. The parameters are in Nordic's order and the hash is added last. */
export function nordicEnvelope(operation: string, params: NordicParams, hashKey: string): string {
  const fields = params.map(([name, value]) => `<${name}>${escapeXml(value)}</${name}>`).join("");
  return (
    '<?xml version="1.0" encoding="utf-8"?>' +
    '<soap:Envelope xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/"><soap:Body>' +
    `<${operation} xmlns="${NAMESPACE}">${fields}<HashString>${nordicHash(params, hashKey)}</HashString></${operation}>` +
    "</soap:Body></soap:Envelope>"
  );
}

export const nordicSoapAction = (operation: string): string => `"${NAMESPACE}${operation}"`;

/** The JSON text Nordic puts inside <OperationResult>, or null when the answer is a SOAP fault or has no result. */
export function nordicResultText(operation: string, xml: string): string | null {
  const match = new RegExp(`<${operation}Result>([\\s\\S]*?)</${operation}Result>`).exec(xml);
  return match ? unescapeXml(match[1]) : null;
}

/** Nordic's own date format for GetVMSPatientList: dd-MMM-yyyy, in English (01-Jan-2026). */
export function nordicDate(date: Date): string {
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const day = String(date.getUTCDate()).padStart(2, "0");
  return `${day}-${months[date.getUTCMonth()]}-${date.getUTCFullYear()}`;
}

/** A Nordic date of birth (01-Jan-1990) as an ISO date, or null when it does not read. */
export function nordicDateToIso(value: string): string | null {
  const months = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
  const match = /^(\d{1,2})-([A-Za-z]{3})-(\d{4})$/.exec(value.trim());
  if (!match) return null;
  const month = months.indexOf(match[2].toLowerCase());
  if (month < 0) return null;
  const day = Number(match[1]);
  const year = Number(match[3]);
  const date = new Date(Date.UTC(year, month, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month || date.getUTCDate() !== day) return null;
  return `${String(year).padStart(4, "0")}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}
