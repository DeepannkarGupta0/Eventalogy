/**
 * Deterministic stage plot, show-flow, safety screening and plan critique.
 * All outputs derive from the saved design geometry; no LLM calls or invented facts.
 */

import { DesignPlan, DesignObject } from "./design_types";

export interface StageZone {
  id: string;
  label: string;
  role: string;
  x: number;
  y: number;
  width: number;
  depth: number;
}

export interface StagePlot {
  stagePresent: boolean;
  stageBounds?: { x: number; y: number; width: number; depth: number; heightM: number };
  zones: StageZone[];
  positions: Array<{ label: string; role: string; x: number; y: number }>;
  loadInPath: Array<{ x: number; y: number }>;
  cues: Array<{ zoneId: string; label: string; linkedObjectId?: string }>;
  notes: string[];
}

export interface RunOfShowSegment {
  id: string;
  label: string;
  startMin: number;
  endMin: number;
  durationMin: number;
  zone: string;
  cue: string;
  owner: string;
  linkedObjectIds: string[];
}

export interface RunOfShow {
  anchor: string;
  segments: RunOfShowSegment[];
  totalDurationMin: number;
  notes: string[];
}

export interface SafetyFinding {
  code: string;
  severity: "error" | "warning" | "info";
  message: string;
}

export interface PlanSafetyScreening {
  status: "preliminary_pass" | "requires_review";
  findings: SafetyFinding[];
  exitCount: number;
  estimatedMaxTravelDistanceM: number | null;
  notes: string[];
}

export interface PlanCritique {
  score: number;
  grade: "A" | "B" | "C" | "D";
  strengths: string[];
  improvements: string[];
  checks: Array<{ label: string; passed: boolean; detail: string }>;
}

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

