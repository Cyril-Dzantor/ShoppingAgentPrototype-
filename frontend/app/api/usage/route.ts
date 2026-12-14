import { NextResponse } from "next/server";

// Mock usage endpoint — in production this reads from src/rate_limiter.py
export const runtime = "nodejs";

export async function GET() {
  return NextResponse.json({
    chatRequests: { used: 3, limit: 15 },
    liveSearches: { used: 2, limit: 5 },
  });
}
