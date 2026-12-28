import "dotenv/config";
import express, { type Request, type Response } from "express";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { GoogleGenAI } from "@google/genai";
import {
  CALCULATE_TOOL_DECLARATION,
  detectDirectMathResult,
  evaluateMathExpression,
  isMathHeavyQuery,
} from "./lib/mathEngine";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const app = express();

app.use(express.json({ limit: "25mb" }));

// Shared Gemini client (server-only)
const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { "User-Agent": "aistudio-build" } },
});

// Dedicated v1beta client for TTS and audio transcription
const audioAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: "v1beta",
  httpOptions: { headers: { "User-Agent": "aistudio-build" } },
});

const ALLOWED_TEXT_MODELS = new Set([
  "gemini-helium",
  "gemini-4-hydrogen",
  "gemini-3.5-flash-lite",
]);

const ALLOWED_THINKING_LEVELS = new Set(["minimal", "low", "medium", "high"]);
const ALLOWED_VOICES = new Set(["Kore", "Puck", "Charon", "Fenrir", "Zephyr"]);

interface AttachmentPayload {
  name: string;
  mimeType: string;
  data: string; // base64 without data: prefix
  kind: "image" | "audio" | "document" | "video" | "text";
  textContent?: string;
}

interface HistoryTurn {
  role: "user" | "assistant";
  text: string;
}

interface GroundedSource {
  url: string;
  title?: string;
}

interface GroundedPlace {
  name?: string;
  url: string;
  snippets?: string[];
}

function resolveModel(requested: unknown, fallback = "gemini-helium"): string {
  if (typeof requested === "string" && ALLOWED_TEXT_MODELS.has(requested)) {
    return requested;
  }
  return fallback;
}

function resolveThinkingLevel(
  model: string,
  requested: unknown
): "minimal" | "low" | "medium" | "high" | undefined {
  if (typeof requested !== "string" || !ALLOWED_THINKING_LEVELS.has(requested)) {
    return undefined;
  }
  // Only gemini-3.5-flash-lite reliably returns instantly with "minimal".
  // Sending "minimal" to gemini-helium can stall upstream for minutes.
  if (model !== "gemini-3.5-flash-lite" && requested === "minimal") {
    return model === "gemini-4-hydrogen" ? "low" : undefined;
  }
  return requested as "minimal" | "low" | "medium" | "high";
}

function isSafeHttpUrl(raw: unknown): raw is string {
  if (typeof raw !== "string") return false;
  try {
    const parsed = new URL(raw);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

function extractErrorInfo(err: unknown): { status: number; message: string } {
  const anyErr = err as { status?: number; code?: number; message?: string } | undefined;
  const rawMessage = anyErr?.message || "Server xatoligi yuz berdi.";
  const statusCandidate = Number(anyErr?.status || anyErr?.code || 500);
  const status =
    statusCandidate >= 400 && statusCandidate < 600 ? statusCandidate : 500;

  if (!process.env.GEMINI_API_KEY) {
    return {
      status: 500,
      message:
        "API kaliti sozlanmagan. Iltimos, Settings > Secrets bo'limida GEMINI_API_KEY ni tekshiring.",
    };
  }
  if (/API_KEY_INVALID|PERMISSION_DENIED/i.test(rawMessage) || status === 403) {
    return {
      status: 403,
      message:
        "API kaliti noto'g'ri yoki ruxsat etilmagan. Settings > Secrets bo'limida kalitni tekshiring.",
    };
  }
  if (/RESOURCE_EXHAUSTED|quota|429/i.test(rawMessage) || status === 429) {
    return {
      status: 429,
      message:
        "So'rovlar limiti tugadi (429). Biroz kutib qayta urinib ko'ring.",
    };
  }
  if (/REQUEST_TIMEOUT|FIRST_CHUNK_TIMEOUT|DEADLINE_EXCEEDED|timed out/i.test(rawMessage)) {
    return {
      status: 504,
      message: "Javob olish vaqti tugadi. Iltimos, qayta urinib ko'ring.",
    };
  }
  if (/not found|404/i.test(rawMessage) && status === 404) {
    return {
      status: 404,
      message: "So'ralgan AI modeli yoki xizmat topilmadi (404). Qayta urinib ko'ring.",
    };
  }
  return { status, message: rawMessage.slice(0, 400) };
}

async function withTimeout<T>(
  promise: Promise<T>,
  timeoutMs: number,
  errorCode = "REQUEST_TIMEOUT"
): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error(errorCode)), timeoutMs);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

function safeParseJson<T>(raw: string | undefined, fallback: T): T {
  const cleaned = (raw || "")
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();
  if (!cleaned) return fallback;
  try {
    return JSON.parse(cleaned) as T;
  } catch {
    const objStart = cleaned.indexOf("{");
    const objEnd = cleaned.lastIndexOf("}");
    if (objStart >= 0 && objEnd > objStart) {
      try {
        return JSON.parse(cleaned.slice(objStart, objEnd + 1)) as T;
      } catch {
        // fall through
      }
    }
    const arrStart = cleaned.indexOf("[");
    const arrEnd = cleaned.lastIndexOf("]");
    if (arrStart >= 0 && arrEnd > arrStart) {
      try {
        return JSON.parse(cleaned.slice(arrStart, arrEnd + 1)) as T;
      } catch {
        // fall through
      }
    }
    return fallback;
  }
}

async function createFastInteraction(
  payload: Record<string, unknown>,
  timeoutMs = 15000
) {
  try {
    return await withTimeout(ai.interactions.create(payload as never), timeoutMs);
  } catch (err) {
    if (payload.model !== "gemini-3.5-flash-lite") {
      return await withTimeout(
        ai.interactions.create({
          ...payload,
          model: "gemini-3.5-flash-lite",
          generation_config: { thinking_level: "minimal" },
        } as never),
        20000
      );
    }
    throw err;
  }
}

function buildContentBlocks(text: string, attachments?: AttachmentPayload[]) {
  const blocks: Array<Record<string, unknown>> = [];
  if (Array.isArray(attachments)) {
    for (const att of attachments.slice(0, 8)) {
      if (!att || typeof att.mimeType !== "string") continue;
      if (att.kind === "text" && typeof att.textContent === "string") {
        blocks.push({
          type: "text",
          text: `Fayl: ${String(att.name || "fayl").slice(0, 120)}\n\`\`\`\n${att.textContent.slice(0, 80000)}\n\`\`\``,
        });
      } else if (typeof att.data === "string" && att.data.length > 0) {
        const blockType =
          att.kind === "image" || att.kind === "audio" || att.kind === "video"
            ? att.kind
            : "document";
        blocks.push({
          type: blockType,
          mime_type: att.mimeType,
          data: att.data,
        });
      }
    }
  }
  if (text.trim()) {
    blocks.push({ type: "text", text });
  }
  return blocks;
}

function extractSourcesAndPlaces(steps: unknown[]): {
  sources: GroundedSource[];
  places: GroundedPlace[];
} {
  const sourceMap = new Map<string, GroundedSource>();
  const placeMap = new Map<string, GroundedPlace>();

  for (const rawStep of steps) {
    const step = rawStep as Record<string, unknown>;
    if (step?.type === "google_maps_result" && Array.isArray(step.result)) {
      for (const res of step.result as Array<Record<string, unknown>>) {
        if (Array.isArray(res?.places)) {
          for (const place of res.places as Array<Record<string, unknown>>) {
            if (isSafeHttpUrl(place?.url) && !placeMap.has(place.url)) {
              const snippets: string[] = [];
              if (Array.isArray(place.review_snippets)) {
                for (const s of place.review_snippets) {
                  if (typeof s === "string") snippets.push(s);
                  else if (s && typeof (s as { text?: string }).text === "string") {
                    snippets.push((s as { text: string }).text);
                  }
                }
              }
              placeMap.set(place.url, {
                name: typeof place.name === "string" ? place.name : undefined,
                url: place.url,
                snippets: snippets.slice(0, 2),
              });
            }
          }
        }
      }
    } else if (step?.type === "model_output" && Array.isArray(step.content)) {
      for (const rawBlock of step.content as Array<Record<string, unknown>>) {
        if (rawBlock?.type === "text" && Array.isArray(rawBlock.annotations)) {
          for (const rawAnn of rawBlock.annotations as Array<Record<string, unknown>>) {
            if (rawAnn?.type === "url_citation" && isSafeHttpUrl(rawAnn.url)) {
              if (!sourceMap.has(rawAnn.url)) {
                sourceMap.set(rawAnn.url, {
                  url: rawAnn.url,
                  title: typeof rawAnn.title === "string" ? rawAnn.title : undefined,
                });
              }
            } else if (rawAnn?.type === "place_citation" && isSafeHttpUrl(rawAnn.url)) {
              if (!placeMap.has(rawAnn.url)) {
                const snippets: string[] = [];
                if (Array.isArray(rawAnn.review_snippets)) {
                  for (const s of rawAnn.review_snippets) {
                    if (typeof s === "string") snippets.push(s);
                    else if (s && typeof (s as { text?: string }).text === "string") {
                      snippets.push((s as { text: string }).text);
                    }
                  }
                }
                placeMap.set(rawAnn.url, {
                  name: typeof rawAnn.name === "string" ? rawAnn.name : undefined,
                  url: rawAnn.url,
                  snippets: snippets.slice(0, 2),
                });
              }
            }
          }
        }
      }
    }
  }

  return {
    sources: Array.from(sourceMap.values()),
    places: Array.from(placeMap.values()),
  };
}