export function buildStagePlot(plan: DesignPlan): StagePlot {
  const stage = plan.objects.find((o) => o.type === "stage");
  const exits = plan.exits;
  const foh = plan.objects.find((o) => o.type === "foh_desk");
  if (!stage) {
    return {
      stagePresent: false,
      zones: [],
      positions: [],
      loadInPath: [],
      cues: [],
      notes: [
        "No stage is present in this plan. Enable 'Include stage' when generating if a stage is required.",
      ],
    };
  }
  const sx = stage.x - stage.width / 2;
  const sy = stage.y - stage.depth / 2;
  const sw = stage.width;
  const sd = stage.depth;
  const band = sd / 3;
  const zones: StageZone[] = [
    { id: "stage-up", label: "Upstage", role: "backdrop / set / band riser", x: round1(sx), y: round1(sy), width: round1(sw), depth: round1(band) },
    { id: "stage-centre", label: "Centre stage", role: "presenter / ceremony focus", x: round1(sx), y: round1(sy + band), width: round1(sw), depth: round1(band) },
    { id: "stage-down", label: "Downstage", role: "speeches / performance front", x: round1(sx), y: round1(sy + band * 2), width: round1(sw), depth: round1(band) },
  ];
  if (sw >= 8) {
    const wingW = Math.min(2.2, sw * 0.2);
    zones.push(
      { id: "stage-left", label: "Stage left wing", role: "entrances / quick change", x: round1(sx), y: round1(sy + band), width: round1(wingW), depth: round1(band) },
      { id: "stage-right", label: "Stage right wing", role: "AV / musician entry", x: round1(sx + sw - wingW), y: round1(sy + band), width: round1(wingW), depth: round1(band) }
    );
  }
  const positions: StagePlot["positions"] = [
    { label: "Presenter / host mark", role: "presenter", x: round1(stage.x), y: round1(sy + band * 2 + band / 2) },
    { label: "Upstage centre", role: "backdrop / focal point", x: round1(stage.x), y: round1(sy + band / 2) },
  ];
  if (foh) {
    positions.push({
      label: "FOH control",
      role: "audio / lighting operator",
      x: round1(foh.x),
      y: round1(foh.y),
    });
  }
  // Load-in path from the southern-most exit to the stage-left downstage edge.
  const southExit =
    exits.find((e) => e.wall === "south") ??
    exits.find((e) => e.wall === "east" || e.wall === "west") ??
    exits[0];
  const loadInPath: Array<{ x: number; y: number }> = [];
  if (southExit) {
    const startX =
      southExit.wall === "north" || southExit.wall === "south"
        ? southExit.positionM
        : southExit.wall === "west"
          ? 0
          : plan.room.widthM;
    const startY =
      southExit.wall === "south"
        ? plan.room.lengthM
        : southExit.wall === "north"
          ? 0
          : southExit.positionM;
    const stageEdgeX = Math.max(0.6, sx + 0.8);
    const stageEdgeY = sy + sd;
    loadInPath.push(
      { x: round1(startX), y: round1(startY) },
      { x: round1(startX), y: round1(stageEdgeY + 1.2) },
      { x: round1(stageEdgeX), y: round1(stageEdgeY + 1.2) },
      { x: round1(stageEdgeX), y: round1(stageEdgeY) }
    );
  }
  const cues = [
    { zoneId: "stage-down", label: "Doors / guest arrival and walk-in", linkedObjectId: "foh-desk" },
    { zoneId: "stage-centre", label: "Opening welcome / host entrance", linkedObjectId: "stage" },
    { zoneId: "stage-up", label: "Feature moment / backdrop change", linkedObjectId: "stage" },
    { zoneId: "stage-down", label: "Closing thanks and guest exit", linkedObjectId: "stage" },
  ];
  const notes = [
    "Stage plot is a preliminary planning diagram. Verify sightlines, rigging, power, load-in clearances and accessibility on site.",
    "Stage left/right are named from the audience-facing convention used by the production team; confirm with your crew.",
  ];
  if (foh) {
    notes.push(`FOH desk is at ${round1(foh.x)}m, ${round1(foh.y)}m from the room origin.`);
  }
  return {
    stagePresent: true,
    stageBounds: { x: round1(sx), y: round1(sy), width: round1(sw), depth: round1(sd), heightM: stage.heightM ?? 0.6 },
    zones,
    positions,
    loadInPath,
    cues,
    notes,
  };
}

