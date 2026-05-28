import { describe, expect, it } from "vitest";
import { matchMuscleId } from "./muscleMeshMap";

describe("matchMuscleId", () => {
  it("prefers upper rectus patterns before generic rectus abdominis", () => {
    expect(matchMuscleId("Rectus abdominis muscle upper part")).toBe("rectus_abdominis_upper");
    expect(matchMuscleId("Upper rectus abdominis")).toBe("rectus_abdominis_upper");
    expect(matchMuscleId("Rectus abdominis muscle lower part")).toBe("rectus_abdominis_lower");
    expect(matchMuscleId("Rectus abdominis muscle")).toBe("rectus_abdominis_lower");
  });

  it("matches pectoralis clavicular before sternal", () => {
    expect(matchMuscleId("Pectoralis major clavicular part")).toBe("pectoralis_upper");
    expect(matchMuscleId("Pectoralis major sternal part")).toBe("pectoralis_lower");
  });

  it("matches deltoid regions distinctly", () => {
    expect(matchMuscleId("Clavicular part of deltoid")).toBe("anterior_deltoid");
    expect(matchMuscleId("Acromial part of deltoid")).toBe("lateral_deltoid");
    expect(matchMuscleId("Scapular spinal part of deltoid")).toBe("posterior_deltoid");
  });
});
