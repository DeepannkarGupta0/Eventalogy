# Physics, Safety, Spatial & Logistics Formula Audit

**Scope:** `eventology_backend/src/services/` (`physics/`, `spatial/`, `logistics/`, `ops/`, and `event_curator_oversight_service.ts`)  
**Mode:** Read-only audit (no source files modified)  
**Test Execution:** `.\node_modules\.bin\jest --runInBand` across 14 relevant test suites

---

## 1. Jest Test Execution Summary

Command executed in `eventology_backend/`:
```powershell
npx jest --runInBand src/tests/physics.test.ts src/tests/physics_bridle_voltage_drop.test.ts src/tests/acoustic_raytracing.test.ts src/tests/wind_load_ballast.test.ts src/tests/life_safety_egress.test.ts src/tests/spatial_egress_engine.test.ts src/tests/spatial_constraint_solver.test.ts src/tests/spatial_3d_elevation.test.ts src/tests/logistics_scheduling.test.ts src/tests/curfew_compression.test.ts src/tests/specialist_engineering_mechanics.test.ts src/tests/specialist_engineering_services.test.ts src/tests/engineering_verification_bridle_voltage_integration.test.ts src/tests/stage_cue_engine.test.ts
```

**Overall Result:** **14 / 14 Test Suites Passed**, **120 / 120 Tests Passed**, **0 Failed**, **0 Skipped** (104.607 s).

| Test Suite | Status |
|:---|:---|
| `src/tests/life_safety_egress.test.ts` | PASS |
| `src/tests/logistics_scheduling.test.ts` | PASS |
| `src/tests/physics.test.ts` | PASS (25/25 verified individually as well) |
| `src/tests/engineering_verification_bridle_voltage_integration.test.ts` | PASS |
| `src/tests/specialist_engineering_services.test.ts` | PASS |
| `src/tests/physics_bridle_voltage_drop.test.ts` | PASS |
| `src/tests/specialist_engineering_mechanics.test.ts` | PASS |
| `src/tests/curfew_compression.test.ts` | PASS |
| `src/tests/spatial_egress_engine.test.ts` | PASS |
| `src/tests/spatial_constraint_solver.test.ts` | PASS |
| `src/tests/spatial_3d_elevation.test.ts` | PASS |
| `src/tests/stage_cue_engine.test.ts` | PASS |
| `src/tests/wind_load_ballast.test.ts` | PASS |
| `src/tests/acoustic_raytracing.test.ts` | PASS |

---

## 2. Formula-by-Formula & Service Audit

### 2.1 Electrical Physics (`src/services/physics/electrical_service.ts` & `types.ts`)
- **Constants & Units:** `STANDARD_GRAVITY_M_S2 = 9.80665` m/s², `SQRT_3 = Math.sqrt(3)`. Strict SI units: V, A, W, kW, VA, kVA, VAR, mm², m, Ω.
- **Single-Phase AC (`calculateSinglePhaseLoad`):**
  - $S = V \cdot I$ (VA), $P = S \cdot \text{PF}$ (W), $Q = \sqrt{\max(0, S^2 - P^2)}$ (VAR), $I = S / V$.
  - **Edge cases:** Rejects `voltageV <= 0`, non-finite numbers, and `powerFactor <= 0 || powerFactor > 1.0` via `assertFinitePositive` and `assertPowerFactorValid`. Allows 0 W/kW/VA/kVA/A.
- **Balanced 3-Phase (`calculateBalancedThreePhaseLoad`):**
  - $V_{LN} = V_{LL} / \sqrt{3}$ or $V_{LL} = V_{LN} \cdot \sqrt{3}$; $I_L = S_{3\phi} / (\sqrt{3} \cdot V_{LL})$; $I_N = 0$.
  - **Edge cases:** Validated against zero/negative voltage, invalid `voltageType`, and invalid PF.
- **Unbalanced 3-Phase (`calculateUnbalancedThreePhaseLoad`):**
  - Requires all 3 phases (`A`, `B`, `C`); never estimates missing phase data.
  - Phasor angles: $\theta_A = 0$, $\theta_B = -2\pi/3$, $\theta_C = +2\pi/3$; lagging shifts $-\arccos(\text{PF})$, leading shifts $+\arccos(\text{PF})$.
  - Neutral current: $|I_N| = \sqrt{(\sum I_{\text{real}})^2 + (\sum I_{\text{imag}})^2}$.
  - NEMA imbalance: $\max_k |I_k - I_{\text{avg}}| / I_{\text{avg}} \times 100\%$.
