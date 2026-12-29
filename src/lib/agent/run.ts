import "server-only";
import { GoogleGenAI, type Content, type Part } from "@google/genai";
import type { Ctx, PublicReservation } from "../reservations";
import { RESTAURANT } from "../restaurant";
import { systemPrompt } from "./prompt";
import { runTool, toolDeclarations } from "./tools";

export interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}

export interface AgentReply {
  reply: string;
  toolsUsed: string[];
  reservation?: PublicReservation;
  handoff?: boolean;
  latencyMs: number;
  model: string;
}

const MAX_TOOL_ROUNDS = 6;
const MAX_HISTORY = 20;

let client: GoogleGenAI | null = null;
const gemini = () => (client ??= new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY }));

export const aiConfigured = () => Boolean(process.env.GEMINI_API_KEY);

export async function runAgent(history: ChatMessage[], ctx: Ctx): Promise<AgentReply> {
  const started = Date.now();
  const model = process.env.GEMINI_MODEL ?? "gemini-flash-latest";

  if (!aiConfigured()) {
    return {
      reply: `The AI host isn't switched on yet (GEMINI_API_KEY is missing). You can still book on the Reserve page or call us at ${RESTAURANT.phone}.`,
      toolsUsed: [],
      latencyMs: 0,
      model: "none",
    };
  }

  const contents: Content[] = history.slice(-MAX_HISTORY).map((m) => ({
    role: m.role === "assistant" ? "model" : "user",
    parts: [{ text: m.content }],
  }));

  const toolsUsed: string[] = [];
  let reservation: PublicReservation | undefined;
  let handoff = false;

  for (let round = 0; round < MAX_TOOL_ROUNDS; round++) {
    const response = await gemini().models.generateContent({
      model,
      contents,
      config: {
        systemInstruction: systemPrompt(),
        tools: [{ functionDeclarations: toolDeclarations }],
        temperature: 0.3,
      },
    });

    const calls = response.functionCalls ?? [];
    if (calls.length === 0) {
      const text = response.text?.trim();
      return {
        reply: text || `Sorry, I didn't catch that. Could you say it another way? You can also call us at ${RESTAURANT.phone}.`,
        toolsUsed,
        reservation,
        handoff,
        latencyMs: Date.now() - started,
        model,
      };
    }

    // Keep the model's turn exactly as returned (it may carry thought signatures).
    const modelParts: Part[] = response.candidates?.[0]?.content?.parts ?? calls.map((c) => ({ functionCall: c }));
    contents.push({ role: "model", parts: modelParts });

    const responses: Part[] = [];
    for (const call of calls) {
      const name = call.name ?? "unknown";
      toolsUsed.push(name);
      let outcome;
      try {
        outcome = await runTool(name, call.args, ctx);
      } catch (err) {
        console.error(`tool ${name} failed`, err);
        outcome = { result: { ok: false, error: "That system is unavailable right now. Apologize and offer the phone number." } };
      }
      if (outcome.reservation) reservation = outcome.reservation;
      if (outcome.handoff) handoff = true;
      responses.push({ functionResponse: { id: call.id, name, response: outcome.result } });
    }
    contents.push({ role: "user", parts: responses });
  }

  return {
    reply: `I'm having trouble finishing that. Please call us at ${RESTAURANT.phone} and the team will help right away.`,
    toolsUsed,
    reservation,
    handoff,
    latencyMs: Date.now() - started,
    model,
  };
}
