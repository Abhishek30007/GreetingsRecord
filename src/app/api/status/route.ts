import { NextResponse } from "next/server";
import { getActiveEmailProvider } from "@/services/mailer";

export async function GET() {
  return NextResponse.json({
    geminiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
    geminiModel: process.env.GEMINI_MODEL?.trim() || "gemini-3.5-flash-lite",
    emailProvider: getActiveEmailProvider(),
  });
}
