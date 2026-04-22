import OpenAI from "openai";
import { NextRequest, NextResponse } from "next/server";

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

interface TranscriptMessage {
  source: "user" | "ai";
  message: string;
}

export async function POST(req: NextRequest) {
  const { transcript, company_name } = await req.json();

  if (!transcript?.length) {
    return NextResponse.json({ error: "Transcript is required" }, { status: 400 });
  }

  const transcriptText = (transcript as TranscriptMessage[])
    .map((m) => `${m.source === "ai" ? "Sato-san (CHRO)" : "Salesperson"}: ${m.message}`)
    .join("\n");

  const prompt = `
You are an expert B2B sales coach evaluating a discovery call recording. The salesperson was pitching Panalyt (a people analytics platform) to ${company_name}'s CHRO, "Sato-san" — a senior Japanese executive who is formal, data-oriented, and values consensus and trust-building.

Here is the full call transcript:

---
${transcriptText}
---

Score the salesperson on the following 8 dimensions. For each dimension give:
- A score from 1–10
- A one-sentence rationale
- One specific improvement tip

The 8 dimensions:

1. **Discovery Depth** — Did they ask open-ended questions to uncover business context, team structure, and current pain points? Or did they jump straight into pitch mode?

2. **Research Utilisation** — Did they demonstrate knowledge of ${company_name}'s specific context (industry, recent news, HR challenges)? Or did they treat it as a cold call?

3. **Pain Point Articulation** — Did they name and reflect back specific HR pain points relevant to the company, rather than generic problems?

4. **Value Proposition Clarity** — Was the Panalyt pitch crisp, relevant, and tied to the CHRO's likely priorities (retention, workforce planning, HR ROI)?

5. **Cultural & Rapport Intelligence** — Did they adapt their style for a formal Japanese CHRO? (Respectful tone, avoiding hard closing pressure, building trust gradually)

6. **Objection Handling** — When Sato-san pushed back or expressed hesitation, did the salesperson acknowledge it calmly and address it with data or examples?

7. **Listening & Adaptability** — Did the salesperson actually listen and adapt based on what Sato-san said, or just follow a script?

8. **Next Steps & Momentum** — Did the call end with a clear, agreed next action (follow-up, demo, intro to IT/finance)? Or did it trail off vaguely?

Also compute:
- **overall_score**: weighted average (Discovery Depth × 1.5, Research Utilisation × 1.5, Pain Point Articulation × 1.2, Value Prop × 1.2, Cultural Intelligence × 1.2, Objection Handling × 1.0, Listening × 1.0, Next Steps × 1.4) — normalise to 1–10
- **top_strength**: one sentence on the best thing the salesperson did
- **top_weakness**: one sentence on the single most important thing to fix
- **call_summary**: 2–3 sentence plain-English summary of how the call went
- **verdict**: either "leaning_to_buy" or "not_leaning_to_buy" — based on Sato-san's signals during the call (tone softening, asking follow-up questions, requesting next steps, vs. staying cold, deflecting, or raising unresolved blockers)
- **verdict_reasoning**: 2–4 sentences explaining the verdict. Be specific — cite actual moments from the transcript that support the conclusion. If leaning to buy, what tipped it? If not, what was the decisive blocker?

Return ONLY valid JSON, no markdown, no code fences:
{
  "scores": {
    "discovery_depth": { "score": number, "rationale": "string", "tip": "string" },
    "research_utilisation": { "score": number, "rationale": "string", "tip": "string" },
    "pain_point_articulation": { "score": number, "rationale": "string", "tip": "string" },
    "value_proposition_clarity": { "score": number, "rationale": "string", "tip": "string" },
    "cultural_rapport_intelligence": { "score": number, "rationale": "string", "tip": "string" },
    "objection_handling": { "score": number, "rationale": "string", "tip": "string" },
    "listening_adaptability": { "score": number, "rationale": "string", "tip": "string" },
    "next_steps_momentum": { "score": number, "rationale": "string", "tip": "string" }
  },
  "overall_score": number,
  "top_strength": "string",
  "top_weakness": "string",
  "call_summary": "string",
  "verdict": "leaning_to_buy" | "not_leaning_to_buy",
  "verdict_reasoning": "string"
}
`.trim();

  const completion = await openai.chat.completions.create({
    model: "gpt-4.1",
    messages: [{ role: "user", content: prompt }],
    temperature: 0.3,
  });

  const text = completion.choices[0].message.content ?? "";
  const cleaned = text.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "").trim();
  const result = JSON.parse(cleaned);

  return NextResponse.json(result);
}
