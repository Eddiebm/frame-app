import { OpenAI } from "openai";

import { FRAME_SYSTEM_PROMPT } from "@/lib/prompt";
import type { ChatMessage } from "@/lib/types";

const client = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

const MAX_MESSAGES = 40;
const MAX_CONTENT_LEN = 12000;

function isChatMessage(value: unknown): value is ChatMessage {
  if (typeof value !== "object" || value === null) return false;
  const o = value as Record<string, unknown>;
  return (
    (o.role === "user" || o.role === "assistant") &&
    typeof o.content === "string"
  );
}

export async function POST(req: Request) {
  if (!process.env.OPENAI_API_KEY) {
    return Response.json(
      { error: "Server is not configured with OPENAI_API_KEY." },
      { status: 500 },
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const raw = (body as { messages?: unknown }).messages;
  if (!Array.isArray(raw)) {
    return Response.json({ error: "messages array is required." }, { status: 400 });
  }

  const messages: ChatMessage[] = [];
  for (const item of raw) {
    if (!isChatMessage(item)) {
      return Response.json({ error: "Invalid message shape." }, { status: 400 });
    }
    if (item.content.length > MAX_CONTENT_LEN) {
      return Response.json({ error: "Message too long." }, { status: 400 });
    }
    messages.push(item);
  }

  if (messages.length === 0 || messages.length > MAX_MESSAGES) {
    return Response.json({ error: "Invalid message count." }, { status: 400 });
  }

  const last = messages[messages.length - 1];
  if (last.role !== "user" || !last.content.trim()) {
    return Response.json(
      { error: "Last message must be a non-empty user message." },
      { status: 400 },
    );
  }

  try {
    const response = await client.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [
        { role: "system", content: FRAME_SYSTEM_PROMPT },
        ...messages.map((m) => ({
          role: m.role as "user" | "assistant",
          content: m.content,
        })),
      ],
    });

    const output = response.choices[0]?.message?.content ?? "";
    return Response.json({ output });
  } catch (e) {
    const message = e instanceof Error ? e.message : "Request failed.";
    return Response.json({ error: message }, { status: 502 });
  }
}