export function buildRunOfShow(plan: DesignPlan, stagePlot?: StagePlot): RunOfShow {
  const plot = stagePlot ?? buildStagePlot(plan);
  const guests = Math.max(1, plan.guestCount);
  const eventType = plan.eventType;
  const stagePresent = plot.stagePresent;
  const segments: RunOfShowSegment[] = [];
  const linkedStage = stagePresent ? ["stage"] : [];
  const linkedFoh = plan.objects.some((o) => o.type === "foh_desk") ? ["foh-desk"] : [];
  const add = (
    id: string,
    label: string,
    startMin: number,
    duration: number,
    zone: string,
    cue: string,
    owner: string,
    linked: string[] = []
  ) => {
    segments.push({
      id,
      label,
      startMin,
      endMin: startMin + duration,
      durationMin: duration,
      zone,
      cue,
      owner,
      linkedObjectIds: linked,
    });
  };

  // Negative times are before guest doors open (minute 0).
  const loadInMin = 90 + Math.min(60, Math.ceil(guests / 50) * 10);
  add("load-in", "Load-in and staging", -loadInMin, loadInMin, stagePresent ? "Stage / load-in path" : "Floor", "Load-in complete; safety check", "Production manager", linkedStage);
  add("av-check", "AV / lighting setup and soundcheck", -30, 30, stagePresent ? "FOH / stage" : "FOH", "Audio and lighting cue test", "Technical lead", [...linkedStage, ...linkedFoh]);
  add("briefing", "Crew briefing and doors prep", -15, 15, "FOH / entrance", "Doors ready", "Event manager", linkedFoh);
  add("doors", "Doors open / guest arrival", 0, 30 + Math.min(30, Math.ceil(guests / 50) * 5), "Entrance / floor", "Welcome music; guest flow active", "Front of house", linkedFoh);

  if (eventType === "wedding") {
    add("ceremony", "Wedding ceremony / welcome", 45, 30, stagePresent ? "Downstage / centre stage" : "Floor", "Processional and ceremony", "Host / celebrant", linkedStage);
    add("photos", "Photos and guest movement", 75, 20, "Floor", "Photo call", "Event manager");
    add("dinner", "Dinner service", 95, 60, "Seating / catering", "Service begins", "Catering lead");
    add("speeches", "Speeches and toasts", 155, 25, stagePresent ? "Downstage" : "Floor", "Microphone open for speeches", "Host / FOH", [...linkedStage, ...linkedFoh]);
    add("cake", "Cake cutting / dessert", 180, 15, "Centre stage / floor", "Cake cue", "Host");
    add("dance", "Music and open dance", 195, 60, "Floor / FOH", "Dance floor open", "DJ / band", linkedFoh);
    add("close", "Closing and guest exit", 255, 15, "Entrance", "Last song / exit announcement", "Event manager");
    add("load-out", "Load-out and venue handover", 270, 60, "Load-in path / stage", "Load-out complete; venue check", "Production manager", linkedStage);
  } else if (eventType === "corporate_conference") {
    add("welcome", "Registration and opening welcome", 30, 20, stagePresent ? "Downstage / centre" : "Floor", "Welcome slide / host mic", "Conference host", [...linkedStage, ...linkedFoh]);
    add("keynote", "Keynote session", 50, 30, stagePresent ? "Centre stage" : "Floor", "Keynote cue", "AV lead", [...linkedStage, ...linkedFoh]);
    add("session", "Session block", 80, 60, stagePresent ? "Centre stage" : "Floor", "Speaker change", "AV lead", linkedStage);
    add("break", "Networking / refreshment break", 140, 20, "Floor / catering", "Break music", "Event manager", linkedFoh);
    add("panel", "Panel discussion", 160, 45, stagePresent ? "Downstage / centre" : "Floor", "Panel mics live", "AV lead", [...linkedStage, ...linkedFoh]);
    add("closing", "Closing remarks", 205, 15, stagePresent ? "Downstage" : "Floor", "Closing cue", "Conference host", [...linkedStage, ...linkedFoh]);
    add("exit", "Guest exit", 220, 15, "Entrance", "Exit announcement", "Front of house");
    add("load-out", "Load-out", 235, 45, "Load-in path / stage", "Load-out complete", "Production manager", linkedStage);
  } else {
    add("welcome", "Welcome and mingling", 30, 20, "Entrance / floor", "Background music", "Host / FOH", linkedFoh);
    add("food", "Food and refreshments", 50, 45, "Catering / floor", "Service starts", "Catering lead");
    add("program", "Games / program moment", 95, 20, stagePresent ? "Downstage" : "Floor", "Host program cue", "Host / AV", [...linkedStage, ...linkedFoh]);
    add("cake", "Cake and birthday moment", 115, 10, "Centre stage / floor", "Cake cue", "Host");
    add("music", "Open music / dance", 125, 75, "Floor / FOH", "Dance set starts", "DJ / FOH", linkedFoh);
    add("close", "Closing and guest exit", 200, 15, "Entrance", "Last song / exit announcement", "Event manager");
    add("load-out", "Load-out", 215, 30, "Stage / load-in path", "Load-out complete", "Production manager", linkedStage);
  }

  const first = segments[0];
  const last = segments[segments.length - 1];
  return {
    anchor: "Minute 0 = guest doors open; negative minutes are setup before doors.",
    segments,
    totalDurationMin: last.endMin - first.startMin,
    notes: [
      `Timings are preliminary planning estimates for ${guests} guests (${plan.eventTypeLabel}). Adjust to your programme and venue curfew.`,
      "All cue changes must be walked through with the crew during soundcheck.",
    ],
  };
}

