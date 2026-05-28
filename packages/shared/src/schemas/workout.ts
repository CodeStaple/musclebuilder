import { z } from "zod";

export const setLogSchema = z.object({
  exercise_id: z.string(),
  set_index: z.number().int().min(0),
  reps: z.number().int().min(1),
  weight_kg: z.number().min(0),
  rpe: z.number().min(1).max(10).optional(),
  rir: z.number().int().min(0).max(10).optional(),
});

export type SetLogInput = z.infer<typeof setLogSchema>;
