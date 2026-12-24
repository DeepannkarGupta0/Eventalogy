import { buildRoomDraft } from "../services/design/room_estimate_service";

describe("Room estimate draft (measurement-first photos)", () => {
  const photos = ["https://example.com/room-1.jpg", "https://example.com/room-2.jpg"];

  it("requires length, width and height before accepting photos", () => {
    const result = buildRoomDraft({ room: {}, photos });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.fieldErrors.lengthM).toBeDefined();
      expect(result.fieldErrors.widthM).toBeDefined();
      expect(result.fieldErrors.ceilingHeightM).toBeDefined();
    }
  });

  it("requires 2 to 4 photos", () => {
    const room = { lengthM: 12, widthM: 10, ceilingHeightM: 3.5 };
    const none = buildRoomDraft({ room, photos: [] });
    expect(none.ok).toBe(false);
    const one = buildRoomDraft({ room, photos: [photos[0]] });
    expect(one.ok).toBe(false);
    const five = buildRoomDraft({
      room,
      photos: [...photos, "a", "b", "c"],
    });
    expect(five.ok).toBe(false);
    const ok = buildRoomDraft({ room, photos });
    expect(ok.ok).toBe(true);
  });

  it("returns a confirmable rectangle draft with entered dimensions", () => {
    const result = buildRoomDraft({
      room: { lengthM: 12, widthM: 10, ceilingHeightM: 3.5 },
      photos,
      notes: "Has a pillar near the entrance",
    });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.draft.status).toBe("draft_requires_confirmation");
      expect(result.draft.requiresUserConfirmation).toBe(true);
      expect(result.draft.areaM2).toBe(120);
      expect(result.draft.photoCount).toBe(2);
      expect(result.draft.dimensions.lengthM).toBe(12);
      expect(result.draft.shape).toBe("rect");
    }
  });

  it("supports an L-shaped room and subtracts the notch from area", () => {
    const result = buildRoomDraft({
      room: {
        lengthM: 12,
        widthM: 10,
        ceilingHeightM: 3.5,
        shape: "l_shape",
        notch: { widthM: 4, depthM: 3 },
      },
      photos,
    });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.draft.shape).toBe("l_shape");
      expect(result.draft.notch).toEqual({ widthM: 4, depthM: 3 });
      expect(result.draft.areaM2).toBe(108);
    }
  });

  it("rejects an invalid notch that leaves too little room", () => {
    const result = buildRoomDraft({
      room: {
        lengthM: 12,
        widthM: 10,
        ceilingHeightM: 3.5,
        shape: "l_shape",
        notch: { widthM: 8, depthM: 3 },
      },
      photos,
    });
    expect(result.ok).toBe(false);
  });
});
