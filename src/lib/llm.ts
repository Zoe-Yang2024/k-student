import OpenAI from "openai";

let _openai: OpenAI | null = null;

function getOpenAI() {
  if (!_openai) {
    _openai = new OpenAI({
      apiKey: process.env.OPENAI_API_KEY || "",
    });
  }
  return _openai;
}

interface ParsedTask {
  title: string;
  description: string;
  category: "study" | "work" | "life" | "rest";
  priority: "urgentImportant" | "notUrgentImportant" | "urgentNotImportant" | "notUrgentNotImportant";
  deadline: string | null;
  estimatedMinutes: number | null;
  tags: string[];
}

export async function parseTaskInput(input: string): Promise<ParsedTask> {
  const openai = getOpenAI();
  const response = await openai.chat.completions.create({
    model: "gpt-4o-mini",
    messages: [
      {
        role: "system",
        content: `You are a task parser for a Korean international student's time management app.
Parse the user's natural language input into structured task data.
Categories: study (学业), work (打工), life (生活), rest (休息)
Priorities: urgentImportant (紧急重要), notUrgentImportant (不紧急重要), urgentNotImportant (紧急不重要), notUrgentNotImportant (不紧急不重要)
CRITICAL: Extract deadline as ISO 8601 string if mentioned (e.g. "next Friday" → calculate the actual date).
Estimate duration in minutes if mentioned. Return null for missing fields.
Return ONLY valid JSON, no markdown, no extra text.`,
      },
      {
        role: "user",
        content: input,
      },
    ],
    response_format: { type: "json_object" },
    temperature: 0.3,
    max_tokens: 500,
  });

  const result = JSON.parse(
    response.choices[0].message.content || "{}"
  ) as ParsedTask;

  return result;
}

export async function generateCoachMessage(
  context: string
): Promise<string> {
  const openai = getOpenAI();
  const response = await openai.chat.completions.create({
    model: "gpt-4o-mini",
    messages: [
      {
        role: "system",
        content:
          "You are a friendly AI coach for a Korean international student. Give brief, encouraging daily advice in the user's language. Keep it under 80 characters. Focus on study-life balance and time management.",
      },
      {
        role: "user",
        content: context,
      },
    ],
    temperature: 0.7,
    max_tokens: 150,
  });

  return response.choices[0].message.content || "Have a productive day!";
}

export async function generateInsight(
  mode: "time" | "accounting" | "checkin",
  context: string
): Promise<string> {
  const prompts = {
    time: "You are a productivity coach for a Korean international student. Analyze the time tracking data and give ONE actionable tip (under 100 chars) to improve time allocation. Be specific.",
    accounting: "You are a financial advisor for a Korean international student. Analyze the spending data and give ONE actionable saving tip (under 100 chars). Be specific to the student's situation.",
    checkin: "You are a habit coach for a Korean international student. Based on the habit data, give ONE motivational message or tip (under 100 chars) to maintain consistency.",
  };

  const openai = getOpenAI();
  try {
    const response = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [
        { role: "system", content: prompts[mode] },
        { role: "user", content: context },
      ],
      temperature: 0.7,
      max_tokens: 150,
    });
    return response.choices[0].message.content || "Keep up the good work!";
  } catch {
    const fallbacks = {
      time: "试试用番茄工作法，25分钟专注+5分钟休息，效率翻倍！",
      accounting: "记录每一笔支出，月底回顾时你会发现省钱空间。",
      checkin: "连续 21 天就能养成习惯，你已经走在路上了！",
    };
    return fallbacks[mode];
  }
}
