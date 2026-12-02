import "server-only";

import { z } from "zod";

import { getNordicEnv } from "@/lib/env";
import {
  nordicDate,
  nordicDateToIso,
  nordicEnvelope,
  nordicResultText,
  nordicSoapAction,
  type NordicParams,
} from "@/lib/labs/nordic-protocol";

/**
 * Nordic Group's web service (kit orders and results). Only reads are here: the patients Nordic
 * holds for the clinic, their orders and the state of an order. Nothing is written to Nordic.
 * Operations that Nordic has not shown us a real answer for (the result file link and the test
 * status) are left out until a sandbox order reaches its final state; see docs/CONTEXT.md.
 */

const FAILURE = z.object({ success: z.literal(false), error: z.object({ code: z.number(), message: z.string() }) });

const patientsAnswer = z.object({
  success: z.literal(true),
  Users: z.array(
    z.object({
      UserAccountCode: z.string(),
      PatientName: z.string(),
      Email: z.string(),
      Gender: z.string().optional(),
      DOB: z.string().optional(),
    }),
  ),
});

// Nordic sends an empty list as the text "[]" and a full one as an array.
const ordersAnswer = z.object({
  success: z.literal(true),
  Orders: z.union([z.array(z.string()), z.literal("[]")]),
});

const orderStatusAnswer = z.object({
  success: z.literal(true),
  data: z.object({
    CustomerName: z.string().optional(),
    OrderNo: z.string(),
    paymentstatus: z.string().optional(),
    shipmentstatus: z.string().optional(),
  }),
  Statuslog: z.array(z.unknown()).optional(),
});

export type NordicPatient = { userAccountCode: string; name: string; email: string; dateOfBirth: string | null };
export type NordicOrderStatus = { orderNo: string; payment: string | null; shipment: string | null };

async function call(operation: string, extra: NordicParams): Promise<unknown> {
  const env = getNordicEnv();
  const params: NordicParams = [
    ["AccessUserName", env.NORDIC_API_USER],
    ["AccessUserPassword", env.NORDIC_API_PASSWORD],
    ["AccessAccountNo", env.NORDIC_API_ACCOUNT],
    ...extra,
  ];
  const response = await fetch(env.NORDIC_API_URL, {
    method: "POST",
    headers: { "Content-Type": "text/xml; charset=utf-8", SOAPAction: nordicSoapAction(operation) },
    body: nordicEnvelope(operation, params, env.NORDIC_API_HASH_KEY),
    cache: "no-store",
    // The body holds the account's password: never follow a redirect to another host.
    redirect: "error",
    signal: AbortSignal.timeout(20_000),
  });
  if (!response.ok) throw new Error(`Nordic ${operation} answered ${response.status}.`);
  const text = nordicResultText(operation, await response.text());
  if (text === null) throw new Error(`Nordic ${operation} sent no result.`);
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    throw new Error(`Nordic ${operation} sent a result that is not JSON.`);
  }
  const failure = FAILURE.safeParse(json);
  // Names the code only: the message can echo what was sent.
  if (failure.success) throw new Error(`Nordic ${operation} refused the call (code ${failure.data.error.code}).`);
  return json;
}

/** The patients Nordic holds for the clinic's account since a date (matched later by email and date of birth). */
export async function listNordicPatients(since: Date): Promise<NordicPatient[]> {
  const answer = patientsAnswer.parse(await call("GetVMSPatientList", [["FromDate", nordicDate(since)]]));
  return answer.Users.map((user) => ({
    userAccountCode: user.UserAccountCode,
    name: user.PatientName,
    email: user.Email,
    dateOfBirth: user.DOB ? nordicDateToIso(user.DOB) : null,
  }));
}

/** The order numbers of one Nordic patient. */
export async function listNordicOrders(userAccountCode: string): Promise<string[]> {
  const answer = ordersAnswer.parse(await call("GetOrderList", [["UserAccountCode", userAccountCode]]));
  return answer.Orders === "[]" ? [] : answer.Orders;
}

/** Where one order stands with Nordic: payment and shipment. */
export async function getNordicOrderStatus(orderNo: string, userAccountCode: string): Promise<NordicOrderStatus> {
  const answer = orderStatusAnswer.parse(
    await call("GetOrderStatus", [
      ["OrderNo", orderNo],
      ["UserAccountCode", userAccountCode],
    ]),
  );
  return { orderNo: answer.data.OrderNo, payment: answer.data.paymentstatus ?? null, shipment: answer.data.shipmentstatus ?? null };
}
