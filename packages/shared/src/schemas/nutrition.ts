import { z } from "zod";

export const logFoodSchema = z.object({
  food_id: z.string().optional(),
  name: z.string().optional(),
  grams: z.number().min(1).max(2000),
  meal_slot: z.string().optional(),
});

export const hydrationSchema = z.object({
  ml: z.number().min(50).max(2000),
});

export const applyTemplateSchema = z.object({
  template_id: z.string().min(1),
  week_start: z.string().optional(),
  overwrite: z.boolean().optional(),
});

export const equipmentPresetSchema = z.object({
  preset_id: z.string().min(1),
});