function exitPoint(plan: DesignPlan, ex: DesignPlan["exits"][number]): { x: number; y: number } {
  if (ex.wall === "north" || ex.wall === "south") {
    return { x: ex.positionM, y: ex.wall === "north" ? 0 : plan.room.lengthM };
  }
  return { x: ex.wall === "west" ? 0 : plan.room.widthM, y: ex.positionM };
}

export function buildSafetyScreening(plan: DesignPlan): PlanSafetyScreening {
  const findings: SafetyFinding[] = [];
  for (const issue of plan.validation.issues) {
    findings.push({
      code: issue.code,
      severity: issue.severity === "error" ? "error" : "warning",
      message: issue.message,
    });
  }
  const exitCount = plan.exits.length;
  let maxTravel: number | null = null;
  if (exitCount > 0) {
    const corners = [
      { x: 0, y: 0 },
      { x: plan.room.widthM, y: 0 },
      { x: plan.room.widthM, y: plan.room.lengthM },
      { x: 0, y: plan.room.lengthM },
      { x: plan.room.widthM / 2, y: plan.room.lengthM / 2 },
    ];
    const exits = plan.exits.map((e) => exitPoint(plan, e));
    let worst = 0;
    for (const p of corners) {
      let nearest = Infinity;
      for (const e of exits) {
        nearest = Math.min(nearest, Math.hypot(p.x - e.x, p.y - e.y));
      }
      worst = Math.max(worst, nearest);
    }
    maxTravel = round1(worst);
    if (worst > 30) {
      findings.push({
        code: "TRAVEL_DISTANCE_WARNING",
        severity: "warning",
        message: `Estimated farthest-corner travel distance to the nearest recorded exit is about ${maxTravel}m. Verify against local fire norms and add exits if required.`,
      });
    }
  }
  if (plan.room.openSky) {
    findings.push({
      code: "OPEN_GROUND_WEATHER",
      severity: "warning",
      message:
        "Open ground / open-sky venue: ground support, anchoring, wind loading, power weather protection and emergency weather plan must be verified.",
    });
  }
  if (plan.exits.some((e) => e.source === "assumed")) {
    findings.push({
      code: "ASSUMED_EXITS",
      severity: "warning",
      message: "One or more exit positions/widths are assumed. Confirm real doors and clear widths on site.",
    });
  }
  if (plan.objects.some((o) => o.type === "stage")) {
    findings.push({
      code: "STAGE_RIGGING_REVIEW",
      severity: "info",
      message: "Any rigging, flown equipment or raised stage must be checked by a competent structural/rigging professional.",
    });
  }
  const hasError = findings.some((f) => f.severity === "error");
  return {
    status: hasError ? "requires_review" : "preliminary_pass",
    findings,
    exitCount,
    estimatedMaxTravelDistanceM: maxTravel,
    notes: [
      "This is a preliminary geometry screening, not a fire-safety certificate or structural approval.",
      "Verify occupancy load, egress widths, travel distances, accessibility and local fire norms on site with qualified professionals.",
    ],
  };
}

