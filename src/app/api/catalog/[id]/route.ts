import { NextRequest, NextResponse } from "next/server";

const API_BASE =
  process.env.NEXT_PUBLIC_API_URL || "https://eventology-backend-kffn.onrender.com";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  try {
    const upstream = await fetch(`${API_BASE}/api/public/catalog/${encodeURIComponent(id)}`, {
      next: { revalidate: 60 },
    });
    const data = await upstream.json().catch(() => null);
    if (!upstream.ok || !data) {
      return NextResponse.json(
        { success: false, error: "Catalog item unavailable" },
        { status: upstream.status || 502 }
      );
    }
    return NextResponse.json(data, { status: 200 });
  } catch {
    return NextResponse.json(
      { success: false, error: "Could not reach catalog API" },
      { status: 502 }
    );
  }
}
