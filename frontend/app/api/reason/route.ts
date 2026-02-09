import { NextRequest } from "next/server";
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

Think out loud as you write. Start by noting the most striking finding, then work through the evidence step by step. Express your reasoning process naturally — "Looking at this data, the first thing that stands out is..." or "This is interesting because..."

Rules:
- Use plain language but don't dumb it down
- Keep scientific accuracy
- Make it feel like a knowledgeable colleague thinking through findings live
- Include uncertainty naturally
- 250-350 words
- No bullet points - write in flowing paragraphs
- End with what questions remain unanswered`;

export async function POST(req: NextRequest) {
  try {
    const { example, stream } = await req.json();
    const apiKey = process.env.GEMINI_API_KEY;

    if (!apiKey) {
      return new Response(JSON.stringify({ error: "GEMINI_API_KEY not configured" }), {
        status: 500,
        headers: { "Content-Type": "application/json" },
      });
    }

    const ai = new GoogleGenAI({ apiKey });
    const USE_PRO = process.env.USE_PRO === "true";
    const model1 = USE_PRO ? "gemini-3-pro-preview" : "gemini-3-flash-preview";
    const model2 = "gemini-3-flash-preview";
    const featuresText = JSON.stringify(example.features, null, 2);

    // Pass 1: Structured reasoning (non-streaming, we need valid JSON)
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
      return new Response(
        JSON.stringify({ error: "Failed to parse structured output", raw: pass1Text }),
        { status: 500, headers: { "Content-Type": "application/json" } }
      );
    }

    // If not streaming, return everything at once (backward compatible)
    if (!stream) {
      const pass2Prompt = `Here is a structured scientific analysis of EEG data:

EXPERIMENT: ${example.title}
CONTEXT: ${example.task_context}

STRUCTURED ANALYSIS:
${JSON.stringify(structured, null, 2)}

Think through these findings out loud and write a clear narrative.`;

      const pass2Response = await ai.models.generateContent({
        model: model2,
        contents: [{ role: "user", parts: [{ text: pass2Prompt }] }],
        config: {
          systemInstruction: SYSTEM_PROMPT_PASS2,
          temperature: 0.6,
        },
      });

      return new Response(
        JSON.stringify({
          structured_analysis: structured,
          narrative: pass2Response.text?.trim() || "",
          model_used: { pass1: model1, pass2: model2 },
          live: true,
        }),
        { headers: { "Content-Type": "application/json" } }
      );
    }

    // Streaming mode: stream Pass 2 narrative
    const pass2Prompt = `Here is a structured scientific analysis of EEG data:

EXPERIMENT: ${example.title}
CONTEXT: ${example.task_context}

STRUCTURED ANALYSIS:
${JSON.stringify(structured, null, 2)}

Think through these findings out loud and write a clear narrative.`;

    const streamResponse = await ai.models.generateContentStream({
      model: model2,
      contents: [{ role: "user", parts: [{ text: pass2Prompt }] }],
      config: {
        systemInstruction: SYSTEM_PROMPT_PASS2,
        temperature: 0.6,
      },
    });

    // Create a ReadableStream that sends structured data first, then streams narrative
    const encoder = new TextEncoder();
    const readable = new ReadableStream({
      async start(controller) {
        // First, send the structured analysis as a complete JSON event
        controller.enqueue(
          encoder.encode(`data: ${JSON.stringify({ type: "structured", data: structured })}\n\n`)
        );

        // Then stream the narrative token by token
        try {
          for await (const chunk of streamResponse) {
            const text = chunk.text || "";
            if (text) {
              controller.enqueue(
                encoder.encode(`data: ${JSON.stringify({ type: "token", data: text })}\n\n`)
              );
            }
          }
        } catch (e) {
          // Stream ended
        }

        // Signal completion
        controller.enqueue(
          encoder.encode(`data: ${JSON.stringify({ type: "done" })}\n\n`)
        );
        controller.close();
      },
    });

    return new Response(readable, {
      headers: {
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-cache",
        Connection: "keep-alive",
      },
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return new Response(JSON.stringify({ error: message }), {
      status: 500,
      headers: { "Content-Type": "application/json" },
    });
  }
}