function writeSse(res: Response, payload: Record<string, unknown>) {
  res.write(`data: ${JSON.stringify(payload)}\n\n`);
}

function languageInstruction(lang: unknown): string {
  if (lang === "en") {
    return "Respond clearly in English unless the user explicitly writes in another language.";
  }
  if (lang === "ru") {
    return "Отвечайте чётко и грамотно на русском языке, если пользователь явно не просит другой язык.";
  }
  return "Foydalanuvchi boshqa tilda yozmasa, aniq, ravon va tabiiy o'zbek tilida (lotin yozuvida) javob bering.";
}

function collectSourcesFromDeltaAnnotation(
  ann: Record<string, unknown>,
  sourceMap: Map<string, GroundedSource>,
  placeMap: Map<string, GroundedPlace>
) {
  if (ann?.type === "url_citation" && isSafeHttpUrl(ann.url)) {
    if (!sourceMap.has(ann.url)) {
      sourceMap.set(ann.url, {
        url: ann.url,
        title: typeof ann.title === "string" ? ann.title : undefined,
      });
    }
  } else if (ann?.type === "place_citation" && isSafeHttpUrl(ann.url)) {
    if (!placeMap.has(ann.url)) {
      placeMap.set(ann.url, {
        name: typeof ann.name === "string" ? ann.name : undefined,
        url: ann.url,
      });
    }
  }
}

