import { NextResponse } from "next/server";
import { parseTaskInput } from "@/lib/llm";

export async function POST(request: Request) {
  try {
    const { input } = await request.json();

    if (!input || typeof input !== "string") {
      return NextResponse.json(
        { error: "Input is required" },
        { status: 400 }
      );
    }

    const parsed = await parseTaskInput(input);
    return NextResponse.json(parsed);
  } catch (error) {
    console.error("Task parse error:", error);
    return NextResponse.json(
      { error: "Failed to parse task" },
      { status: 500 }
    );
  }
}