import "server-only";

import { z } from "zod";

import { createAdminClient } from "@/lib/supabase/admin";
import { pendingAdmin } from "@/lib/supabase/pending";

/**
 * Daily environmental figures for every postcode area with a patient who agreed to them. Only the
 * area (such as SW19) goes to postcodes.io, and only that area's centre to Open-Meteo; nothing about
 * any patient leaves Clinic Hub. Open-Meteo's free service is for non-commercial use, so the clinic
 * uses its paid service (OPEN_METEO_API_KEY) and the feature is off until ENVIRONMENT_DATA_ENABLED is
 * "true".
 */

const TIMEOUT_MS = 10_000;
const MAX_AREAS = 60;

/** On only with the clinic's paid key: the free service is not for commercial use. */
export function isEnvironmentOn(): boolean {
  return process.env.ENVIRONMENT_DATA_ENABLED === "true" && Boolean(process.env.OPEN_METEO_API_KEY);
}

function hosts() {
  const key = process.env.OPEN_METEO_API_KEY;
  return key
    ? { air: "https://customer-air-quality-api.open-meteo.com/v1/air-quality", weather: "https://customer-api.open-meteo.com/v1/forecast", key }
    : { air: "https://air-quality-api.open-meteo.com/v1/air-quality", weather: "https://api.open-meteo.com/v1/forecast", key: null };
}

async function getJson(url: string): Promise<unknown> {
  const response = await fetch(url, { cache: "no-store", redirect: "error", signal: AbortSignal.timeout(TIMEOUT_MS) });
  if (!response.ok) throw new Error(`Environment source refused (${response.status}).`);
  return response.json();
}

const outcodeSchema = z.object({ result: z.object({ latitude: z.number(), longitude: z.number() }) });
const airSchema = z.object({
  hourly: z.object({
    time: z.array(z.string()),
    pm2_5: z.array(z.number().nullable()).optional(),
    pm10: z.array(z.number().nullable()).optional(),
    nitrogen_dioxide: z.array(z.number().nullable()).optional(),
    ozone: z.array(z.number().nullable()).optional(),
    uv_index: z.array(z.number().nullable()).optional(),
    grass_pollen: z.array(z.number().nullable()).optional(),
    birch_pollen: z.array(z.number().nullable()).optional(),
  }),
});
const weatherSchema = z.object({
  daily: z.object({ time: z.array(z.string()), temperature_2m_max: z.array(z.number().nullable()), temperature_2m_min: z.array(z.number().nullable()) }),
});

const round = (n: number) => Math.round(n * 100) / 100;
function byDay(times: string[], values: (number | null)[] | undefined, how: "mean" | "max") {
  const days = new Map<string, number[]>();
  times.forEach((t, i) => {
    const v = values?.[i];
    if (v === null || v === undefined) return;
    const day = t.slice(0, 10);
    days.set(day, [...(days.get(day) ?? []), v]);
  });
  return new Map([...days].map(([day, vs]) => [day, round(how === "max" ? Math.max(...vs) : vs.reduce((a, b) => a + b, 0) / vs.length)]));
}

/** Fetches yesterday and the day before for each area (complete days), and keeps them. Returns how many areas were updated. */
export async function syncEnvironment(budgetMs = 20_000): Promise<number> {
  if (!isEnvironmentOn()) return 0;
  const deadline = Date.now() + budgetMs;
  const admin = pendingAdmin(createAdminClient());
  const { data: outcodes } = await admin.rpc("environment_outcodes", {} as Record<PropertyKey, never>);
  const { data: areas } = await admin.from("environment_areas").select("id, outcode, latitude, longitude");
  const known = new Map((areas ?? []).map((a) => [a.outcode, a]));
  const { air, weather, key } = hosts();
  const today = new Date().toISOString().slice(0, 10);
  let updated = 0;
  for (const { outcode } of (outcodes ?? []).slice(0, MAX_AREAS)) {
    if (Date.now() > deadline) break;
    try {
      let area = known.get(outcode);
      if (!area) {
        const place = outcodeSchema.parse(await getJson(`https://api.postcodes.io/outcodes/${encodeURIComponent(outcode)}`));
        const lat = round(place.result.latitude);
        const lon = round(place.result.longitude);
        const { data: id } = await admin.rpc("save_environment_area", { _outcode: outcode, _latitude: lat, _longitude: lon });
        if (!id) continue;
        area = { id, outcode, latitude: lat, longitude: lon };
      }
      const where = `latitude=${area.latitude}&longitude=${area.longitude}&past_days=2&forecast_days=1&timezone=Europe%2FLondon${key ? `&apikey=${encodeURIComponent(key)}` : ""}`;
      const [airData, weatherData] = await Promise.all([
        getJson(`${air}?${where}&hourly=pm2_5,pm10,nitrogen_dioxide,ozone,uv_index,grass_pollen,birch_pollen`).then((j) => airSchema.parse(j)),
        getJson(`${weather}?${where}&daily=temperature_2m_max,temperature_2m_min`).then((j) => weatherSchema.parse(j)),
      ]);
      const h = airData.hourly;
      const series = {
        pm2_5: byDay(h.time, h.pm2_5, "mean"),
        pm10: byDay(h.time, h.pm10, "mean"),
        no2: byDay(h.time, h.nitrogen_dioxide, "mean"),
        ozone: byDay(h.time, h.ozone, "mean"),
        grass_pollen: byDay(h.time, h.grass_pollen, "mean"),
        birch_pollen: byDay(h.time, h.birch_pollen, "mean"),
        uv_max: byDay(h.time, h.uv_index, "max"),
      };
      for (const [i, day] of weatherData.daily.time.entries()) {
        if (day >= today) continue;
        await admin.rpc("save_environment_reading", {
          _area: area.id,
          _day: day,
          _values: {
            pm2_5: series.pm2_5.get(day) ?? null,
            pm10: series.pm10.get(day) ?? null,
            no2: series.no2.get(day) ?? null,
            ozone: series.ozone.get(day) ?? null,
            grass_pollen: series.grass_pollen.get(day) ?? null,
            birch_pollen: series.birch_pollen.get(day) ?? null,
            uv_max: series.uv_max.get(day) ?? null,
            temp_max: weatherData.daily.temperature_2m_max[i] ?? null,
            temp_min: weatherData.daily.temperature_2m_min[i] ?? null,
          },
        });
      }
      updated += 1;
    } catch {
      console.error("Environmental data for one area could not be fetched.");
    }
  }
  return updated;
}