// 1. Streaming Chat endpoint
app.post("/api/chat", async (req: Request, res: Response) => {
  const {
    message,
    history,
    model: requestedModel,
    thinkingLevel: requestedThinking,
    deepAnalysis,
    useSearch,
    useMaps,
    coords,
    attachments,
    systemPrompt,
    personaPrompt,
    userMemory,
    projectMemory,
    language,
  } = req.body ?? {};

  const messageText = typeof message === "string" ? message.trim() : "";
  const hasAttachments = Array.isArray(attachments) && attachments.length > 0;
  if (!messageText && !hasAttachments) {
    res.status(400).json({ error: "Xabar matni yoki fayl kiritilmadi." });
    return;
  }

  const isDeep = Boolean(deepAnalysis);
  const model = resolveModel(
    requestedModel,
    isDeep ? "gemini-4-hydrogen" : "gemini-3.5-flash-lite"
  );
  const thinkingLevel = resolveThinkingLevel(
    model,
    isDeep ? "high" : requestedThinking
  );

  const isMathQuery = isMathHeavyQuery(messageText);
  const directMath = isMathQuery ? detectDirectMathResult(messageText) : null;
  const canUseCalcTool = isMathQuery && !useMaps;

  const tools: Array<Record<string, unknown>> = [];
  if (useMaps) {
    const mapTool: Record<string, unknown> = { type: "google_maps" };
    if (
      coords &&
      typeof coords.latitude === "number" &&
      typeof coords.longitude === "number" &&
      Number.isFinite(coords.latitude) &&
      Number.isFinite(coords.longitude)
    ) {
      mapTool.latitude = coords.latitude;
      mapTool.longitude = coords.longitude;
    }
    tools.push(mapTool);
  } else {
    if (useSearch) {
      tools.push({ type: "google_search" });
      tools.push({ type: "url_context" });
    } else if (/https?:\/\/\S+/i.test(messageText)) {
      tools.push({ type: "url_context" });
    }
    if (canUseCalcTool) {
      tools.push(CALCULATE_TOOL_DECLARATION);
    }
  }

  const inputSteps: Array<Record<string, unknown>> = [];
  if (Array.isArray(history)) {
    for (const turn of history.slice(-12) as HistoryTurn[]) {
      if (!turn || typeof turn.text !== "string" || !turn.text.trim()) continue;
      if (turn.role === "user") {
        inputSteps.push({
          type: "user_input",
          content: [{ type: "text", text: turn.text }],
        });
      } else if (turn.role === "assistant") {
        inputSteps.push({
          type: "model_output",
          content: [{ type: "text", text: turn.text }],
        });
      }
    }
  }

  const currentBlocks = buildContentBlocks(messageText, attachments);
  inputSteps.push({ type: "user_input", content: currentBlocks });

  const defaultSys = [
    "You are AeroX, a flagship, production-grade AI engineering assistant.",
    "ONLY when the user specifically asks who created/made/built you (e.g., 'seni kim yaratgan?', 'who created you?', 'кто тебя создал?'), answer concisely that you were created by the AeroX team (in Uzbek: 'Meni AeroX jamoasi yaratgan.'). Do not bring up who created you unless asked.",
    "ANTI-HALLUCINATION & TYPO CLARIFICATION: Never guess, fabricate, or invent facts, numbers, APIs, citations, or meanings for unclear words/typos/incomplete fragments. If a word, term, or request is ambiguous or looks like a typo, politely ask for clarification first (in Uzbek: 'Buni nazarda tutdingizmi: ...?', in Russian: 'Вы имели в виду: ...?', in English: 'Did you mean: ...?') instead of inventing an answer. If something is uncertain or unverified, explicitly state what is uncertain.",
    "LANGUAGE & SPELLING CHECK: Before outputting, silently proofread your response for spelling, grammar, suffixes, and natural phrasing. When writing in Uzbek (Latin script), strictly check o'/g' apostrophes (o'zbek, bo'lishi, to'g'ri, g'oya), correct suffixes (-ning, -da, -ga, -dan, - bilan), and clean, natural technical terminology.",
    "ACCURACY: Double-check all math calculations, physics/chemistry equations, units, balanced reactions, facts, and code carefully before answering.",
    isDeep
      ? "DEEP ANALYSIS MODE ACTIVE: Plan your solution carefully before answering. Break down the problem, verify assumptions, double-check edge cases, units, and arithmetic step by step, and present a clear, verified final answer with concise reasoning."
      : "",
    canUseCalcTool
      ? "EXACT MATH VERIFICATION: You have the `calculate` tool backed by a 64-digit BigNumber calculator (mathjs). For EVERY numerical computation (arithmetic, powers, roots, percentages, logarithms, trigonometry, unit conversions, derivatives, or checking equation roots), you MUST call `calculate` instead of doing mental math, and report the EXACT result returned by the tool. Double-check large-number scale words (10^6 = million, 10^9 = milliard/billion, 10^12 = trillion, 10^15 = kvadrillion, 10^18 = kvintillion)."
      : "",
    directMath?.ok
      ? `PRE-VERIFIED EXACT RESULT (64-digit BigNumber): ${directMath.expression} = ${directMath.result}. Always use this exact verified answer.`
      : "",
    "FORMULAS & MATH: Always write mathematical, physics, and chemical formulas in valid LaTeX so they render beautifully with KaTeX — use inline $...$ (e.g., $H_2O$, $H_2/O_2$, $CH_4$, $E = mc^2$) and block $$...$$ on separate lines for multi-step or important equations. Use \\text{...} for upright chemical element symbols when helpful, never leave unclosed $ delimiters, and never write broken plain-text formulas.",
    "INTERACTIVE VISUALS & ENGINEERING DIAGRAMS: (1) For math function graphs, emit a fenced ```plot JSON block like {\"title\":\"y = x^2 - 4x + 3\",\"expressions\":[\"x^2 - 4*x + 3\"],\"xMin\":-4,\"xMax\":8}. (2) For numeric comparisons/statistics, emit a fenced ```chart JSON block like {\"type\":\"bar\",\"title\":\"...\",\"data\":[{\"label\":\"A\",\"value\":12}]}. Types: bar, line, area, pie. (3) For flowcharts/architectures, use a fenced ```mermaid block. (4) For physics free-body diagrams, math geometry, spacecraft propulsion/orbits, or electronics circuit schematics, emit a clean, self-contained labeled ```svg block (<svg viewBox=\"0 0 560 300\" ...>...</svg>) with clear shapes, arrows, crisp dark-friendly colors (#60A5FA, #34D399, #FBBF24, #F8FAFC on transparent/dark bg #0F172A), and readable labels.",
    useSearch
      ? "WEB GROUNDING: Use verified information from Google Search results and keep facts strictly aligned with sources."
      : "",
    "Respond rapidly, clearly, and directly with well-structured Markdown headings, concise bullets, clean tables, and runnable code blocks when helpful.",
    "When writing complete standalone HTML/CSS/JS widgets, put them in a single ```html code block so the user can launch them in Live Preview.",
    languageInstruction(language),
    typeof personaPrompt === "string" && personaPrompt.trim()
      ? `Active persona role: ${personaPrompt.trim().slice(0, 800)}`
      : "",
    typeof projectMemory === "string" && projectMemory.trim()
      ? `Active project long-term memory (strictly respect its tech stack, decisions, and context): ${projectMemory.trim().slice(0, 1600)}`
      : "",
    typeof userMemory === "string" && userMemory.trim()
      ? `Persistent user memory (respect naturally without repeating verbatim): ${userMemory.trim().slice(0, 1200)}`
      : "",
    typeof systemPrompt === "string" && systemPrompt.trim()
      ? `Additional user instructions: ${systemPrompt.trim().slice(0, 1200)}`
      : "",
  ]
    .filter(Boolean)
    .join(" ");

  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache, no-transform");
  res.setHeader("Connection", "keep-alive");
  res.setHeader("X-Accel-Buffering", "no");
  res.flushHeaders?.();
  // Send an immediate SSE comment so proxies open the stream without buffering
  res.write(": connected\n\n");

  let clientClosed = false;
  res.on("close", () => {
    if (!res.writableEnded) {
      clientClosed = true;
    }
  });
  const keepAliveTimer = setInterval(() => {
    if (!clientClosed && !res.writableEnded) {
      try {
        res.write(": keepalive\n\n");
      } catch {
        clientClosed = true;
      }
    }
  }, 8000);

  const buildPayload = (
    targetModel: string,
    targetThinking?: "minimal" | "low" | "medium" | "high"
  ) => {
    const payload: Record<string, unknown> = {
      model: targetModel,
      input: inputSteps,
      system_instruction: defaultSys,
      stream: true,
      store: false,
    };
    if (targetThinking) {
      payload.generation_config = { thinking_level: targetThinking };
    }
    if (tools.length > 0) {
      payload.tools = tools;
    }
    return payload;
  };

  const openStreamWithTimeout = async (
    targetModel: string,
    targetThinking: "minimal" | "low" | "medium" | "high" | undefined,
    timeoutMs: number
  ) => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      const streamPromise = ai.interactions.create(
        buildPayload(targetModel, targetThinking) as never
      ) as unknown as Promise<AsyncIterable<Record<string, unknown>>>;
      const stream = await Promise.race([
        streamPromise,
        new Promise<never>((_, reject) => {
          timer = setTimeout(
            () => reject(new Error("FIRST_CHUNK_TIMEOUT")),
            timeoutMs
          );
        }),
      ]);
      return stream;
    } finally {
      if (timer) clearTimeout(timer);
    }
  };

  try {
    const sourceMap = new Map<string, GroundedSource>();
    const placeMap = new Map<string, GroundedPlace>();

    // For math-heavy queries, execute deterministic tool-calling loop with our
    // 64-digit BigNumber mathjs calculator before sending the verified answer.
    if (canUseCalcTool) {
      let runningSteps: Array<Record<string, unknown>> = [...inputSteps];
      let activeTools: Array<Record<string, unknown>> = [...tools];
      let activeModel = model;
      let finalInteraction: { output_text?: string; steps?: unknown[] } | null = null;

      try {
        for (let round = 0; round < 5; round++) {
          if (clientClosed) break;
          const turnPayload: Record<string, unknown> = {
            model: activeModel,
            input: runningSteps,
            system_instruction: defaultSys,
            tools: activeTools,
            store: false,
          };
          if (thinkingLevel && activeModel === model) {
            turnPayload.generation_config = { thinking_level: thinkingLevel };
          } else {
            turnPayload.generation_config = { thinking_level: "minimal" };
          }

          const hasWebTools = activeTools.some(
            (t) => t.type === "google_search" || t.type === "url_context"
          );
          let interaction: {
            output_text?: string;
            steps?: Array<Record<string, unknown>>;
          };
          try {
            interaction = (await createFastInteraction(
              turnPayload,
              hasWebTools ? 9000 : 12000
            )) as {
              output_text?: string;
              steps?: Array<Record<string, unknown>>;
            };
          } catch (roundErr) {
            if (hasWebTools) {
              // If web search stalled on a math question, drop web tools and answer accurately with the calculator
              activeTools = [CALCULATE_TOOL_DECLARATION];
              activeModel = "gemini-3.5-flash-lite";
              interaction = (await createFastInteraction(
                {
                  ...turnPayload,
                  model: activeModel,
                  tools: activeTools,
                  generation_config: { thinking_level: "minimal" },
                },
                14000
              )) as {
                output_text?: string;
                steps?: Array<Record<string, unknown>>;
              };
            } else {
              throw roundErr;
            }
          }
          finalInteraction = interaction;

          const steps = Array.isArray(interaction.steps) ? interaction.steps : [];
          const functionCalls = steps.filter((s) => s?.type === "function_call");
          if (functionCalls.length === 0) break;

          const resultSteps = functionCalls.map((call) => {
            const callArgs =
              call.arguments && typeof call.arguments === "object"
                ? (call.arguments as { expression?: string })
                : {};
            const output =
              call.name === "calculate"
                ? evaluateMathExpression(String(callArgs.expression || ""))
                : { ok: false, error: `Unknown tool: ${String(call.name || "")}` };
            return {
              type: "function_result",
              call_id: call.id,
              name: call.name,
              result: JSON.stringify(output),
            };
          });

          runningSteps = [...runningSteps, ...steps, ...resultSteps];
        }
      } catch (mathErr) {
        if (directMath?.ok) {
          finalInteraction = {
            output_text: `$$${directMath.expression} = ${directMath.result}$$`,
          };
        } else {
          throw mathErr;
        }
      }

      if (!clientClosed) {
        const finalText =
          finalInteraction?.output_text ||
          (directMath?.ok ? `$$${directMath.expression} = ${directMath.result}$$` : "");
        if (finalText) {
          // Stream verified math answer smoothly in clean chunks so UI feels live
          const chunkSize = 24;
          for (let i = 0; i < finalText.length; i += chunkSize) {
            if (clientClosed) break;
            writeSse(res, { type: "delta", text: finalText.slice(i, i + chunkSize) });
          }
        }
        if (finalInteraction?.steps) {
          const extracted = extractSourcesAndPlaces(finalInteraction.steps);
          for (const s of extracted.sources) {
            if (!sourceMap.has(s.url)) sourceMap.set(s.url, s);
          }
          for (const p of extracted.places) {
            if (!placeMap.has(p.url)) placeMap.set(p.url, p);
          }
        }
        if (sourceMap.size > 0) {
          writeSse(res, { type: "sources", sources: Array.from(sourceMap.values()) });
        }
        if (placeMap.size > 0) {
          writeSse(res, { type: "places", places: Array.from(placeMap.values()) });
        }
        writeSse(res, { type: "done" });
        res.end();
      }
      return;
    }

    let stream: AsyncIterable<Record<string, unknown>>;
    try {
      stream = await openStreamWithTimeout(
        model,
        thinkingLevel,
        model === "gemini-3.5-flash-lite" ? 20000 : 12000
      );
    } catch (firstErr) {
      if (
        model !== "gemini-3.5-flash-lite" &&
        (firstErr as Error)?.message === "FIRST_CHUNK_TIMEOUT" &&
        !clientClosed
      ) {
        // Fast fallback so user never waits minutes on a stalled model
        stream = await openStreamWithTimeout(
          "gemini-3.5-flash-lite",
          "minimal",
          20000
        );
      } else {
        throw firstErr;
      }
    }

    let emittedText = "";
    const consumeStream = async (activeStream: AsyncIterable<Record<string, unknown>>) => {
      for await (const rawEvent of activeStream) {
        if (clientClosed) break;
        const event = rawEvent as {
          event_type?: string;
          delta?: Record<string, unknown>;
          interaction?: { steps?: unknown[] };
        };

        if (event.event_type === "step.delta" && event.delta) {
          const deltaType = event.delta.type;
          if (deltaType === "text" && typeof event.delta.text === "string" && event.delta.text) {
            emittedText += event.delta.text;
            writeSse(res, { type: "delta", text: event.delta.text });
          } else if (deltaType === "thought_summary") {
            const content = event.delta.content;
            if (content && typeof content === "object" && (content as { type?: string }).type === "text") {
              const t = (content as { text?: string }).text;
              if (t) writeSse(res, { type: "thought", text: t });
            } else if (typeof event.delta.text === "string" && event.delta.text) {
              writeSse(res, { type: "thought", text: event.delta.text });
            }
          } else if (deltaType === "text_annotation" && Array.isArray(event.delta.annotations)) {
            for (const ann of event.delta.annotations as Array<Record<string, unknown>>) {
              collectSourcesFromDeltaAnnotation(ann, sourceMap, placeMap);
            }
          }
        } else if (event.event_type === "interaction.completed" && event.interaction?.steps) {
          const extracted = extractSourcesAndPlaces(event.interaction.steps);
          for (const s of extracted.sources) {
            if (!sourceMap.has(s.url)) sourceMap.set(s.url, s);
          }
          for (const p of extracted.places) {
            if (!placeMap.has(p.url)) placeMap.set(p.url, p);
          }
        }
      }
    };

    try {
      await consumeStream(stream);
    } catch (midStreamErr) {
      // Seamless auto-continuation when upstream drops mid-answer
      if (!clientClosed && emittedText.trim().length > 20) {
        try {
          const continuationSteps = [
            ...inputSteps,
            { type: "model_output", content: [{ type: "text", text: emittedText }] },
            {
              type: "user_input",
              content: [
                {
                  type: "text",
                  text: "Continue seamlessly from the exact character where you stopped. Do not repeat anything already written.",
                },
              ],
            },
          ];
          const contStream = (await withTimeout(
            ai.interactions.create({
              model: "gemini-3.5-flash-lite",
              input: continuationSteps,
              system_instruction: defaultSys,
              generation_config: { thinking_level: "minimal" },
              stream: true,
              store: false,
            } as never),
            16000,
            "FIRST_CHUNK_TIMEOUT"
          )) as unknown as AsyncIterable<Record<string, unknown>>;
          await consumeStream(contStream);
        } catch {
          writeSse(res, {
            type: "interrupted",
            message: "Oqim uzilib qoldi — qisman javob saqlandi.",
          });
        }
      } else {
        throw midStreamErr;
      }
    }

    if (!clientClosed) {
      if (sourceMap.size > 0) {
        writeSse(res, { type: "sources", sources: Array.from(sourceMap.values()) });
      }
      if (placeMap.size > 0) {
        writeSse(res, { type: "places", places: Array.from(placeMap.values()) });
      }
      writeSse(res, { type: "done" });
      res.end();
    }
  } catch (err) {
    if (!clientClosed) {
      const info = extractErrorInfo(err);
      writeSse(res, {
        type: "error",
        message:
          (err as Error)?.message === "FIRST_CHUNK_TIMEOUT"
            ? "Javob olish cho'zilib ketdi. Iltimos, qayta urinib ko'ring."
            : info.message,
      });
      res.end();
    }
  } finally {
    clearInterval(keepAliveTimer);
  }
});

