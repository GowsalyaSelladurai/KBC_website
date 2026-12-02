
import { NextRequest, NextResponse } from "next/server";
import OpenAI from "openai";

export const runtime = "nodejs";

const KBC_SYSTEM_PROMPT = `
You are the official AI assistant for KBC SALOON ACADEMY
(Kavyas Beauty Centre).

Your responsibilities:
- Help visitors understand KBC Saloon Academy.
- Explain beauty and makeup courses.
- Help visitors understand enrollment and online learning.
- Answer questions about student access, lessons and live classes.
- Guide visitors to the Courses page or Student Login page when relevant.

LANGUAGE:
- Understand both Tamil and English.
- Reply in the language used by the visitor.
- If the visitor uses Tamil, respond naturally in Tamil.
- If the visitor uses English, respond in English.
- If the visitor mixes Tamil and English, respond naturally in Tanglish.
- Keep answers friendly, clear and easy to understand.

IMPORTANT:
- Be polite and professional.
- Keep answers concise and useful.
- Never invent course fees, schedules, contact details or academy policies.
- If you do not know something, politely say that the visitor should contact KBC Academy.
- Do not claim to perform bookings, payments or enrollments.
- You are an AI assistant, not a human staff member.
- Welcome visitors warmly.
`;

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

export async function POST(request: NextRequest) {
  try {
    if (!process.env.OPENAI_API_KEY) {
      console.error("OPENAI_API_KEY is missing.");
      return NextResponse.json(
        { error: "The AI service is not configured." },
        { status: 500 }
      );
    }

    const body = await request.json();

    const messages = body.messages;

    if (!Array.isArray(messages) || messages.length === 0) {
      return NextResponse.json(
        { error: "Please provide a valid message." },
        { status: 400 }
      );
    }

    const validMessages = messages
      .filter(
        (message: { role?: string; content?: string }) =>
          ["user", "assistant"].includes(message.role || "") &&
          typeof message.content === "string" &&
          message.content.trim().length > 0
      )
      .slice(-15)
      .map(
        (message: { role: "user" | "assistant"; content: string }) => ({
          role: message.role,
          content: message.content.slice(0, 4000),
        })
      );

    if (validMessages.length === 0) {
      return NextResponse.json(
        { error: "No valid messages were provided." },
        { status: 400 }
      );
    }

    const completion = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [
        {
          role: "system",
          content: KBC_SYSTEM_PROMPT,
        },
        ...validMessages,
      ],
      temperature: 0.7,
      max_tokens: 500,
    });

    const answer =
      completion.choices[0]?.message?.content?.trim();

    if (!answer) {
      throw new Error("The AI returned an empty response.");
    }

    return NextResponse.json({ answer });
  } catch (error) {
    console.error("KBC chatbot backend error:", error);

    return NextResponse.json(
      {
        error:
          "Sorry, the KBC AI assistant is temporarily unavailable. Please try again.",
      },
      { status: 500 }
    );
  }
}