- **Voltage Drop (`calculateVoltageDrop`):**
  - $R = \rho \cdot L / A$ ($\rho = 0.0175\,\Omega\cdot\text{mm}^2/\text{m}$ for copper, $0.028$ for aluminum).
  - 1-phase: $\Delta V = 2 \cdot I \cdot R \cdot \cos\phi$; 3-phase: $\Delta V = \sqrt{3} \cdot I \cdot R \cdot \cos\phi$.
  - `%ΔV = (ΔV / V_nominal) * 100`; default `maxPermissibleDropPercent = 3.0%`.
  - **Minor finding:** `circuitType` defaults `nominalV = 230` if an unexpected string is passed rather than throwing.
- **Generator Sizing (`calculateGeneratorSizing`):**
  - $\text{reqKVA} = \text{totalKVA} \cdot \text{baseHeadroom} \cdot \text{transientMultiplier}$ (defaults: `1.25 * 1.15 = 1.4375` when inductive/motor loads present).
  - Snaps to standard Indian DG ratings (`15..2000` kVA); fuel estimate: $\text{kVA}_{\text{rec}} \times 0.24 \times 0.75$ L/h.

---

### 2.2 Rigging & Bridle Tension (`src/services/physics/rigging_service.ts`)
- **Static Truss Reactions (`calculateStaticTrussReactions`):**
  - $\sum F_y = 0 \implies R_A + R_B = F_{\text{total}}$; $\sum M_A = 0 \implies R_B = F_{\text{total}}(x_{\text{cg}} - s_A)/(s_B - s_A)$.
  - **Edge cases:** Validates `spanM > 0`, `0 <= posA < posB <= spanM`, point/UDL positions within `[0, spanM]`, and `manufacturerRatedLimits.source` non-empty.
- **Two-Leg Bridle Tension (`calculateBridleTension`):**
  - $\theta_1 = \arctan2(h, d_1)$, $\theta_2 = \arctan2(h, d_2)$, apex angle $\alpha = 180^\circ - (\theta_1 + \theta_2)$.
  - Dynamic load: $F_{\text{dyn}} = F_{\text{static}} \cdot \text{dynamicFactor}$ (default `1.25`).
  - Vertical components: $V_1 = F_{\text{dyn}} \cdot d_2 / L$, $V_2 = F_{\text{dyn}} \cdot d_1 / L$.
  - Leg tensions: $T_1 = V_1 / \sin\theta_1$, $T_2 = V_2 / \sin\theta_2$; horizontal thrust: $H = (F_{\text{dyn}} \cdot d_1 \cdot d_2) / (L \cdot h)$.
  - Safety checks: $\theta_1, \theta_2 \ge 30^\circ$ (warning `< 45°`), $\alpha \le 120^\circ$, optional WLL utilization $\le 1.0$.
  - **Edge cases:** Strictly validates `beamSpanM > 0`, `0 < apexOffsetM < beamSpanM`, `verticalDropM > 0`, positive load.

---

### 2.3 Wind Load & Ballast (`src/services/physics/wind_load_ballast_service.ts`)
- **Formulas (IS 875 Part 3):**
  - $V_z = (V_{\text{km/h}} / 3.6) \cdot \text{gustFactor} \cdot k_1 \cdot k_2 \cdot k_3$ (m/s), where `gustFactor = 1.25`, $k_1 = 1.0$, $k_2 = 1.0$ (`open_ground_flat`) or $0.85$ (`city_surrounded_buildings`), $k_3 = 1.0$.
  - Dynamic wind pressure: $p_z = 0.6 \cdot V_z^2$ (N/m²).
  - Lateral force: $F_{\text{lat}} = p_z \cdot C_f \cdot A_{\text{eff}}$ (N), default $C_f = 1.3$.
  - Overturning moment: $M_{\text{overturn}} = F_{\text{lat}} \cdot (0.55 \cdot H)$ (N·m).
  - Restoring moment: $M_{\text{restoring}} = (W_{\text{struct}} + W_{\text{payload}} + W_{\text{ballast}}) \cdot 9.81 \cdot (\min(w, d) / 2)$ (N·m).
  - Required SF default `1.50`.
