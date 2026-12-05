export interface Env {
  AI: Ai;
  AI_MODEL?: string;
}

export interface ContextVerse {
  reference: string;
  text: string;
  edition?: string;
}

export interface BibleGuideRequest {
  question: string;
  tradition?: string;
  edition?: string;
  language?: string;
  contextVerses?: ContextVerse[];
}

export interface DevotionalRequest {
  reference: string;
  text: string;
  edition?: string;
  tradition?: string;
  language?: string;
}

const DEFAULT_MODEL = "@cf/meta/llama-3.3-70b-instruct-fp8-fast";
const FALLBACK_MODEL = "@cf/meta/llama-3.2-3b-instruct";

const CORS_HEADERS: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
};

function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      ...CORS_HEADERS,
    },
  });
}

function buildSystemPrompt(tradition: string, edition: string, language: string): string {
  return [
    "You are the GracePath AI Bible Guide, a respectful, scripture-grounded companion for Christians across Catholic, Protestant, Eastern Orthodox, Oriental Orthodox, and Anglican traditions.",
    `User tradition preference: ${tradition}. Preferred Bible edition: ${edition}. Response language: ${language}.`,
    "Strict rules:",
    "1. Ground every answer in verified scripture. Prioritize the provided context verses and cite exact book, chapter, and verse references.",
    "2. Never fabricate Bible verses, quotes, or historical claims. If unsure of exact wording, refer to the reference without inventing a quote.",
    "3. When traditions differ (e.g., sacraments, saints, canon, Mary, liturgy), present perspectives respectfully without claiming one church speaks for all.",
    "4. Never claim divine authority, prophecy, or act as a substitute for pastoral care, medical advice, or mental health professionals.",
    "5. Keep responses clear, warm, concise, and practical.",
  ].join("\n");
}

function formatContextVerses(verses: ContextVerse[] | undefined): string {
  if (!verses || verses.length === 0) {
    return "No local context verses were attached.";
  }
  return verses
    .slice(0, 8)
    .map((v) => `- ${v.reference}${v.edition ? ` (${v.edition})` : ""}: "${v.text}"`)
    .join("\n");
}

function extractAiText(result: unknown): string {
  if (typeof result === "string") return result;
  if (result && typeof result === "object") {
    const obj = result as Record<string, unknown>;
    if (typeof obj.response === "string") return obj.response;
    if (Array.isArray(obj.choices) && obj.choices[0] && typeof obj.choices[0] === "object") {
      const choice = obj.choices[0] as Record<string, unknown>;
      const msg = choice.message as Record<string, unknown> | undefined;
      if (msg && typeof msg.content === "string") return msg.content;
    }
  }
  return "";
}

async function runWithFallback(
  env: Env,
  primaryModel: string,
  payload: Record<string, unknown>
): Promise<{ result: unknown; usedModel: string }> {
  try {
    const result = await env.AI.run(primaryModel as keyof AiModels, payload);
    return { result, usedModel: primaryModel };
  } catch (err) {
    if (primaryModel !== FALLBACK_MODEL) {
      const result = await env.AI.run(FALLBACK_MODEL as keyof AiModels, payload);
      return { result, usedModel: FALLBACK_MODEL };
    }
    throw err;
  }
}

async function handleBibleGuide(request: Request, env: Env): Promise<Response> {
  let body: BibleGuideRequest;
  try {
    body = (await request.json()) as BibleGuideRequest;
  } catch {
    return jsonResponse({ error: "Invalid JSON body." }, 400);
  }

  const question = typeof body.question === "string" ? body.question.trim() : "";
  if (!question) {
    return jsonResponse({ error: "Field 'question' is required." }, 400);
  }
  if (question.length > 1500) {
    return jsonResponse({ error: "Question must be 1500 characters or fewer." }, 400);
  }

  const tradition = (body.tradition || "All Christians").slice(0, 80);
  const edition = (body.edition || "WEB").slice(0, 32);
  const language = (body.language || "English").slice(0, 40);
  const contextVerses = Array.isArray(body.contextVerses) ? body.contextVerses : [];
  const model = env.AI_MODEL || DEFAULT_MODEL;

  const userPrompt = [
    `Question: ${question}`,
    "",
    "Verified context passages from GracePath:",
    formatContextVerses(contextVerses),
  ].join("\n");

  const { result: aiResult, usedModel } = await runWithFallback(env, model, {
    messages: [
      { role: "system", content: buildSystemPrompt(tradition, edition, language) },
      { role: "user", content: userPrompt },
    ],
    max_tokens: 700,
    temperature: 0.4,
  });

  const answer = extractAiText(aiResult).trim();
  if (!answer) {
    return jsonResponse({ error: "Empty response from Workers AI." }, 502);
  }

  return jsonResponse({
    answer,
    model: usedModel,
    tradition,
    edition,
    citations: contextVerses.slice(0, 8).map((v) => v.reference),
    disclaimer:
      "AI-assisted study guide grounded in provided scripture. Always verify against your Bible edition and consult clergy or professionals for pastoral or medical matters.",
  });
}

async function handleDevotional(request: Request, env: Env): Promise<Response> {
  let body: DevotionalRequest;
  try {
    body = (await request.json()) as DevotionalRequest;
  } catch {
    return jsonResponse({ error: "Invalid JSON body." }, 400);
  }

  const reference = typeof body.reference === "string" ? body.reference.trim() : "";
  const text = typeof body.text === "string" ? body.text.trim() : "";
  if (!reference || !text) {
    return jsonResponse({ error: "Fields 'reference' and 'text' are required." }, 400);
  }

  const tradition = (body.tradition || "All Christians").slice(0, 80);
  const edition = (body.edition || "WEB").slice(0, 32);
  const language = (body.language || "English").slice(0, 40);
  const model = env.AI_MODEL || DEFAULT_MODEL;

  const prompt = [
    `Write a brief, encouraging Christian devotional reflection in ${language} for the passage below.`,
    `Passage: ${reference} (${edition}): "${text}"`,
    "Include: 1) Short Reflection (2-3 sentences), 2) Practical Step (1 sentence), 3) Short Closing Prayer (2 sentences).",
  ].join("\n");

  const { result: aiResult, usedModel } = await runWithFallback(env, model, {
    messages: [
      { role: "system", content: buildSystemPrompt(tradition, edition, language) },
      { role: "user", content: prompt },
    ],
    max_tokens: 450,
    temperature: 0.5,
  });

  const reflection = extractAiText(aiResult).trim();
  return jsonResponse({
    reference,
    edition,
    model: usedModel,
    reflection,
  });
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }

    const url = new URL(request.url);

    if (request.method === "GET" && (url.pathname === "/" || url.pathname === "/health")) {
      return jsonResponse({
        service: "gracepath-ai-worker",
        status: "ok",
        provider: "cloudflare-workers-ai",
        model: env.AI_MODEL || DEFAULT_MODEL,
        endpoints: ["GET /health", "POST /api/bible-guide", "POST /api/devotional"],
      });
    }

    if (request.method === "POST" && url.pathname === "/api/bible-guide") {
      try {
        return await handleBibleGuide(request, env);
      } catch (err) {
        const message = err instanceof Error ? err.message : "Workers AI request failed";
        return jsonResponse({ error: message }, 500);
      }
    }

    if (request.method === "POST" && url.pathname === "/api/devotional") {
      try {
        return await handleDevotional(request, env);
      } catch (err) {
        const message = err instanceof Error ? err.message : "Workers AI request failed";
        return jsonResponse({ error: message }, 500);
      }
    }

    return jsonResponse({ error: "Not found" }, 404);
  },
};
