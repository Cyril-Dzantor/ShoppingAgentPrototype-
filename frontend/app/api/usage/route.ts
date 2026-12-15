import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";

const BACKEND_URL = process.env.BACKEND_URL || "http://127.0.0.1:8000";

export async function GET(req: NextRequest) {
  const headers: Record<string, string> = {};

  const forwardedFor = req.headers.get("x-forwarded-for");
  if (forwardedFor) headers["x-forwarded-for"] = forwardedFor;

  const userId = req.headers.get("x-user-id");
  if (userId) headers["x-user-id"] = userId;

  try {
    const upstream = await fetch(`${BACKEND_URL}/api/usage`, {
      method: "GET",
      headers,
      cache: "no-store",
    });

    const data = await upstream.json().catch(() => ({
      chatRequests: { used: 0, limit: 10 },
      liveSearches: { used: 0, limit: 5 },
    }));

    return NextResponse.json(data, { status: upstream.status });
  } catch {
    return NextResponse.json(
      {
        chatRequests: { used: 0, limit: 10 },
        liveSearches: { used: 0, limit: 5 },
      },
      { status: 200 },
    );
  }
}