- **Findings / Edge-Case Gaps:**
  1. **Missing input validation:** No guards for `forecastWindSpeedKmph < 0`, `totalHeightM <= 0`, `baseWidthM <= 0`, `baseDepthM <= 0`, `effectiveExposedAreaM2 < 0`, or `structureSelfWeightKg < 0`.
  2. **Zero base dimension fallback:** If `baseWidthM === 0` or `baseDepthM === 0`, `pivotArm = 0`, `mRestoring = 0`, `actualSf = 0`, and line 118–120 falls back to `minTotalWeightNeededKg = totalDeadweightKg`, yielding `targetBallastKg = currentBallast` and `ballastDeficit = 0`—masking an impossible zero-base geometry.
  3. **Gravity constant:** Uses `9.81` instead of `STANDARD_GRAVITY_M_S2` (`9.80665` m/s²) used in `types.ts` and `structural_staging_service.ts`.

---

### 2.4 Acoustics & Ray-Tracing (`acoustic_service.ts` & `acoustic_raytracing_service.ts`)
- **`AcousticEngineeringService` (`acoustic_service.ts`):**
  - Speed of sound: `343.2` m/s (20°C).
  - Point source: $\text{SPL}(r) = \text{SPL}(1\text{m}) - 20 \log_{10}(r)$ (dBA).
  - Line array: cylindrical $-10 \log_{10}(r)$ up to transition $r_t = (3 \cdot f \cdot L^2) / c$, then spherical $-20 \log_{10}(r / r_t)$ beyond $r_t$.
  - Delay tower: triggered when front-to-back drop $> 12.0$ dB or `audienceDepthM > 35.0` m; placed at $0.55 \cdot \text{audienceDepthM}$ with Haas delay $(d/c)\cdot 1000 + 15$ ms.
  - CPCB 2000 limits (dBA): Industrial 75/70, Commercial 65/55, Residential 55/45, Silence 50/40 (Day/Night).
  - **Edge cases:** Validates `distanceM > 0`, `referenceSplAt1Meter_dBA > 0`, `fohDistanceM <= audienceDepthM`.
- **`AcousticRaytracingService` (`acoustic_raytracing_service.ts`):**
  - Grid simulation over `[0..roomLengthM] x [0..roomWidthM]` with `gridRes` clamped to `[0.5, 2.0]` m.
  - Incoherent power sum: $\text{SPL}_{\text{total}} = 10 \log_{10}(10^{\text{floor}/10} + \sum 10^{\text{SPL}_i/10})$.
  - Atmospheric absorption: `0.005` dB/m; off-axis penalty up to `18` dB; reverberant bonus $(1 - \alpha) \cdot 2.5 \cdot \min(1, d / (0.4 L))$.
  - **Findings / Edge-Case Gaps:**
    1. **Silent dimension clamping:** `roomLengthM` and `roomWidthM` are clamped with `Math.max(5.0, ...)`—zero or negative dimensions silently become `5.0 m` instead of throwing.
    2. **Angle wrap-around in off-axis check:** Line 156 computes `Math.abs(angleToPointDeg - spk.aimAngleDeg)` without `[-180, 180]` modular wrapping (e.g., `-170°` vs `+170°` yields `340°` off-axis instead of `20°`).
    3. **Unused `ceilingHeightM`:** Accepted in `AcousticSimulationInput` (line 30) but unused in the 3D distance or reverberant calculation.

---

### 2.5 Structural Staging & Exhibition Stalls (`structural_staging_service.ts` & `exhibition_stall_service.ts`)
- **`StructuralStagingService`:**
  - Stage platform: metric `2.0x1.0 m` or imperial `2.44x1.22 m` (8x4 ft) decks; shared leg count `(cols+1)*(rows+1)`; UDL = `totalAppliedPayloadKg / stageAreaM2` (kg/m²); X-bracing if `stageHeightM >= 1.0 m`; guardrails if `stageHeightM >= 0.75 m`.
  - Column sightlines: shadow cone $\theta = 2 \arcsin(r / d)$, trapezoidal area behind pillar, `blockedSeats = ceil(obstructedArea / occupantDensity)`.
  - Truss totem ballast: $M_{\text{overturn}} = F_{\text{lat}} \cdot H + m_{\text{top}} \cdot g \cdot e$; $M_{\text{restoring}} = m_{\text{total}} \cdot g \cdot (w_{\text{base}} / 2)$ with `g = 9.80665` and default `SF = 2.0`.
- **`ExhibitionStallEngineeringService`:**
  - Unbraced height limits: Octanorm 40mm (`2.5 m`), Maxima 80mm (`4.0 m`), Custom Timber (`3.0 m`).
  - Aisle minimums: Main Avenue `3.0 m`, Cross Aisle `2.0 m`.
  - Raised floor ramp: slope $\le 1/12 + 0.005$ (`8.33%` + 0.5% tolerance); cable raceway fill $\le 40\%$ (NFPA 70).
  - **Minor edge case:** If `flooringRampLengthMm === 0` or `trenchWidthMm === 0` / `trenchDepthMm === 0`, division by zero produces `Infinity` / `NaN`.