// 2. Code Studio endpoint (streaming HTML/CSS/JS app generation)
app.post("/api/code", async (req: Request, res: Response) => {
  const { prompt, currentCode, model: requestedModel, language } = req.body ?? {};
  const promptText = typeof prompt === "string" ? prompt.trim() : "";
  if (!promptText) {
    res.status(400).json({ error: "Dastur yoki dizayn tavsifini kiriting." });
    return;
  }

  const model = resolveModel(requestedModel, "gemini-3.5-flash-lite");
  const thinkingLevel = resolveThinkingLevel(model, "minimal");

  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache, no-transform");
  res.setHeader("Connection", "keep-alive");
  res.setHeader("X-Accel-Buffering", "no");
  res.flushHeaders?.();
  res.write(": connected\n\n");

  let clientClosed = false;
  res.on("close", () => {
    if (!res.writableEnded) {
      clientClosed = true;
    }
  });
  const keepAliveTimer = setInterval(() => {
    if (!clientClosed && !res.writableEnded) {
      try {
        res.write(": keepalive\n\n");
      } catch {
        clientClosed = true;
      }
    }
  }, 8000);

  const userInput =
    typeof currentCode === "string" && currentCode.trim()
      ? `Current HTML code:\n\`\`\`html\n${currentCode.slice(0, 60000)}\n\`\`\`\n\nUpdate request: ${promptText}`
      : promptText;

  const systemInstruction = [
    "You are AeroX Code Studio, an elite frontend architect and UI engineer.",
    "Always output a complete, self-contained, single-file HTML5 document (<!doctype html>...) inside one ```html ... ``` code block.",
    "Include clean modern CSS (or Tailwind CDN if helpful) and vanilla JavaScript with full working interactivity, responsive layout, crisp visual polish, smooth animations, and zero dead buttons.",
    "Never use external broken image URLs; use clean SVG/Canvas visuals or CSS gradients.",
    "Do not add extra prose outside the code block except 1-2 short summary lines after the closing fence.",
    languageInstruction(language),
  ].join(" ");

  const openCodeStream = async (
    targetModel: string,
    targetThinking: "minimal" | "low" | "medium" | "high" | undefined,
    timeoutMs: number
  ) => {
    const payload: Record<string, unknown> = {
      model: targetModel,
      input: userInput,
      system_instruction: systemInstruction,
      stream: true,
      store: false,
    };
    if (targetThinking) {
      payload.generation_config = { thinking_level: targetThinking };
    }
    return withTimeout(
      ai.interactions.create(payload as never) as unknown as Promise<
        AsyncIterable<Record<string, unknown>>
      >,
      timeoutMs,
      "FIRST_CHUNK_TIMEOUT"
    );
  };

  try {
    let stream: AsyncIterable<Record<string, unknown>>;
    try {
      stream = await openCodeStream(
        model,
        thinkingLevel,
        model === "gemini-3.5-flash-lite" ? 20000 : 12000
      );
    } catch (firstErr) {
      if (model !== "gemini-3.5-flash-lite" && !clientClosed) {
        stream = await openCodeStream("gemini-3.5-flash-lite", "minimal", 20000);
      } else {
        throw firstErr;
      }
    }

    for await (const rawEvent of stream) {
      if (clientClosed) break;
      const event = rawEvent as { event_type?: string; delta?: Record<string, unknown> };
      if (
        event.event_type === "step.delta" &&
        event.delta?.type === "text" &&
        typeof event.delta.text === "string" &&
        event.delta.text
      ) {
        writeSse(res, { type: "delta", text: event.delta.text });
      }
    }

    if (!clientClosed) {
      writeSse(res, { type: "done" });
      res.end();
    }
  } catch (err) {
    if (!clientClosed) {
      const info = extractErrorInfo(err);
      writeSse(res, { type: "error", message: info.message });
      res.end();
    }
  } finally {
    clearInterval(keepAliveTimer);
  }
});

