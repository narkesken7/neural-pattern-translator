import { NextRequest, NextResponse } from "next/server";
import { GoogleGenAI } from "@google/genai";

const SYSTEM_PROMPT_PASS1 = `You are a computational neuroscience reasoning engine. You receive extracted EEG features and must produce structured scientific interpretations.

CRITICAL RULES:
- You are NOT making diagnoses
- You are generating plausible cognitive/neural interpretations based on established neuroscience
- You MUST express uncertainty levels honestly
- You MUST provide alternative explanations
- You MUST state what the data does NOT tell us

Respond ONLY with valid JSON matching this exact schema:
{
  "detected_patterns": [
    {
      "pattern_name": "string",
      "description": "string",
      "supporting_features": ["string"],
      "confidence": "high|medium|low"
    }
  ],
  "cognitive_hypotheses": [
    {
      "rank": 1,
      "hypothesis": "string",
      "reasoning": "string",
      "supporting_evidence": ["string"],
      "confidence_level": "high|medium|low",
      "alternative_explanations": ["string"]
    }
  ],
  "rejected_interpretations": [
    {
      "interpretation": "string",
      "reason_rejected": "string"
    }
  ],
  "uncertainty_statement": "string",
  "what_this_is_not": "string",
  "methodology_note": "string"
}`;

const SYSTEM_PROMPT_PASS2 = `You are a neuroscience communicator. You receive a structured scientific analysis of EEG data and must rewrite it as a clear, engaging narrative that a graduate student or interdisciplinary researcher could understand.

Rules:
- Use plain language but don't dumb it down
- Keep scientific accuracy
- Make it feel like a knowledgeable colleague explaining findings
- Include uncertainty naturally ("this likely reflects..." not "this IS...")
- 200-300 words
- No bullet points - write in flowing paragraphs
- End with what questions remain unanswered`;

export async function POST(req: NextRequest) {
  try {
    const { example } = await req.json();
    const apiKey = process.env.GEMINI_API_KEY;

    if (!apiKey) {
      return NextResponse.json(
        { error: "GEMINI_API_KEY not configured" },
        { status: 500 }
      );
    }

    const ai = new GoogleGenAI({ apiKey });

    const USE_PRO = process.env.USE_PRO === "true";
    const model1 = USE_PRO ? "gemini-3-pro-preview" : "gemini-3-flash-preview";
    const model2 = "gemini-3-flash-preview";

    const featuresText = JSON.stringify(example.features, null, 2);

    const pass1Prompt = `Analyze the following EEG features and provide structured scientific reasoning.

EXPERIMENT CONTEXT:
${example.task_context}

CONDITION: ${example.title}
DESCRIPTION: ${example.description}

EXTRACTED FEATURES:
${featuresText}

Produce your structured JSON analysis now.`;

    const pass1Response = await ai.models.generateContent({
      model: model1,
      contents: [{ role: "user", parts: [{ text: pass1Prompt }] }],
      config: {
        systemInstruction: SYSTEM_PROMPT_PASS1,
        temperature: 0.3,
      },
    });

    let pass1Text = pass1Response.text?.trim() || "";
    if (pass1Text.startsWith("```")) {
      pass1Text = pass1Text.split("\n").slice(1).join("\n");
      pass1Text = pass1Text.replace(/```\s*$/, "").trim();
    }

    let structured;
    try {
      structured = JSON.parse(pass1Text);
    } catch {
      return NextResponse.json(
        { error: "Failed to parse Gemini structured output", raw: pass1Text },
        { status: 500 }
      );
    }

    const pass2Prompt = `Here is a structured scientific analysis of EEG data from the following experiment:

EXPERIMENT: ${example.title}
CONTEXT: ${example.task_context}

STRUCTURED ANALYSIS:
${JSON.stringify(structured, null, 2)}

Write a clear, engaging narrative explanation of these findings.`;

    const pass2Response = await ai.models.generateContent({
      model: model2,
      contents: [{ role: "user", parts: [{ text: pass2Prompt }] }],
      config: {
        systemInstruction: SYSTEM_PROMPT_PASS2,
        temperature: 0.6,
      },
    });

    const narrative = pass2Response.text?.trim() || "";

    return NextResponse.json({
      structured_analysis: structured,
      narrative,
      model_used: { pass1: model1, pass2: model2 },
      live: true,
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}