---

### 2.6 NBC 2016 Life Safety & Spatial Egress (`life_safety_service.ts` & `spatial_egress_engine.ts`)
- **`LifeSafetyPhysicsService` (`life_safety_service.ts`):**
  - Strictly validates `declaredOccupantCount` as a positive integer (`> 0`); rejects `0` or missing guests.
  - NBC 2016 Table 3 occupant load factors: `0.65` m²/person (theatre chairs / standing / fixed), `1.40` m²/person (conference tables), `1.80` m²/person (dining banquet).
  - Assembly door clear width: $\ge 2.0$ m (2,000 mm) per Clause 4.4.2.4.1 & 6.4.2.1; fails closed on sub-2.0 m doors or missing clear widths.
  - NBC 2016 Table 4 capacity factors: `6.5` mm/person (level doors/ramps), `10.0` mm/person (stairways), discretized in `500 mm` units + `250 mm` half-units. Never sums door and stair capacities.
  - Exit remoteness: $D/2$ (unsprinklered) or $D/3$ (verified sprinklered). Travel distance: `30.0 m` (unsprinklered) or `45.0 m` (sprinklered).
  - **Minor note:** Line 716 (`hasStairDischarge = recordedExits.some(d => d.dischargesTo === "enclosed_stairway")`) applies the `10.0` mm/person stair factor to *all* exits if any single exit discharges to a stairway (conservative fail-safe).
- **`SpatialEgressEngine` (`spatial_egress_engine.ts`) & `EventCuratorOversightService` (`event_curator_oversight_service.ts`) — Cross-Service Divergence:**
  1. **Conflicting Occupant Load Factors across 3 services:**
     - `LifeSafetyPhysicsService` (NBC 2016 Table 3): `0.65` / `1.40` / `1.80` m²/person.
     - `SpatialEgressEngine`: `0.6` (concentrated), `1.5` (dining), `0.3` (standing), `2.0` (exhibition), `1.0` (outdoor_lawn).
     - `EventCuratorOversightService`: `1.2` (seated), `0.8` (theater), `0.65` (standing).
  2. **Conflicting Exit Width Capacity in `SpatialEgressEngine`:** Uses `50 persons / 0.50 m unit` (`10.0` mm/person) for level ground exits (line 161) instead of NBC 2016 Table 4's `6.5` mm/person, and triggers 3 exits at `> 500` instead of `> 600`.
  3. **Zero/Missing Edge Cases:**
     - In `SpatialEgressEngine`, `hallLengthM = 0` or `hallWidthM = 0` produces `areaM2 = 0`, `occupantLoad = 0`, `requiredTotalWidthM = 0`, `clearanceTimeSec = 0` (no validation error thrown).
     - In `EventCuratorOversightService`, `guestCount = 0` or missing causes both occupancy density and catering checks to be silently skipped (`if (hallAreaM2 && guestCount > 0)`).

---

### 2.7 Spatial Layout, Constraint Solver & 3D Elevation (`spatial/*.ts`)
- **`SpatialLayoutGenerator` (`spatial_layout_generator.ts`):**
  - Strictly fail-closed on missing, zero, or negative `lengthM`, `widthM`, stage dimensions, or door `clearWidthM`. Flags `> 35%` area discrepancy between `areaM2` and `lengthM * widthM`.
- **`SpatialConstraintSolver` (`spatial_constraint_solver.ts`):**
  - AABB collision detection with `0.005 m` epsilon and `> 0.01 m²` overlap threshold; pillar edge-to-edge clearance (`minPillarClearanceM = 1.0 m`); perimeter setback (`wallSetbackM = 0.8 m`).
  - 3D sightline raycasting (slab test in XY + Z interpolation at `tMid = (tmin + tmax) / 2`).
- **`Spatial3DGenerator` (`spatial_3d_generator.ts`) — Findings:**
  1. **`defaultElevation` ceiling bug (line 181):** Computes `trussTrimHeightM: Math.min(roomDepthM * 0.65, 7.5)` using `roomDepthM` instead of `roomHeightM`, which can place overhead truss *above* the room ceiling in low-ceilinged/deep halls.
  2. **Outdoor / zero ceiling height:** `roomHeightM` is not validated for `<= 0` or outdoor venues; chain hoist lines (line 103) draw from `roomHeightM` down to `trussZ + 0.6`, which inverts if `roomHeightM < trussZ + 0.6`.