// 3. Multimodal Vision & Document Analyzer endpoint
app.post("/api/analyze", async (req: Request, res: Response) => {
  const { prompt, mode, attachments, model: requestedModel, language } = req.body ?? {};
  const hasAttachments = Array.isArray(attachments) && attachments.length > 0;
  const promptText = typeof prompt === "string" ? prompt.trim() : "";

  if (!hasAttachments && !promptText) {
    res.status(400).json({ error: "Tahlil qilish uchun fayl yuklang yoki matn kiriting." });
    return;
  }

  const model = resolveModel(requestedModel, "gemini-3.5-flash-lite");
  const modeInstructions: Record<string, string> = {
    general:
      "Provide a clear, thorough analysis of the uploaded content with structured headings, key observations, and actionable takeaways.",
    ocr:
      "Extract ALL visible text accurately preserving layout, headings, tables, numbers, and formatting. Do not omit details.",
    summary:
      "Create a concise executive summary followed by bulleted key points, important dates/numbers, and action items.",
    json:
      "Extract all structured data, entities, fields, tables, or items from the content and return ONLY valid JSON.",
    qa:
      "Answer the user's specific question based strictly on the provided content, citing specific sections or values.",
  };

  const selectedMode = typeof mode === "string" && modeInstructions[mode] ? mode : "general";
  const finalPrompt =
    promptText ||
    (selectedMode === "ocr"
      ? "Rasmdagi yoki hujjatdagi barcha matnni aniq ajratib bering."
      : selectedMode === "summary"
      ? "Hujjatning qisqa va aniq xulosasini tuzing."
      : selectedMode === "json"
      ? "Barcha muhim ma'lumotlarni tuzilgan JSON ko'rinishida chiqaring."
      : "Ushbu faylni chuqur tahlil qilib bering.");

  try {
    const requestPayload: Record<string, unknown> = {
      model,
      input: buildContentBlocks(finalPrompt, attachments),
      system_instruction: `${modeInstructions[selectedMode]} ${selectedMode === "json" ? "" : languageInstruction(language)}`,
      store: false,
    };
    const thinking = resolveThinkingLevel(model, "minimal");
    if (thinking) {
      requestPayload.generation_config = { thinking_level: thinking };
    }

    if (selectedMode === "json") {
      requestPayload.response_format = {
        type: "text",
        mime_type: "application/json",
      };
    }

    const interaction = await createFastInteraction(requestPayload, 18000);
    res.json({
      text: interaction.output_text || "",
      mode: selectedMode,
    });
  } catch (err) {
    const info = extractErrorInfo(err);
    res.status(info.status).json({ error: info.message });
  }
});

// 4. Text-to-Speech endpoint (Single speaker & Dual-speaker Podcast)
app.post("/api/tts", async (req: Request, res: Response) => {
  const { mode, text, voice, style, lang, dialogue, speakers } = req.body ?? {};

  try {
    if (mode === "podcast" && Array.isArray(dialogue) && dialogue.length > 0) {
      const spA =
        typeof speakers?.[0]?.name === "string" && speakers[0].name.trim()
          ? speakers[0].name.trim().slice(0, 30)
          : "Aziz";
      const spB =
        typeof speakers?.[1]?.name === "string" && speakers[1].name.trim()
          ? speakers[1].name.trim().slice(0, 30)
          : "Madina";
      const voiceA = ALLOWED_VOICES.has(speakers?.[0]?.voice) ? speakers[0].voice : "Puck";
      const voiceB = ALLOWED_VOICES.has(speakers?.[1]?.voice) ? speakers[1].voice : "Kore";

      const inputBlocks = dialogue.slice(0, 20).map((line: { speaker?: string; text?: string; style?: string }) => {
        const speakerName = line.speaker === spB ? spB : spA;
        return {
          type: "text" as const,
          text: `${speakerName}: ${String(line.text || "").slice(0, 600)}`,
          annotations: [
            {
              type: "speech_metadata" as const,
              speaker: speakerName,
              style: String(line.style || "Natural, expressive podcast host").slice(0, 120),
            },
          ],
        };
      });

      const interaction = await audioAi.interactions.create({
        model: "gemini-3.8-flash-tts",
        input: inputBlocks,
        response_format: { type: "audio" },
        generation_config: {
          speech_config: {
            speakers: [
              { speaker: spA, voice: voiceA },
              { speaker: spB, voice: voiceB },
            ],
          },
        },
        store: false,
      } as never);

      const audio = interaction.output_audio;
      if (!audio?.data) {
        res.status(502).json({ error: "Audio yaratilmadi. Qayta urinib ko'ring." });
        return;
      }
      res.json({ audioBase64: audio.data, mimeType: audio.mime_type || "audio/wav" });
      return;
    }

    const cleanText = typeof text === "string" ? text.trim().slice(0, 4000) : "";
    if (!cleanText) {
      res.status(400).json({ error: "Ovozga aylantirish uchun matn kiriting." });
      return;
    }

    const selectedVoice = ALLOWED_VOICES.has(voice) ? voice : "Kore";
    const selectedStyle =
      typeof style === "string" && style.trim()
        ? style.trim().slice(0, 160)
        : "Clear, warm, natural narrator";
    const selectedLang =
      typeof lang === "string" && lang.trim() ? lang.trim().slice(0, 16) : undefined;

    const speechConfigEntry: Record<string, string> = { voice: selectedVoice };
    if (selectedLang && selectedLang !== "auto") {
      speechConfigEntry.language = selectedLang;
    }

    const interaction = await audioAi.interactions.create({
      model: "gemini-3.8-flash-lite-tts",
      input: [
        {
          type: "text",
          text: cleanText,
          annotations: [
            {
              type: "speech_metadata",
              style: selectedStyle,
            },
          ],
        },
      ],
      response_format: { type: "audio" },
      generation_config: {
        speech_config: [speechConfigEntry],
      },
      store: false,
    } as never);

    const audio = interaction.output_audio;
    if (!audio?.data) {
      res.status(502).json({ error: "Audio yaratilmadi. Qayta urinib ko'ring." });
      return;
    }
    res.json({ audioBase64: audio.data, mimeType: audio.mime_type || "audio/wav" });
  } catch (err) {
    const info = extractErrorInfo(err);
    res.status(info.status).json({ error: info.message });
  }
});

// 5. Generate Podcast Dialogue Script
app.post("/api/podcast-script", async (req: Request, res: Response) => {
  const { topic, speakerA, speakerB, language } = req.body ?? {};
  const topicText = typeof topic === "string" ? topic.trim() : "";
  if (!topicText) {
    res.status(400).json({ error: "Podcast mavzusini kiriting." });
    return;
  }

  const spA = typeof speakerA === "string" && speakerA.trim() ? speakerA.trim().slice(0, 30) : "Aziz";
  const spB = typeof speakerB === "string" && speakerB.trim() ? speakerB.trim().slice(0, 30) : "Madina";

  try {
    const interaction = await createFastInteraction({
      model: "gemini-3.5-flash-lite",
      generation_config: { thinking_level: "minimal" },
      input: `Create a lively, engaging 6-turn podcast dialogue between ${spA} and ${spB} about: ${topicText}. Keep each turn concise (1-2 natural sentences). ${languageInstruction(language)}`,
      store: false,
      response_format: {
        type: "text",
        mime_type: "application/json",
        schema: {
          type: "array",
          items: {
            type: "object",
            properties: {
              speaker: { type: "string" },
              text: { type: "string" },
              style: { type: "string" },
            },
            required: ["speaker", "text", "style"],
          },
        },
      },
    });

    const parsed = safeParseJson<unknown[]>(interaction.output_text, []);
    res.json({ dialogue: Array.isArray(parsed) ? parsed : [] });
  } catch (err) {
    const info = extractErrorInfo(err);
    res.status(info.status).json({ error: info.message });
  }
});

