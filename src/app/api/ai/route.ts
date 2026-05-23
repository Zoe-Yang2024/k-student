import { NextResponse } from "next/server";
import { generateInsight } from "@/lib/llm";

export async function POST(request: Request) {
  try {
    const { mode, data } = await request.json();

    if (!mode || !["time", "accounting", "checkin"].includes(mode)) {
      return NextResponse.json({ error: "Invalid mode" }, { status: 400 });
    }

    const insight = await generateInsight(mode, data || "");
    return NextResponse.json({ insight });
  } catch {
    return NextResponse.json({ insight: "Keep going!" }, { status: 200 });
  }
}