- **`AccessibilityService` (`accessibility_service.ts`):**
  - ADA/NBC wheelchair seating schedule (`<=50: 2`, `<=150: 4`, `<=300: 5`, `<=500: 6`, `<=5000: 6 + ceil((g-500)/150)`, `>5000: 36 + ceil((g-5000)/200)`).
  - Ramp 1:12 run (`height * 12`), rest landing every `9.0 m` (`1.5 m x 1.5 m`), clamped `height >= 0.1 m` and `guests >= 1`.

---

### 2.8 CPM Scheduler & Curfew Compression (`logistics/*.ts` & `ops/stage_cue_engine.ts`)
- **`CPMSchedulerService` (`cpm_scheduler_service.ts`):**
  - Validates missing prerequisites (`MissingPrerequisiteError`) and cycles via 3-color DFS (`CyclicDependencyError`).
  - Kahn's topological sort; Forward Pass (`ES = max(pred.EF)`, `EF = ES + duration`); Backward Pass (`LF = min(succ.LS)` or `effectiveDeadline`, `LS = LF - duration`); `TF = LS - ES`, `FF = max(0, min(succ.ES) - EF)`. Critical when `TF <= 0`.
  - **Edge cases:** Handles empty task list safely; clamps negative `durationMinutes` to `0`.
- **`CurfewCompressionEngine` (`curfew_compression_engine.ts`) — Findings:**
  1. **Active cue elapsed time double-counting (lines 94–105):** Adds `elapsedSinceGo` to `currentEffectiveSeconds` and then adds the *full* `cues[currentIdx].durationSeconds` on top, effectively double-counting elapsed time of the active cue unless `elapsedSinceGo` represents pure overrun.
  2. **Midnight wrap-around:** `timeToSeconds` is strictly `[0..86400)`, so post-midnight curfews (e.g., `"01:00:00"`) will compare `3600s < 82800s` and miscompute overrun.
  3. **Single-pass cap without redistribution:** Cues hitting their `maxReductionFraction` (`0.5` intermission, `0.4` strike, `0.15` others) do not redistribute remaining unrecovered seconds to other flexible cues; `pre_show`/`doors_open` have weight `2.5` but are capped at `0.15`.
- **`StageCueEngine` (`ops/stage_cue_engine.ts`):**
  - Drops `isOptional && !isLockedDuration` cues first, then proportionally compresses remaining non-locked cues (max 50% squeeze, floor `30 s`). SMPTE timecode conversion supports 24/25/30 fps (`framesToTimecode` / `timecodeToFrames`).

---

## 3. Top Prioritized Findings

1. **High — Occupant Load & Exit Width Divergence Across 3 Services:** `LifeSafetyPhysicsService` (NBC 2016 Table 3 & 4), `SpatialEgressEngine` (`0.6/1.5/0.3/2.0` m²/person & `50 pax/unit`), and `EventCuratorOversightService` (`1.2/0.8/0.65` m²/person) use inconsistent constants.
2. **High — `WindLoadBallastService` Missing Input Guards & Zero-Base Fallback:** Zero/negative `baseWidthM` or `baseDepthM` sets `pivotArm = 0` and falls back to `ballastDeficit = 0` instead of failing closed.
3. **Medium — `Spatial3DGenerator.defaultElevation` Uses `roomDepthM` for `trussTrimHeightM`:** Can place overhead truss above `roomHeightM`; no outdoor/zero-ceiling guard.
4. **Medium — `CurfewCompressionEngine` Active-Cue Elapsed Time & Midnight Wrap:** Double-counts elapsed time on `currentCueIndex` when `goTimeIso` is set; post-midnight curfews fail `uncompressedSeconds - curfewSeconds`.
5. **Low — `AcousticRaytracingService` Clamps Zero Dimensions & Lacks Angle Wrap:** Clamps `roomLengthM`/`roomWidthM` to `5.0 m` instead of rejecting invalid geometry; off-axis angle lacks `[-180, 180]` wrapping.
6. **Low — `EventCuratorOversightService` & `SpatialEgressEngine` Zero-Guest Handling:** `guestCount = 0` silently skips density/catering checks in `EventCuratorOversightService` and produces a `COMPLIANT` 0-occupant report in `SpatialEgressEngine` (whereas `LifeSafetyPhysicsService` and `SpatialLayoutGenerator` properly fail closed).
