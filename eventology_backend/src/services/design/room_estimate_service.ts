/**
 * Measurement-first room draft for 2-4 room photos.
 *
 * The user enters length, width and height BEFORE adding photos. Photos are
 * kept as references for the planning session only and never override the
 * entered measurements. Returns a draft the user must confirm or edit before
 * saving a plan.
 */
export interface RoomEstimateInput {
  room?: Record<string, any>;
  photos?: unknown;
  notes?: unknown;
}

function positive(value: unknown): number | null {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? n : null;
}

export function buildRoomDraft(input: RoomEstimateInput) {
  const room = input.room && typeof input.room === "object" ? input.room : {};
  const lengthM = positive(room.lengthM);
  const widthM = positive(room.widthM);
  const openSky = room.openSky === true;
  const ceilingHeightM = positive(room.ceilingHeightM);
  const errors: string[] = [];
  const fieldErrors: Record<string, string> = {};

  if (lengthM === null) fieldErrors.lengthM = "Enter room length in metres (required before photos).";
  else if (lengthM < 3 || lengthM > 500) fieldErrors.lengthM = "Length must be between 3m and 500m.";

  if (widthM === null) fieldErrors.widthM = "Enter room width in metres (required before photos).";
  else if (widthM < 3 || widthM > 500) fieldErrors.widthM = "Width must be between 3m and 500m.";

  if (!openSky) {
    if (ceilingHeightM === null) {
      fieldErrors.ceilingHeightM = "Enter ceiling height in metres, or choose open ground (no roof).";
    } else if (ceilingHeightM > 100) {
      fieldErrors.ceilingHeightM = "Ceiling height must be 100m or less.";
    }
  }

  const photos = Array.isArray(input.photos)
    ? input.photos.map((p) => String(p || "").trim()).filter(Boolean)
    : [];
  if (photos.length < 2 || photos.length > 4) {
    errors.push("Add 2 to 4 photos of your room.");
  }

  for (const msg of Object.values(fieldErrors)) errors.push(msg);

  const shape = room.shape === "l_shape" ? "l_shape" : "rect";
  const notchRaw = room.notch && typeof room.notch === "object" ? room.notch : {};
  const notchWidthM = positive(notchRaw.widthM);
  const notchDepthM = positive(notchRaw.depthM);
  if (shape === "l_shape") {
    if (
      notchWidthM === null ||
      notchDepthM === null ||
      (widthM !== null && notchWidthM >= widthM - 3) ||
      (lengthM !== null && notchDepthM >= lengthM - 3)
    ) {
      errors.push(
        "For an L-shaped room, enter a notch width and depth that keep at least 3m in both directions."
      );
    }
  }

  if (errors.length > 0) {
    return { ok: false as const, errors, fieldErrors };
  }

  const areaM2 =
    shape === "l_shape" && notchWidthM !== null && notchDepthM !== null
      ? Math.round((lengthM! * widthM! - notchWidthM * notchDepthM) * 100) / 100
      : Math.round(lengthM! * widthM! * 100) / 100;

  return {
    ok: true as const,
    draft: {
      status: "draft_requires_confirmation" as const,
      requiresUserConfirmation: true,
      dimensions: {
        lengthM,
        widthM,
        ...(openSky ? { openSky: true } : { ceilingHeightM }),
      },
      shape,
      ...(shape === "l_shape"
        ? { notch: { widthM: notchWidthM, depthM: notchDepthM } }
        : {}),
      areaM2,
      photoCount: photos.length,
      photoRefs: photos.slice(0, 4),
      notes:
        typeof input.notes === "string" && input.notes.trim()
          ? input.notes.trim().slice(0, 1000)
          : "",
      assumptions: [
        "Length, width and height are taken from what the user entered.",
        "Photos are planning references only and are not used to certify dimensions.",
        shape === "l_shape"
          ? "The L-shaped notch is excluded from the usable area."
          : "Room is treated as a rectangle until the user changes the shape.",
      ],
      nextStep:
        "Review and confirm the room dimensions and shape, then generate the 2D layout plan.",
    },
  };
}
