import { describe, it, expect } from "vitest";
import {
  heatToColor,
  MUSCLE_GROUPS,
  MUSCLE_3D_LAYOUT,
  getMuscleWorldPosition,
} from "@/features/avatar/model/muscles";

describe("heatToColor", () => {
  it("returns rgb string for zero heat", () => {
    expect(heatToColor(0)).toMatch(/^rgb\(/);
  });
  it("returns different colors for different heat levels", () => {
    expect(heatToColor(0.2)).not.toBe(heatToColor(0.9));
  });
});

describe("MUSCLE_3D_LAYOUT", () => {
  it("defines layout for every muscle group", () => {
    for (const id of MUSCLE_GROUPS) {
      expect(MUSCLE_3D_LAYOUT[id]).toBeDefined();
      expect(MUSCLE_3D_LAYOUT[id].label.length).toBeGreaterThan(0);
      expect(MUSCLE_3D_LAYOUT[id].position).toHaveLength(3);
      expect(MUSCLE_3D_LAYOUT[id].size).toHaveLength(3);
    }
  });

  it("returns mirrored world positions for bilateral muscles", () => {
    const left = getMuscleWorldPosition("biceps_brachii", "L");
    const right = getMuscleWorldPosition("biceps_brachii", "R");
    expect(left[0]).toBeGreaterThan(0);
    expect(right[0]).toBeLessThan(0);
    expect(left[0]).toBe(-right[0]);
  });
});
