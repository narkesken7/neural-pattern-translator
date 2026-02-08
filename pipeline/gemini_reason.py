"""
Gemini 3 two-pass reasoning pipeline
Pass 1: Structured scientific reasoning
Pass 2: Human-readable narrative
"""
import json
import os
from google import genai

import time

def call_gemini_with_retry(model, contents, config, max_retries=3):
    """Call Gemini with retry on rate limits"""
    for attempt in range(max_retries):
        try:
            response = client.models.generate_content(
                model=model, contents=contents, config=config
            )
            return response
        except Exception as e:
            if '429' in str(e) and attempt < max_retries - 1:
                wait = 15 * (attempt + 1)
                print(f"    ⏳ Rate limited, waiting {wait}s...")
                time.sleep(wait)
            else:
                raise e

# You'll set this as environment variable
API_KEY = os.environ.get('GEMINI_API_KEY', '')

client = genai.Client(api_key=API_KEY)
# Toggle this to True when you enable billing for pro
USE_PRO = False

MODEL_PASS1 = 'gemini-3-pro-preview' if USE_PRO else 'gemini-3-flash-preview'
MODEL_PASS2 = 'gemini-3-flash-preview'

DATA_PATH = os.path.join(os.path.dirname(__file__), '..', 'public_data', 'examples.json')
OUTPUT_PATH = os.path.join(os.path.dirname(__file__), '..', 'public_data', 'reasoning.json')

SYSTEM_PROMPT_PASS1 = """You are a computational neuroscience reasoning engine. You receive extracted EEG features and must produce structured scientific interpretations.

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
}"""

SYSTEM_PROMPT_PASS2 = """You are a neuroscience communicator. You receive a structured scientific analysis of EEG data and must rewrite it as a clear, engaging narrative that a graduate student or interdisciplinary researcher could understand.

Rules:
- Use plain language but don't dumb it down
- Keep scientific accuracy
- Make it feel like a knowledgeable colleague explaining findings
- Include uncertainty naturally ("this likely reflects..." not "this IS...")
- 200-300 words
- No bullet points — write in flowing paragraphs
- End with what questions remain unanswered"""


def pass1_structured_reasoning(example):
    """First Gemini pass: structured scientific reasoning"""

    if 'auditory_left' in (example.get('features') or {}):
        # Lateralization example - has nested features
        features_text = json.dumps(example['features'], indent=2)
    else:
        features_text = json.dumps(example['features'], indent=2)

    user_prompt = f"""Analyze the following EEG features and provide structured scientific reasoning.

EXPERIMENT CONTEXT:
{example['task_context']}

CONDITION: {example['title']}
DESCRIPTION: {example['description']}

EXTRACTED FEATURES:
{features_text}

Produce your structured JSON analysis now."""

    response = call_gemini_with_retry(
        model=MODEL_PASS1,
        contents=[user_prompt],
        config={
            'system_instruction': SYSTEM_PROMPT_PASS1,
            'temperature': 0.3,  # Low temp for scientific accuracy
        }
    )

    # Parse JSON from response
    text = response.text.strip()
    # Remove markdown code fences if present
    if text.startswith('```'):
        text = text.split('\n', 1)[1]
        text = text.rsplit('```', 1)[0]

    return json.loads(text)


def pass2_narrative(example, structured_analysis):
    """Second Gemini pass: human-readable narrative"""

    user_prompt = f"""Here is a structured scientific analysis of EEG data from the following experiment:

EXPERIMENT: {example['title']}
CONTEXT: {example['task_context']}

STRUCTURED ANALYSIS:
{json.dumps(structured_analysis, indent=2)}

Write a clear, engaging narrative explanation of these findings."""

    response = call_gemini_with_retry(
        model=MODEL_PASS2,
        contents=[user_prompt],
        config={
            'system_instruction': SYSTEM_PROMPT_PASS2,
            'temperature': 0.6,  # Slightly more creative for narrative
        }
    )

    return response.text.strip()


def run_reasoning_pipeline():
    """Run both passes for all examples"""

    with open(DATA_PATH) as f:
        examples = json.load(f)

    results = []

    for example in examples:
        print(f"\n🧠 Reasoning about: {example['title']}")

        print("  Pass 1: Structured scientific analysis...")
        try:
            structured = pass1_structured_reasoning(example)
            print("  ✅ Pass 1 complete")
        except Exception as e:
            print(f"  ❌ Pass 1 failed: {e}")
            structured = {"error": str(e)}

        print("  Pass 2: Narrative generation...")
        try:
            narrative = pass2_narrative(example, structured)
            print("  ✅ Pass 2 complete")
        except Exception as e:
            print(f"  ❌ Pass 2 failed: {e}")
            narrative = f"Error generating narrative: {e}"

        results.append({
            'id': example['id'],
            'title': example['title'],
            'description': example['description'],
            'task_context': example['task_context'],
            'structured_analysis': structured,
            'narrative': narrative
        })

    # Save
    with open(OUTPUT_PATH, 'w') as f:
        json.dump(results, f, indent=2)

    print(f"\n✅ Reasoning saved to {OUTPUT_PATH}")
    return results


if __name__ == "__main__":
    if not API_KEY:
        print("❌ Set your API key first:")
        print("   export GEMINI_API_KEY='your-key-here'")
        print("   Get it from: https://aistudio.google.com/apikey")
        exit(1)

    print("=" * 60)
    print("NEURAL PATTERN TRANSLATOR - Gemini Reasoning Pipeline")
    print("=" * 60)

    run_reasoning_pipeline()