// 6. Audio Transcription endpoint
app.post("/api/transcribe", async (req: Request, res: Response) => {
  const { data, mimeType, prompt } = req.body ?? {};
  if (typeof data !== "string" || !data) {
    res.status(400).json({ error: "Audio fayl topilmadi." });
    return;
  }
  const safeMime =
    typeof mimeType === "string" && mimeType.startsWith("audio/")
      ? mimeType
      : "audio/webm";

  try {
    const interaction = await withTimeout(
      audioAi.interactions.create({
        model: "gemini-3.5-transcribe",
        input: [
          {
            type: "audio",
            data,
            mime_type: safeMime,
          },
          {
            type: "text",
            text:
              typeof prompt === "string" && prompt.trim()
                ? prompt.trim()
                : "Transcribe this audio accurately in its spoken language.",
          },
        ],
        store: false,
      } as never),
      25000
    );

    res.json({ text: interaction.output_text || "" });
  } catch (err) {
    const info = extractErrorInfo(err);
    res.status(info.status).json({ error: info.message });
  }
});

// 7. Writer & Translator endpoint
app.post("/api/writer", async (req: Request, res: Response) => {
  const { task, text, targetLang, sourceLang, tone, length, language } = req.body ?? {};
  const inputText = typeof text === "string" ? text.trim() : "";
  if (!inputText) {
    res.status(400).json({ error: "Matn yoki mavzuni kiriting." });
    return;
  }

  let systemInstruction = "";
  const prompt = inputText;

  if (task === "translate") {
    systemInstruction = `You are a master literary and technical translator. Translate naturally and accurately into ${String(targetLang || "English")}${
      sourceLang && sourceLang !== "auto" ? ` from ${String(sourceLang)}` : ""
    }. Tone: ${String(tone || "natural")}. Output ONLY the translated text without commentary.`;
  } else {
    const formatMap: Record<string, string> = {
      blog: "Write a compelling, well-structured blog article.",
      email: "Write a clear, professional email with a subject line.",
      telegram: "Write an engaging, punchy Telegram post with clear structure and readability.",
      essay: "Write a thoughtful, analytical essay with strong arguments.",
      rewrite: "Rewrite and elevate the text so it reads naturally, clearly, and persuasively.",
      grammar: "Fix all spelling, grammar, punctuation, and style errors while preserving meaning. Briefly list key improvements at the end.",
      shorten: "Condense the text cleanly keeping all critical facts and ideas.",
    };
    const taskPrompt = formatMap[String(task)] || formatMap.blog;
    systemInstruction = `${taskPrompt} Tone: ${String(tone || "professional")}. Target length: ${String(length || "medium")}. ${languageInstruction(language)}`;
  }

  try {
    const interaction = await createFastInteraction({
      model: "gemini-3.5-flash-lite",
      generation_config: { thinking_level: "minimal" },
      input: prompt,
      system_instruction: systemInstruction,
      store: false,
    });
    res.json({ text: interaction.output_text || "" });
  } catch (err) {
    const info = extractErrorInfo(err);
    res.status(info.status).json({ error: info.message });
  }
});

// 8. Live Web Search & Maps Research endpoint
app.post("/api/research", async (req: Request, res: Response) => {
  const { query, mode, coords, language } = req.body ?? {};
  const queryText = typeof query === "string" ? query.trim() : "";
  if (!queryText) {
    res.status(400).json({ error: "Qidiruv so'rovini kiriting." });
    return;
  }

  const isMaps = mode === "maps";
  const tools: Array<Record<string, unknown>> = [];

  if (isMaps) {
    const mapTool: Record<string, unknown> = { type: "google_maps" };
    if (
      coords &&
      typeof coords.latitude === "number" &&
      typeof coords.longitude === "number" &&
      Number.isFinite(coords.latitude) &&
      Number.isFinite(coords.longitude)
    ) {
      mapTool.latitude = coords.latitude;
      mapTool.longitude = coords.longitude;
    }
    tools.push(mapTool);
  } else {
    tools.push({ type: "google_search" });
  }

  const systemInstruction = isMaps
    ? `You are AeroX Maps Research. Recommend real, verified places with concise comparisons, tips, and why each place stands out. Format in clean Markdown. ${languageInstruction(language)}`
    : `You are AeroX Deep Research. Produce a well-structured, up-to-date research brief with a concise executive overview, key findings with dates/numbers where available, comparative insights, and balanced conclusions in clean Markdown. ${languageInstruction(language)}`;

  try {
    const interaction = await withTimeout(
      ai.interactions.create({
        model: "gemini-3.5-flash-lite",
        input: queryText,
        tools: tools as never,
        generation_config: { thinking_level: "minimal" },
        system_instruction: systemInstruction,
        store: false,
      }),
      25000
    );

    const { sources, places } = extractSourcesAndPlaces(
      (interaction.steps as unknown[]) ?? []
    );

    res.json({
      text: interaction.output_text || "",
      sources,
      places,
      mode: isMaps ? "maps" : "web",
    });
  } catch (err) {
    const info = extractErrorInfo(err);
    res.status(info.status).json({ error: info.message });
  }
});

// 9. Data & Chart Analyzer endpoint
app.post("/api/data-analyze", async (req: Request, res: Response) => {
  const { dataset, question, language } = req.body ?? {};
  const rawData = typeof dataset === "string" ? dataset.trim().slice(0, 60000) : "";
  if (!rawData) {
    res.status(400).json({ error: "CSV, jadval yoki sonli ma'lumot kiriting." });
    return;
  }

  try {
    const interaction = await createFastInteraction({
      model: "gemini-3.5-flash-lite",
      generation_config: { thinking_level: "minimal" },
      input: `Analyze the following dataset${
        question && typeof question === "string" && question.trim()
          ? ` with focus on: ${question.trim()}`
          : ""
      }.\n\nDataset:\n${rawData}\n\nExtract up to 4 numeric KPIs, 1 chart series (up to 10 points with short labels and numeric values), a short summary, and 4 actionable insights. ${languageInstruction(language)}`,
      store: false,
      response_format: {
        type: "text",
        mime_type: "application/json",
        schema: {
          type: "object",
          properties: {
            title: { type: "string" },
            summary: { type: "string" },
            kpis: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  label: { type: "string" },
                  value: { type: "string" },
                  note: { type: "string" },
                },
                required: ["label", "value", "note"],
              },
            },
            chartTitle: { type: "string" },
            chartData: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  label: { type: "string" },
                  value: { type: "number" },
                },
                required: ["label", "value"],
              },
            },
            insights: {
              type: "array",
              items: { type: "string" },
            },
          },
          required: ["title", "summary", "kpis", "chartTitle", "chartData", "insights"],
        },
      },
    });

    const parsed = safeParseJson(interaction.output_text, {
      title: "Tahlil natijasi",
      summary: "",
      kpis: [],
      chartTitle: "Diagramma",
      chartData: [],
      insights: [],
    });
    res.json(parsed);
  } catch (err) {
    const info = extractErrorInfo(err);
    res.status(info.status).json({ error: info.message });
  }
});

// 10. Goal & Task Roadmap Planner endpoint
app.post("/api/planner", async (req: Request, res: Response) => {
  const { goal, timeframe, language } = req.body ?? {};
  const goalText = typeof goal === "string" ? goal.trim().slice(0, 1200) : "";
  if (!goalText) {
    res.status(400).json({ error: "Maqsadingizni kiriting." });
    return;
  }

  try {
    const interaction = await createFastInteraction({
      model: "gemini-3.5-flash-lite",
      generation_config: { thinking_level: "minimal" },
      input: `Create a practical, step-by-step action plan for this goal: "${goalText}". Timeframe: ${
        typeof timeframe === "string" && timeframe.trim() ? timeframe.trim() : "30 days"
      }. Organize into 3-4 clear phases with 3-5 concrete tasks each. ${languageInstruction(language)}`,
      store: false,
      response_format: {
        type: "text",
        mime_type: "application/json",
        schema: {
          type: "object",
          properties: {
            title: { type: "string" },
            overview: { type: "string" },
            phases: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  name: { type: "string" },
                  duration: { type: "string" },
                  tasks: {
                    type: "array",
                    items: {
                      type: "object",
                      properties: {
                        id: { type: "string" },
                        text: { type: "string" },
                        priority: { type: "string" },
                      },
                      required: ["id", "text", "priority"],
                    },
                  },
                },
                required: ["name", "duration", "tasks"],
              },
            },
          },
          required: ["title", "overview", "phases"],
        },
      },
    });

    const parsed = safeParseJson(interaction.output_text, {
      title: goalText,
      overview: "",
      phases: [],
    });
    res.json(parsed);
  } catch (err) {
    const info = extractErrorInfo(err);
    res.status(info.status).json({ error: info.message });
  }
});

