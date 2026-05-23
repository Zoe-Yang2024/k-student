import { NextRequest, NextResponse } from "next/server";
import OpenAI from "openai";

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

export async function POST(req: NextRequest) {
  try {
    const { text, source_lang, target_lang } = await req.json();

    if (!text || !source_lang || !target_lang) {
      return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
    }

    const langNames: Record<string, string> = {
      "ko-KR": "Korean",
      "zh-CN": "Chinese",
      "en-US": "English",
      "ja-JP": "Japanese",
    };

    const completion = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [
        {
          role: "system",
          content: `You are a professional translator. Translate the user's text from ${langNames[source_lang] || source_lang} to ${langNames[target_lang] || target_lang}. Only return the translated text, no explanations, no quotes, no markdown.`,
        },
        { role: "user", content: text },
      ],
      temperature: 0.3,
      max_tokens: 1000,
    });

    return NextResponse.json({ translated: completion.choices[0]?.message?.content?.trim() || "" });
  } catch (error) {
    console.error("Translation error:", error);
    return NextResponse.json({ error: "Translation failed" }, { status: 500 });
  }
}