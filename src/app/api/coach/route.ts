import { NextResponse } from "next/server";
import { generateCoachMessage } from "@/lib/llm";

export async function POST(request: Request) {
  try {
    const { context } = await request.json();

    if (!context || typeof context !== "string") {
      return NextResponse.json(
        { error: "Context is required" },
        { status: 400 }
      );
    }

    const message = await generateCoachMessage(context);
    return NextResponse.json({ message });
  } catch (error) {
    console.error("Coach API error:", error);
    return NextResponse.json(
      { message: "Keep going! You're doing great." },
      { status: 200 }
    );
  }
}