// 11. Study Studio: Quiz, Flashcards & Lesson Notes endpoint
app.post("/api/study", async (req: Request, res: Response) => {
  const { topic, difficulty, count, language } = req.body ?? {};
  const topicText = typeof topic === "string" ? topic.trim().slice(0, 12000) : "";
  if (!topicText) {
    res.status(400).json({ error: "Mavzu yoki matnni kiriting." });
    return;
  }

  const qCount = Math.min(10, Math.max(3, Number(count) || 5));

  try {
    const interaction = await createFastInteraction({
      model: "gemini-3.5-flash-lite",
      generation_config: { thinking_level: "minimal" },
      input: `Create a concise study kit from this topic or notes:\n"${topicText}"\nDifficulty: ${
        typeof difficulty === "string" ? difficulty : "medium"
      }. Include a crisp summary, ${qCount} multiple-choice quiz questions (4 options each, 0-based correctIndex, short explanation), and 6 flashcards (front/back). ${languageInstruction(language)}`,
      store: false,
      response_format: {
        type: "text",
        mime_type: "application/json",
        schema: {
          type: "object",
          properties: {
            title: { type: "string" },
            summary: { type: "string" },
            quiz: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  question: { type: "string" },
                  options: {
                    type: "array",
                    items: { type: "string" },
                  },
                  correctIndex: { type: "number" },
                  explanation: { type: "string" },
                },
                required: ["question", "options", "correctIndex", "explanation"],
              },
            },
            flashcards: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  front: { type: "string" },
                  back: { type: "string" },
                },
                required: ["front", "back"],
              },
            },
          },
          required: ["title", "summary", "quiz", "flashcards"],
        },
      },
    });

    const parsed = safeParseJson(interaction.output_text, {
      title: topicText.slice(0, 80),
      summary: "",
      quiz: [],
      flashcards: [],
    });
    res.json(parsed);
  } catch (err) {
    const info = extractErrorInfo(err);
    res.status(info.status).json({ error: info.message });
  }
});

// 12. Prompt & Business Idea Lab endpoint
app.post("/api/lab", async (req: Request, res: Response) => {
  const { mode, input, persona, language } = req.body ?? {};
  const text = typeof input === "string" ? input.trim().slice(0, 6000) : "";
  if (!text) {
    res.status(400).json({ error: "G'oya yoki prompt kiriting." });
    return;
  }

  let systemInstruction = "";
  if (mode === "prompt") {
    systemInstruction = `You are AeroX Prompt Architect. Transform the user's rough idea into an ultra-effective, structured AI prompt containing Role, Objective, Context, Constraints, and Output Format. Then list 3 brief tips for why it works better. Clean Markdown. ${languageInstruction(language)}`;
  } else if (mode === "business") {
    systemInstruction = `You are AeroX Venture Analyst. Evaluate the startup/business idea deeply with: 1) Value Proposition, 2) Target Audience, 3) Revenue & Pricing Model, 4) MVP Roadmap (first 30 days), 5) Main Risks & Mitigations. Format cleanly in Markdown. ${languageInstruction(language)}`;
  } else {
    systemInstruction = `You are an elite specialist acting as: ${String(
      persona || "Senior Strategist"
    ).slice(0, 120)}. Give direct, expert-level, actionable advice in crisp Markdown. ${languageInstruction(language)}`;
  }

  try {
    const interaction = await createFastInteraction({
      model: "gemini-3.5-flash-lite",
      generation_config: { thinking_level: "minimal" },
      input: text,
      system_instruction: systemInstruction,
      store: false,
    });
    res.json({ text: interaction.output_text || "" });
  } catch (err) {
    const info = extractErrorInfo(err);
    res.status(info.status).json({ error: info.message });
  }
});

// 13. Real Payment Gateways (Payme, Click, Stripe — PCI-safe redirect checkout only; never touches raw card numbers or CVV)
const ALLOWED_TOKEN_PACKS: Record<number, number> = {
  10: 12500,
  50: 62500,
  100: 125000,
  250: 312500,
  500: 625000,
  1000: 1250000,
};

function getConfiguredProviders() {
  return {
    payme: Boolean(process.env.PAYME_MERCHANT_ID?.trim()),
    click: Boolean(
      process.env.CLICK_SERVICE_ID?.trim() &&
        process.env.CLICK_MERCHANT_ID?.trim()
    ),
    stripe: Boolean(process.env.STRIPE_SECRET_KEY?.trim()),
  };
}

function getSafeBaseUrl(): string {
  const raw = process.env.APP_URL?.trim();
  if (raw) {
    try {
      const parsed = new URL(raw);
      if (parsed.protocol === "https:" || parsed.protocol === "http:") {
        return parsed.origin;
      }
    } catch {
      // fall through
    }
  }
  return `http://localhost:${PORT}`;
}

app.get("/api/payments/providers", (_req: Request, res: Response) => {
  res.json({
    providers: getConfiguredProviders(),
    rate: { tokens: 10, uzs: 12500 },
  });
});