export function buildPlanCritique(
  plan: DesignPlan,
  safety?: PlanSafetyScreening,
  stagePlot?: StagePlot,
  runOfShow?: RunOfShow
): PlanCritique {
  const screen = safety ?? buildSafetyScreening(plan);
  const plot = stagePlot ?? buildStagePlot(plan);
  const ros = runOfShow ?? buildRunOfShow(plan, plot);
  const errors = plan.validation.errorCount;
  const unpriced = plan.bom.filter((b) => b.unitPricePaise === null).length;
  const capacityOk = plan.seatedCapacity >= plan.guestCount;
  let score = 100;
  score -= Math.min(48, errors * 12);
  score -= Math.min(15, unpriced * 5);
  if (!capacityOk) score -= 8;
  if (plan.assumptions.length > 4) score -= Math.min(6, (plan.assumptions.length - 4) * 2);
  if (screen.findings.some((f) => f.code === "TRAVEL_DISTANCE_WARNING")) score -= 4;
  if (plan.room.openSky) score -= 2;
  if (plan.bom.length === 0) score -= 6;
  score = Math.max(0, Math.min(100, Math.round(score)));

  const strengths: string[] = [];
  const improvements: string[] = [];
  if (capacityOk) strengths.push(`Placed capacity (${plan.seatedCapacity}) meets the requested ${plan.guestCount} guests.`);
  if (errors === 0) strengths.push("No geometry conflicts detected by deterministic checks.");
  if (unpriced === 0 && plan.bom.length > 0) strengths.push("All BOM lines are linked to catalog prices.");
  if (plan.exits.length >= 2) strengths.push(`${plan.exits.length} exits recorded with clearance zones.`);
  if (ros.segments.length >= 5) strengths.push("Run-of-Show flow is generated and linked to layout zones.");

  if (!capacityOk) improvements.push("Resolve capacity shortfall: enlarge the room, reduce guest count or change layout mode.");
  if (errors > 0) {
    const first = plan.validation.issues.find((i) => i.severity === "error");
    if (first) improvements.push(`Fix geometry issue: ${first.message}`);
  }
  if (unpriced > 0) improvements.push(`Add verified prices for ${unpriced} unpriced BOM line(s) in Admin → Equipment & Kits.`);
  if (plan.exits.some((e) => e.source === "assumed")) improvements.push("Confirm real venue exit positions and widths.");
  if (!plot.stagePresent) improvements.push("Add a stage if the programme needs a focal stage/presenter area.");
  if (plan.assumptions.length > 3) improvements.push("Replace key assumptions with verified venue/equipment data.");

  const grade: PlanCritique["grade"] = score >= 85 ? "A" : score >= 70 ? "B" : score >= 55 ? "C" : "D";
  return {
    score,
    grade,
    strengths,
    improvements,
    checks: [
      { label: "Geometry checks", passed: errors === 0, detail: errors === 0 ? "No conflicts" : `${errors} error(s)` },
      { label: "Capacity vs guests", passed: capacityOk, detail: `${plan.seatedCapacity} / ${plan.guestCount}` },
      { label: "BOM provenance", passed: unpriced === 0, detail: unpriced === 0 ? "All priced" : `${unpriced} unpriced line(s)` },
      { label: "Exit count", passed: screen.exitCount >= 2 || plan.guestCount <= 50, detail: `${screen.exitCount} exit(s)` },
      { label: "Stage plot", passed: plot.stagePresent, detail: plot.stagePresent ? `${plot.zones.length} zone(s)` : "No stage" },
      { label: "Run-of-Show", passed: ros.segments.length > 0, detail: `${ros.segments.length} segment(s)` },
      { label: "Safety screening", passed: screen.status === "preliminary_pass", detail: screen.status === "preliminary_pass" ? "No errors (preliminary)" : "Errors to review" },
    ],
  };
}

export function getPlanDetails(plan: DesignPlan): {
  stagePlot: StagePlot;
  runOfShow: RunOfShow;
  safety: PlanSafetyScreening;
  critique: PlanCritique;
} {
  const stagePlot = buildStagePlot(plan);
  const runOfShow = buildRunOfShow(plan, stagePlot);
  const safety = buildSafetyScreening(plan);
  const critique = buildPlanCritique(plan, safety, stagePlot, runOfShow);
  return { stagePlot, runOfShow, safety, critique };
}

/** Collision-aware revalidation used by stage plot overlays if needed in future editors. */
export function findObjectById(plan: DesignPlan, id: string): DesignObject | undefined {
  return plan.objects.find((o) => o.id === id);
}
