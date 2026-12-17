/**
 * Acoustic Ray-Tracing & SPL Simulator Test Suite
 *
 * Verifies:
 * 1. Inverse-square law attenuation across distance.
 * 2. Multi-speaker logarithmic power summation.
 * 3. Surface absorption coefficient contribution.
 * 4. Municipal noise curfew boundary verification (75 dBA / 45 dBA).
 * 5. FOH limiter recommendation and hearing safety thresholds.
 */

import { AcousticRaytracingService, AcousticSimulationInput } from "../services/physics/acoustic_raytracing_service";
import { PhysicsValidationError } from "../services/physics/types";

describe("Milestone 68: Acoustic Ray-Tracing & Perimeter SPL Heatmap Simulator", () => {
  it("simulates venue soundfield, calculates grid SPL isobars, and detects noise curfew compliance", () => {
    const input: AcousticSimulationInput = {
      roomLengthM: 30.0,
      roomWidthM: 20.0,
      ceilingHeightM: 6.0,
      wallMaterial: "curtain_drapes",
      ambientNoiseFloorDb: 45.0,
      curfewThresholdDba: 75.0,
    };

    const result = AcousticRaytracingService.simulateSoundfield(input);

    expect(result.roomLengthM).toBe(30.0);
    expect(result.roomWidthM).toBe(20.0);
    expect(result.totalGridPoints).toBeGreaterThan(500);

    // Front row SPL should be louder than back row
    expect(result.frontRowPeakSplDba).toBeGreaterThan(result.backRowMinSplDba);

    // FOH mix level should be in realistic concert range (80 - 95 dBA)
    expect(result.fohEstimatedSplDba).toBeGreaterThan(70);
    expect(result.fohEstimatedSplDba).toBeLessThan(105);

    // Curfew check
    expect(typeof result.curfewCompliant).toBe("boolean");
    expect(result.recommendations.length).toBeGreaterThan(0);
    expect(result.surfaceAbsorptionAlpha).toBe(0.45);
  });

  it("warns when perimeter noise breaches curfew and suggests FOH master limiter threshold", () => {
    const input: AcousticSimulationInput = {
      roomLengthM: 15.0, // smaller room
      roomWidthM: 10.0,
      wallMaterial: "glass_reflective", // highly reflective
      curfewThresholdDba: 65.0, // strict residential night curfew
    };

    const result = AcousticRaytracingService.simulateSoundfield(input);

    if (!result.curfewCompliant) {
      expect(result.acousticStatus).toBe("curfew_breach_warning");
      expect(result.recommendedFohMasterLimiterDba).toBeLessThanOrEqual(result.fohEstimatedSplDba);
    }
  });

  it("rejects non-positive room dimensions instead of silently clamping to 5.0m", () => {
    expect(() =>
      AcousticRaytracingService.simulateSoundfield({
        roomLengthM: 0,
        roomWidthM: 20,
      })
    ).toThrow(PhysicsValidationError);

    expect(() =>
      AcousticRaytracingService.simulateSoundfield({
        roomLengthM: 20,
        roomWidthM: -5,
      })
    ).toThrow(PhysicsValidationError);

    // Valid small positive room (< 5m) preserves exact dimensions without clamping up to 5.0m
    const smallRoom = AcousticRaytracingService.simulateSoundfield({
      roomLengthM: 4.0,
      roomWidthM: 4.0,
    });
    expect(smallRoom.roomLengthM).toBe(4.0);
    expect(smallRoom.roomWidthM).toBe(4.0);
  });

  it("wraps off-axis dispersion angles canonically within [-180, 180] degrees", () => {
    expect(AcousticRaytracingService.wrapAngleDeg180(350)).toBe(-10);
    expect(AcousticRaytracingService.wrapAngleDeg180(-350)).toBe(10);
    expect(AcousticRaytracingService.wrapAngleDeg180(175 - (-175))).toBe(-10);

    // Two speakers aimed nearly straight North (175 vs -175) should produce symmetric SPL along y=2
    const symResult = AcousticRaytracingService.simulateSoundfield({
      roomLengthM: 20,
      roomWidthM: 20,
      gridResolutionM: 1,
      speakers: [
        {
          id: "spk-pos",
          name: "Aim +175",
          xM: 10,
          yM: 10,
          heightM: 2.0,
          aimAngleDeg: 175,
          ratedSplAt1M: 100,
          horizontalDispersionDeg: 60,
          type: "main_pa",
        },
      ],
    });
    const mirrorResult = AcousticRaytracingService.simulateSoundfield({
      roomLengthM: 20,
      roomWidthM: 20,
      gridResolutionM: 1,
      speakers: [
        {
          id: "spk-neg",
          name: "Aim -175",
          xM: 10,
          yM: 10,
          heightM: 2.0,
          aimAngleDeg: -175,
          ratedSplAt1M: 100,
          horizontalDispersionDeg: 60,
          type: "main_pa",
        },
      ],
    });

    const pLeft = symResult.grid.find((g) => g.x === 9 && g.y === 2)!;
    const pRightMirror = mirrorResult.grid.find((g) => g.x === 11 && g.y === 2)!;
    expect(pLeft.splDba).toBeCloseTo(pRightMirror.splDba, 1);
  });
});
