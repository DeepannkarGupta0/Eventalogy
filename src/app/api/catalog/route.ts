import { NextRequest, NextResponse } from "next/server";

const API_BASE =
  process.env.NEXT_PUBLIC_API_URL || "https://eventology-backend-kffn.onrender.com";

export async function GET(req: NextRequest) {
  const params = new URLSearchParams();
  for (const key of ["tab", "page", "limit", "q"]) {
    const val = req.nextUrl.searchParams.get(key);
    if (val) params.set(key, val);
  }
  if (!params.has("tab")) params.set("tab", "all");
  if (!params.has("limit")) params.set("limit", "6");

  try {
    const upstream = await fetch(`${API_BASE}/api/public/catalog?${params.toString()}`, {
      next: { revalidate: 60 },
    });
    const data = await upstream.json().catch(() => null);
    if (!upstream.ok || !data) {
      return NextResponse.json(
        { success: false, error: "Catalog upstream unavailable" },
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