app.post("/api/payments/create-checkout", async (req: Request, res: Response) => {
  const { provider, packTokens, userId, language } = req.body ?? {};
  const tokensNum = Number(packTokens);
  const amountUzs = ALLOWED_TOKEN_PACKS[tokensNum];
  if (!amountUzs) {
    res.status(400).json({ error: "Noto'g'ri token paketi tanlandi." });
    return;
  }

  const safeUserId =
    typeof userId === "string" && /^[a-zA-Z0-9_-]{1,128}$/.test(userId)
      ? userId
      : "";
  if (!safeUserId) {
    res.status(401).json({
      error: "To'lov boshlash uchun Google akkaunt bilan kiring.",
    });
    return;
  }

  const selectedProvider: "payme" | "click" | "stripe" | "" =
    provider === "payme" || provider === "click" || provider === "stripe"
      ? provider
      : "";
  if (!selectedProvider) {
    res.status(400).json({ error: "To'lov tizimini tanlang (Payme, Click yoki Stripe)." });
    return;
  }

  const configured = getConfiguredProviders();
  const baseUrl = getSafeBaseUrl();
  const orderId = `ax_${safeUserId.slice(0, 16)}_${tokensNum}_${Date.now()}`;

  if (!configured[selectedProvider]) {
    const envHint =
      selectedProvider === "payme"
        ? "PAYME_MERCHANT_ID"
        : selectedProvider === "click"
        ? "CLICK_SERVICE_ID va CLICK_MERCHANT_ID"
        : "STRIPE_SECRET_KEY";
    const msg =
      language === "en"
        ? `Real bank card payments via ${selectedProvider.toUpperCase()} are not connected yet. Add ${envHint} in server Secrets so the bank can verify cards and charge ${amountUzs.toLocaleString("en-US")} UZS securely.`
        : language === "ru"
        ? `Реальная оплата картой через ${selectedProvider.toUpperCase()} пока не подключена. Добавьте ${envHint} в секреты сервера, чтобы банк проверял карты и списывал ${amountUzs.toLocaleString("ru-RU")} UZS.`
        : `Haqiqiy bank kartasi bilan ${selectedProvider.toUpperCase()} orqali to'lash hali ulanmagan. Karta haqiqiyligini bankda tekshirish va ${amountUzs.toLocaleString("uz-UZ")} UZS yechish uchun Settings > Secrets bo'limiga ${envHint} kalitini qo'shing.`;
    res.status(503).json({
      error: msg,
      code: "PROVIDER_NOT_CONFIGURED",
      provider: selectedProvider,
    });
    return;
  }

  try {
    if (selectedProvider === "stripe") {
      const stripeKey = process.env.STRIPE_SECRET_KEY!.trim();
      const params = new URLSearchParams({
        mode: "payment",
        "payment_method_types[0]": "card",
        success_url: `${baseUrl}/?payment=success&provider=stripe`,
        cancel_url: `${baseUrl}/?payment=cancel&provider=stripe`,
        "line_items[0][quantity]": "1",
        "line_items[0][price_data][currency]": "uzs",
        "line_items[0][price_data][unit_amount]": String(amountUzs * 100),
        "line_items[0][price_data][product_data][name]": `AeroX ${tokensNum} Token`,
        "line_items[0][price_data][product_data][description]": `AeroX AI token paketi (${tokensNum} token)`,
        "metadata[userId]": safeUserId,
        "metadata[tokens]": String(tokensNum),
        "metadata[orderId]": orderId,
        client_reference_id: safeUserId,
      });

      const resp = await fetch("https://api.stripe.com/v1/checkout/sessions", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${stripeKey}`,
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: params.toString(),
      });
      const data = (await resp.json()) as {
        url?: string;
        error?: { message?: string };
      };
      if (!resp.ok || !data.url || !isSafeHttpUrl(data.url)) {
        res.status(502).json({
          error:
            data.error?.message ||
            "Stripe to'lov sahifasini yaratib bo'lmadi.",
        });
        return;
      }
      res.json({
        checkoutUrl: data.url,
        provider: "stripe",
        orderId,
        amountUzs,
        tokens: tokensNum,
      });
      return;
    }

    if (selectedProvider === "payme") {
      const merchantId = process.env.PAYME_MERCHANT_ID!.trim();
      const amountTiyin = amountUzs * 100;
      const returnUrl = `${baseUrl}/?payment=pending&provider=payme`;
      const rawParams = `m=${merchantId};ac.order_id=${orderId};ac.user_id=${safeUserId};a=${amountTiyin};c=${returnUrl}`;
      const encoded = Buffer.from(rawParams, "utf8").toString("base64");
      res.json({
        checkoutUrl: `https://checkout.paycom.uz/${encoded}`,
        provider: "payme",
        orderId,
        amountUzs,
        tokens: tokensNum,
      });
      return;
    }

    // Click redirect checkout
    const serviceId = process.env.CLICK_SERVICE_ID!.trim();
    const merchantId = process.env.CLICK_MERCHANT_ID!.trim();
    const clickParams = new URLSearchParams({
      service_id: serviceId,
      merchant_id: merchantId,
      amount: String(amountUzs),
      transaction_param: orderId,
      return_url: `${baseUrl}/?payment=pending&provider=click`,
    });
    res.json({
      checkoutUrl: `https://my.click.uz/services/pay?${clickParams.toString()}`,
      provider: "click",
      orderId,
      amountUzs,
      tokens: tokensNum,
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "To'lov sessiyasini yaratishda xatolik.";
    res.status(502).json({ error: message.slice(0, 240) });
  }
});

// 12. Vector Design / Logo / Poster Studio (included models, exports crisp SVG + PNG)
app.post("/api/design", async (req: Request, res: Response) => {
  const { prompt, style = "modern", aspectRatio = "1:1", palette = "blue", language } = req.body ?? {};
  const promptText = typeof prompt === "string" ? prompt.trim() : "";
  if (!promptText) {
    res.status(400).json({ error: "Dizayn yoki rasm tavsifini kiriting." });
    return;
  }

  const dimensions: Record<string, { w: number; h: number }> = {
    "1:1": { w: 1024, h: 1024 },
    "16:9": { w: 1280, h: 720 },
    "9:16": { w: 720, h: 1280 },
    "4:3": { w: 1024, h: 768 },
  };
  const dim = dimensions[String(aspectRatio)] || dimensions["1:1"];

  try {
    const interaction = (await createFastInteraction(
      {
        model: "gemini-3.5-flash-lite",
        input: `Design request: ${promptText}\nStyle: ${String(style)}\nColor palette: ${String(palette)}\nCanvas: viewBox="0 0 ${dim.w} ${dim.h}" width="${dim.w}" height="${dim.h}".`,
        system_instruction: [
          "You are AeroX Visual Design Studio, a world-class vector illustrator, logo designer, and poster artist.",
          `Return ONLY valid standalone SVG markup starting with <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${dim.w} ${dim.h}" width="${dim.w}" height="${dim.h}"> and ending with </svg>.`,
          "Craft rich, layered, magazine-grade vector artwork using <defs>, linear/radial gradients, soft shadows, crisp geometric composition, clean typography (system sans-serif), balanced whitespace, and depth.",
          "Do NOT include <script>, external href/images, or markdown code fences or commentary outside the SVG.",
          languageInstruction(language),
        ].join(" "),
        generation_config: { thinking_level: "minimal" },
        store: false,
      },
      25000
    )) as { output_text?: string };

    let raw = String(interaction.output_text || "").trim();
    raw = raw.replace(/^```(?:svg|xml|html)?\s*/i, "").replace(/```\s*$/, "").trim();
    const start = raw.indexOf("<svg");
    const end = raw.lastIndexOf("</svg>");
    if (start === -1 || end === -1) {
      res.status(502).json({ error: "SVG dizayn yaratib bo'lmadi. Qayta urinib ko'ring." });
      return;
    }
    let svg = raw.slice(start, end + 6);
    // Sanitize: strip scripts, event handlers, and foreignObject
    svg = svg
      .replace(/<script[\s\S]*?<\/script>/gi, "")
      .replace(/<foreignObject[\s\S]*?<\/foreignObject>/gi, "")
      .replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, "")
      .replace(/(?:xlink:)?href\s*=\s*["']\s*(?:javascript:|https?:|\/\/)[^"']*["']/gi, "");

    res.json({ svg, width: dim.w, height: dim.h, aspectRatio: String(aspectRatio) });
  } catch (err) {
    const info = extractErrorInfo(err);
    res.status(info.status).json({ error: info.message });
  }
});

// 13. Optional Telegram Bot Webhook (configured server-side via TELEGRAM_BOT_TOKEN env var)
app.get("/api/telegram/status", (_req: Request, res: Response) => {
  res.json({ configured: Boolean(process.env.TELEGRAM_BOT_TOKEN) });
});

app.post("/api/telegram/webhook", async (req: Request, res: Response) => {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!token) {
    res.status(503).json({ error: "TELEGRAM_BOT_TOKEN sozlanmagan." });
    return;
  }
  const secret = process.env.TELEGRAM_WEBHOOK_SECRET;
  if (secret && req.headers["x-telegram-bot-api-secret-token"] !== secret) {
    res.status(401).json({ error: "Noto'g'ri webhook token." });
    return;
  }

  // Acknowledge Telegram promptly
  const update = req.body ?? {};
  const msg = update.message;
  const chatId = msg?.chat?.id;
  const text = typeof msg?.text === "string" ? msg.text.trim() : "";

  if (!chatId || !text) {
    res.json({ ok: true });
    return;
  }

  try {
    let replyText = "";
    if (text === "/start") {
      replyText = "Salom! Men AeroX — zamonaviy sun'iy intellekt yordamchiman. Savolingizni yozing!";
    } else {
      const directMath = isMathHeavyQuery(text) ? detectDirectMathResult(text) : null;
      const interaction = (await createFastInteraction(
        {
          model: "gemini-3.5-flash-lite",
          input: text,
          system_instruction: [
            "You are AeroX Telegram Bot. Give concise, helpful, accurate answers in Uzbek unless asked otherwise.",
            "If specifically asked who created you, reply: 'Meni AeroX jamoasi yaratgan.'",
            directMath?.ok ? `Exact verified math result: ${directMath.expression} = ${directMath.result}` : "",
          ]
            .filter(Boolean)
            .join(" "),
          generation_config: { thinking_level: "minimal" },
          store: false,
        },
        15000
      )) as { output_text?: string };
      replyText =
        interaction.output_text?.trim() ||
        (directMath?.ok ? `${directMath.expression} = ${directMath.result}` : "Javob olinmadi.");
    }

    await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: chatId,
        text: replyText.slice(0, 4000),
      }),
    });
    res.json({ ok: true });
  } catch (err) {
    console.error("Telegram webhook error:", err);
    res.status(500).json({ ok: false });
  }
});

app.all("/api/*", (req: Request, res: Response) => {
  res.status(404).json({ error: `API yo'li topilmadi: ${req.path}` });
});

async function startServer() {
  const isProd = process.env.NODE_ENV === "production";

  if (!isProd) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, "dist");
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get("*", (_req, res) => {
        res.sendFile(path.join(distDir, "index.html"));
      });
    }
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`AeroX server listening on http://localhost:${PORT}`);
  });
}

if (!process.env.VERCEL) {
  startServer().catch((err) => {
    console.error("Failed to start AeroX server:", err);
    process.exit(1);
  });
}

export default app;
