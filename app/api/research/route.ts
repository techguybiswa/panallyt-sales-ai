import OpenAI from "openai";
import { NextRequest, NextResponse } from "next/server";

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

const RESEARCH_PROMPT = (url: string) => `
You are researching a company for a sales discovery call where the salesperson will be pitching a people analytics platform to the company's CHRO (Chief Human Resources Officer).

Extract a comprehensive company intelligence brief from this URL: ${url}
Also access any related pages you can reach (about, leadership, careers, news, press releases, investor relations).

Focus on signals that a CHRO would care about and that a salesperson would need to have an informed, credible conversation. Specifically:

COMPANY BASICS
- Official company name
- Primary industry and sub-sector
- Approximate employee count (give a range if exact number unavailable)
- Headquarters location (city, country)
- Year founded
- Public/private status, parent company if any

BUSINESS CONTEXT
- Main products, services, or business lines (top 3-5)
- Key markets and geographies served
- Recent strategic moves: acquisitions, divestitures, new market entries, product launches in the past 12-18 months

PEOPLE & HR SIGNALS (most important)
- Recent workforce changes: layoffs, hiring sprees, restructuring announcements
- Leadership changes, especially in HR, People, or executive ranks
- Public statements about workforce strategy, return-to-office, hybrid work, DEI
- Any mentions of HR technology in use (Workday, SAP SuccessFactors, Oracle HCM, BambooHR, local HRIS, etc.)
- Glassdoor or employee review themes if discoverable
- Engineering or talent attrition signals

LIKELY PAIN POINTS
Based on the company's stage, size, recent news, and industry, infer 3-5 specific HR/people analytics challenges they likely face right now. Be specific to this company, not generic. For example, instead of "they need better analytics," say something like "post-acquisition workforce integration data is likely fragmented across legacy systems."

CULTURAL & DECISION-MAKING SIGNALS
- Stated company values or culture markers
- Decision-making style hints (consensus-driven, top-down, data-driven)
- Any signals about how they evaluate vendors (procurement maturity, references they cite, partnerships)

Return ONLY a valid JSON object matching this exact structure — no markdown, no code fences, no preamble:
{
  "company_name": "string",
  "industry": "string",
  "employee_count": "string",
  "headquarters": "string",
  "year_founded": "string",
  "public_private": "string",
  "main_business_lines": ["string"],
  "recent_strategic_moves": ["string"],
  "workforce_signals": ["string"],
  "leadership_changes": ["string"],
  "existing_hr_tech": "string",
  "culture_and_decision_style": "string",
  "likely_hr_pain_points": ["string"],
  "summary_paragraph": "string"
}

Be factual where information is verifiable. Clearly mark inferred or speculative items with phrasing like "likely" or "appears to."
`.trim();

const JAPANESE_INSTRUCTION = `

IMPORTANT: Write all narrative text fields in Japanese. This includes: summary_paragraph, all items in recent_strategic_moves, workforce_signals, leadership_changes, likely_hr_pain_points, culture_and_decision_style, and existing_hr_tech. Keep company_name, headquarters, year_founded, public_private, industry, and employee_count in their original form (proper nouns and factual fields do not need translation).
`.trim();

export async function POST(req: NextRequest) {
  const { url, language } = await req.json();

  if (!url?.trim()) {
    return NextResponse.json({ error: "Company URL is required" }, { status: 400 });
  }

  const prompt = RESEARCH_PROMPT(url) + (language === "ja" ? "\n\n" + JAPANESE_INSTRUCTION : "");

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const response = await (openai as any).responses.create({
    model: "gpt-4.1",
    tools: [{ type: "web_search_preview" }],
    input: prompt,
  });

  const text: string = response.output_text;

  // Strip code fences if the model wraps anyway
  const cleaned = text.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "").trim();
  const data = JSON.parse(cleaned);

  const summary = `
${data.summary_paragraph}

Recent strategic moves:
${(data.recent_strategic_moves as string[]).map((m) => `• ${m}`).join("\n")}

Workforce signals:
${(data.workforce_signals as string[]).map((s) => `• ${s}`).join("\n")}

Existing HR tech: ${data.existing_hr_tech}

Likely HR pain points:
${(data.likely_hr_pain_points as string[]).map((p) => `• ${p}`).join("\n")}
  `.trim();

  return NextResponse.json({
    company_name: data.company_name,
    industry: data.industry,
    employee_count: data.employee_count,
    headquarters: data.headquarters,
    year_founded: data.year_founded,
    public_private: data.public_private,
    existing_hr_tech: data.existing_hr_tech,
    likely_hr_pain_points: data.likely_hr_pain_points,
    summary,
  });
}
