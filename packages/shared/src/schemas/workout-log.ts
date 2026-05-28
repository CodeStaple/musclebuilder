import { z } from "zod";

export const logSetSchema = z.object({
  exercise_id: z.string().min(1),
  set_index: z.number().int().min(0),
  reps: z.number().int().min(1).max(50),
  weight_kg: z.number().min(0).max(500),
  rpe: z.number().min(1).max(10).optional(),
});
