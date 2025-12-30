import { GoogleGenAI } from "@google/genai";
import OpenAI from "openai";
import type { IdeaContent } from "./notion";
import {
  getPRDSystemPrompt,
  getPRDUserPrompt,
  getPrototypeSystemPrompt,
  getPrototypeUserPrompt,
} from "./prompts";

/**
 * Multi AI Provider Support, Could be Open Router or similar
 */



// AI Provider type
type AIProvider = "openai" | "gemini" | "anthropic";

// Get the configured provider from environment
function getProvider(): AIProvider {
  const provider = process.env.AI_PROVIDER?.toLowerCase();
  if (provider === "gemini" || provider === "google") {
    return "gemini";
  }
  if (provider === "claude" || provider === "anthropic") {
    return "anthropic";
  }
  return "openai"; // Default to OpenAI
}

// Initialize clients lazily
let openaiClient: OpenAI | null = null;
let geminiClient: GoogleGenAI | null = null;

function getOpenAI(): OpenAI {
  if (!openaiClient) {
    openaiClient = new OpenAI({
      apiKey: process.env.OPENAI_API_KEY,
    });
  }
  return openaiClient;
}

function getGemini(): GoogleGenAI {
  if (!geminiClient) {
    geminiClient = new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY!,
    });
  }
  return geminiClient;
}

/**
 * Generate text using OpenAI
 */
async function generateWithOpenAI(
  systemPrompt: string,
  userPrompt: string
): Promise<string> {
  const openai = getOpenAI();
  const response = await openai.chat.completions.create({
    model: process.env.OPENAI_MODEL || "gpt-4o",
    messages: [
      { role: "system", content: systemPrompt },
      { role: "user", content: userPrompt },
    ],
    temperature: 0.7,
    max_tokens: 16384, // Maximum for GPT-4o
  });

  return response.choices[0]?.message?.content || "";
}

/**
 * Generate text using Anthropic Claude
 */
async function generateWithAnthropic(
  systemPrompt: string,
  userPrompt: string
): Promise<string> {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    throw new Error("ANTHROPIC_API_KEY is required when AI_PROVIDER is set to 'anthropic'");
  }

  const model = process.env.ANTHROPIC_MODEL || "claude-4.5-opus";
  const response = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-api-key": apiKey,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({
      model,
      max_tokens: 16384,
      temperature: 0.7,
      system: systemPrompt,
      messages: [{ role: "user", content: userPrompt }],
    }),
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(
      `Claude API error: ${response.status} ${response.statusText}${errorText ? ` - ${errorText}` : ""}`
    );
  }

  const data = (await response.json()) as {
    content?: Array<{ type?: string; text?: string }>;
  };

  const textContent = data.content
    ?.map((item) => (item.type === "text" ? item.text || "" : ""))
    .join("")
    .trim();

  if (!textContent) {
    throw new Error("Claude response did not include any text content");
  }

  return textContent;
}

/**
 * Generate text using Google Gemini
 */
async function generateWithGemini(
  systemPrompt: string,
  userPrompt: string
): Promise<string> {
  const gemini = getGemini();
  const model = process.env.GEMINI_MODEL || "gemini-2.0-flash";

  const response = await gemini.models.generateContent({
    model,
    contents: [
      {
        role: "user",
        parts: [{ text: `${systemPrompt}\n\n${userPrompt}` }],
      },
    ],
    config: {
      temperature: 0.7,
      maxOutputTokens: 65536, // Large limit for comprehensive HTML prototypes
    },
  });

  return response.text || "";
}

/**
 * Generate content using the configured AI provider
 */
async function generate(
  systemPrompt: string,
  userPrompt: string
): Promise<string> {
  const provider = getProvider();

  if (provider === "anthropic") {
    return generateWithAnthropic(systemPrompt, userPrompt);
  }

  if (provider === "gemini") {
    return generateWithGemini(systemPrompt, userPrompt);
  }

  return generateWithOpenAI(systemPrompt, userPrompt);
}

/**
 * Generate a PRD from an idea
 */
export async function generatePRD(idea: IdeaContent): Promise<string> {
  const systemPrompt = getPRDSystemPrompt();
  const userPrompt = getPRDUserPrompt({
    title: idea.title,
    description: idea.description,
    body: idea.body,
    targetUser: idea.targetUser,
    category: idea.category,
    priority: idea.priority,
  });

  return generate(systemPrompt, userPrompt);
}

/**
 * Generate an HTML prototype from an idea and PRD
 */
export async function generatePrototype(
  idea: IdeaContent,
  prd: string
): Promise<string> {
  const systemPrompt = getPrototypeSystemPrompt();
  const userPrompt = getPrototypeUserPrompt({
    title: idea.title,
    description: idea.description,
    body: idea.body,
    prd,
  });

  const response = await generate(systemPrompt, userPrompt);

  // Clean up the response - remove markdown code blocks if present
  let html = response.trim();
  if (html.startsWith("```html")) {
    html = html.slice(7);
  } else if (html.startsWith("```")) {
    html = html.slice(3);
  }
  if (html.endsWith("```")) {
    html = html.slice(0, -3);
  }

  return html.trim();
}





