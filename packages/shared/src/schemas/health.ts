import { z } from "zod";

export const healthSampleTypeSchema = z.enum([
  "steps",
  "sleep_hours",
  "hrv",
  "vo2max",
  "body_mass",
  "resting_hr",
  "heart_rate",
  "active_energy",
]);

export const manualHealthSampleSchema = z.object({
  sample_type: healthSampleTypeSchema,
  value: z.number().finite(),
  unit: z.string().optional(),
  recorded_at: z.string().datetime().optional(),
});

const optionalMetric = (schema: z.ZodNumber) =>
  z.preprocess((v) => {
    if (v === undefined || v === null || v === "") return undefined;
    const n = typeof v === "number" ? v : Number(v);
    return Number.isNaN(n) ? undefined : n;
  }, schema.optional());

export const manualHealthTodaySchema = z.object({
  steps: optionalMetric(z.number().int().min(0).max(100_000)),
  sleep_hours: optionalMetric(z.number().min(0).max(24)),
  hrv: optionalMetric(z.number().min(0).max(300)),
  vo2max: optionalMetric(z.number().min(10).max(90)),
  body_mass: optionalMetric(z.number().min(30).max(300)),
  resting_hr: optionalMetric(z.number().int().min(30).max(220)),
  recorded_at: z.string().datetime().optional(),
});

export const manualHealthBatchSchema = z.object({
  samples: z.array(manualHealthSampleSchema).min(1).max(50),
});
