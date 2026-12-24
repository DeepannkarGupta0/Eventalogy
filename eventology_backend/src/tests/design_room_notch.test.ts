import { validateDesignPlan } from "../services/design/design_planner";

function lShapePlan(objects: any[]) {
  return {
    eventType: "wedding",
    layoutMode: "banquet",
    guestCount: 20,
    room: {
      lengthM: 12,
      widthM: 10,
      ceilingHeightM: 3.5,
      openSky: false,
      areaM2: 108,
      source: "client_supplied",
      shape: "l_shape",
      notch: { widthM: 4, depthM: 3 },
    },
    objects,
    exits: [],
    aisles: [],
  } as any;
}

describe("L-shaped room validation", () => {
  it("flags an object placed inside the north-east notch cut-out", () => {
    const result = validateDesignPlan(
      lShapePlan([
        {
          id: "obj-1",
          type: "decor",
          label: "Arch",
          layer: "decor",
          shape: "rect",
          x: 8.4,
          y: 1.4,
          width: 1.6,
          depth: 1.4,
          source: "user",
        },
      ])
    );
    expect(result.issues.some((i) => i.code === "OBJECT_IN_NOTCH")).toBe(true);
    expect(result.passed).toBe(false);
  });

  it("allows an object in the usable main rectangle of an L-shaped room", () => {
    const result = validateDesignPlan(
      lShapePlan([
        {
          id: "obj-2",
          type: "decor",
          label: "Table",
          layer: "decor",
          shape: "rect",
          x: 3,
          y: 6,
          width: 2,
          depth: 2,
          source: "user",
        },
      ])
    );
    expect(result.issues.some((i) => i.code === "OBJECT_IN_NOTCH")).toBe(false);
  });
});
