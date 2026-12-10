import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { generateGreetingRequestSchema } from "@/lib/schemas";
import {
  GeminiConfigError,
  generateGreetingWithGemini,
} from "@/services/gemini";

export async function POST(request: Request) {
  let parsedInput;
  try {
    const body: unknown = await request.json();
    parsedInput = generateGreetingRequestSchema.parse(body);
  } catch (error) {
    if (error instanceof ZodError) {
      return NextResponse.json(
        { error: error.issues[0]?.message || "Invalid request payload." },
        { status: 400 }
      );
    }
    return NextResponse.json(
      { error: "Invalid JSON request body." },
      { status: 400 }
    );
  }

  try {
    const card = await generateGreetingWithGemini(parsedInput);
    return NextResponse.json({ card });
  } catch (error) {
    if (error instanceof GeminiConfigError) {
      return NextResponse.json(
        { error: error.message, code: "GEMINI_NOT_CONFIGURED" },
        { status: 503 }
      );
    }

    const message =
      error instanceof Error ? error.message : "Failed to generate greeting.";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
