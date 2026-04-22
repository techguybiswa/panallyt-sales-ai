"use client";

import { useState } from "react";
import { useConversation } from "@elevenlabs/react";
import type { MessagePayload } from "@elevenlabs/types";

const AGENT_IDS = {
  en: "agent_1501kpq6a845f45ts310xnv7vsvg",
  ja: "agent_2901kpr7bxw9eyzr309cwwgp4dde",
} as const;

type Language = keyof typeof AGENT_IDS;

type PersonaKey = "understands" | "does_not_understand" | "build_vs_buy" | "not_a_priority";

const PERSONAS: Record<PersonaKey, { label: string; description: string; emoji: string }> = {
  understands: {
    emoji: "✅",
    label: "Understands people analytics",
    description: "Already bought into the concept — will challenge on ROI, implementation, and fit",
  },
  does_not_understand: {
    emoji: "❓",
    label: "Doesn't understand people analytics",
    description: "Sceptical about what it even is — needs education before any pitch lands",
  },
  build_vs_buy: {
    emoji: "🏗️",
    label: "Considering building in-house",
    description: "Has an engineering team and thinks they can build it — confused about buy vs. build",
  },
  not_a_priority: {
    emoji: "🚫",
    label: "Not a priority right now",
    description: "Budget frozen, other fires burning — HR tech investment is on the back burner",
  },
};

interface Research {
  company_name: string;
  industry: string;
  employee_count: string;
  headquarters: string;
  year_founded: string;
  public_private: string;
  existing_hr_tech: string;
  likely_hr_pain_points: string[];
  summary: string;
}

type TranscriptMessage = Pick<MessagePayload, "source" | "message">;

interface DimensionScore {
  score: number;
  rationale: string;
  tip: string;
}

interface Scorecard {
  scores: Record<string, DimensionScore>;
  overall_score: number;
  top_strength: string;
  top_weakness: string;
  call_summary: string;
  verdict: "leaning_to_buy" | "not_leaning_to_buy";
  verdict_reasoning: string;
}

const DIMENSION_LABELS: Record<string, string> = {
  discovery_depth: "Discovery Depth",
  research_utilisation: "Research Utilisation",
  pain_point_articulation: "Pain Point Articulation",
  value_proposition_clarity: "Value Proposition Clarity",
  cultural_rapport_intelligence: "Cultural & Rapport Intelligence",
  objection_handling: "Objection Handling",
  listening_adaptability: "Listening & Adaptability",
  next_steps_momentum: "Next Steps & Momentum",
};

function ScoreBar({ score }: { score: number }) {
  const pct = (score / 10) * 100;
  const color = score >= 7 ? "bg-emerald-500" : score >= 5 ? "bg-yellow-500" : "bg-red-500";
  return (
    <div className="flex items-center gap-3">
      <div className="flex-1 h-2 bg-gray-700 rounded-full overflow-hidden">
        <div className={`h-full rounded-full ${color}`} style={{ width: `${pct}%` }} />
      </div>
      <span className="text-sm font-semibold w-8 text-right">{score}/10</span>
    </div>
  );
}

export default function Home() {
  const [url, setUrl] = useState("");
  const [language, setLanguage] = useState<Language>("en");
  const [persona, setPersona] = useState<PersonaKey>("understands");
  const [research, setResearch] = useState<Research | null>(null);
  const [researchLoading, setResearchLoading] = useState(false);
  const [researchError, setResearchError] = useState<string | null>(null);
  const [transcript, setTranscript] = useState<TranscriptMessage[]>([]);
  const [scorecard, setScorecard] = useState<Scorecard | null>(null);
  const [scorecardLoading, setScorecardLoading] = useState(false);

  const conversation = useConversation({
    onConnect: () => console.log("Connected to Sato-san"),
    onDisconnect: () => console.log("Call ended"),
    onMessage: (msg: MessagePayload) => {
      setTranscript((prev) => [...prev, { source: msg.source, message: msg.message }]);
    },
    onError: (err: unknown) => console.error("ElevenLabs error:", err),
  });

  const isConnected = conversation.status === "connected";

  const doResearch = async () => {
    if (!url.trim()) return;
    setResearchLoading(true);
    setResearch(null);
    setResearchError(null);
    setTranscript([]);
    setScorecard(null);
    try {
      const res = await fetch("/api/research", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url, language }),
      });
      if (!res.ok) {
        const { error } = await res.json();
        throw new Error(error ?? "Research failed");
      }
      setResearch(await res.json());
    } catch (e) {
      setResearchError((e as Error).message);
    }
    setResearchLoading(false);
  };

  const startCall = async () => {
    if (!research) return;
    await navigator.mediaDevices.getUserMedia({ audio: true });

    const vars = {
      company_name: research.company_name,
      industry: research.industry,
      employee_count: research.employee_count,
      research_summary: research.summary,
      sato_persona: persona,
    };
    console.log("[11labs] startSession agentId:", AGENT_IDS[language]);
    console.log("[11labs] dynamicVariables:", vars);

    await conversation.startSession({
      agentId: AGENT_IDS[language],
      dynamicVariables: vars,
    });
  };

  const endCall = async () => {
    await conversation.endSession();
    if (!transcript.length || !research) return;
    setScorecardLoading(true);
    try {
      const res = await fetch("/api/score", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ transcript, company_name: research.company_name }),
      });
      setScorecard(await res.json());
    } catch (e) {
      console.error("Scoring failed", e);
    }
    setScorecardLoading(false);
  };

  return (
    <main className="min-h-screen bg-gray-950 text-gray-100">
      <div className="max-w-3xl mx-auto px-6 py-10 space-y-10">

        {/* Header */}
        <div className="flex items-start justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">Panalyt Sales Roleplay</h1>
            <p className="text-gray-400 mt-1 text-sm">
              Research a company, then pitch Panalyt to Sato-san (Japanese CHRO). Get scored.
            </p>
          </div>
          <div className="flex flex-col items-end gap-1 shrink-0">
            <label className="text-xs font-semibold uppercase tracking-widest text-gray-500">
              Call Language
            </label>
            <select
              value={language}
              onChange={(e) => setLanguage(e.target.value as Language)}
              disabled={isConnected}
              className="bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:opacity-50"
            >
              <option value="en">🇬🇧 English</option>
              <option value="ja">🇯🇵 Japanese</option>
            </select>
          </div>
        </div>

        {/* Step 1 — Research */}
        <section className="space-y-4">
          <h2 className="text-xs font-semibold uppercase tracking-widest text-gray-500">Step 1 — Company Research</h2>
          <div className="flex gap-3">
            <input
              type="text"
              placeholder="https://www.rakuten.com"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && !researchLoading && !isConnected && doResearch()}
              disabled={researchLoading || isConnected}
              className="flex-1 bg-gray-800 border border-gray-700 rounded-lg px-4 py-2.5 text-sm placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:opacity-50"
            />
            <button
              onClick={doResearch}
              disabled={!url.trim() || researchLoading || isConnected}
              className="px-5 py-2.5 bg-blue-600 hover:bg-blue-500 disabled:bg-gray-700 disabled:text-gray-500 rounded-lg text-sm font-medium transition-colors"
            >
              {researchLoading ? "Researching…" : "Research"}
            </button>
          </div>

          {researchLoading && (
            <div className="flex items-center gap-2 text-sm text-gray-400">
              <span className="inline-block w-4 h-4 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
              Searching the web and building your brief…
            </div>
          )}

          {researchError && (
            <div className="bg-red-950 border border-red-800 rounded-lg px-4 py-3 text-sm text-red-300">
              {researchError}
            </div>
          )}

          {research && (
            <div className="bg-gray-900 border border-gray-800 rounded-xl p-6 space-y-4">
              <div>
                <h3 className="text-xl font-semibold">{research.company_name}</h3>
                <p className="text-gray-400 text-sm mt-0.5">
                  {research.industry} · {research.employee_count} employees · {research.headquarters}
                </p>
                <p className="text-gray-500 text-xs mt-0.5">
                  Founded {research.year_founded} · {research.public_private}
                </p>
              </div>

              <div>
                <p className="text-xs font-semibold uppercase tracking-widest text-gray-500 mb-1">Likely HR Pain Points</p>
                <ul className="space-y-1">
                  {research.likely_hr_pain_points.map((p, i) => (
                    <li key={i} className="text-sm text-gray-300 flex gap-2">
                      <span className="text-yellow-500 mt-0.5">•</span>{p}
                    </li>
                  ))}
                </ul>
              </div>

              <div>
                <p className="text-xs font-semibold uppercase tracking-widest text-gray-500 mb-1">Existing HR Tech</p>
                <p className="text-sm text-gray-300">{research.existing_hr_tech}</p>
              </div>

              <details>
                <summary className="text-xs font-semibold uppercase tracking-widest text-gray-500 cursor-pointer hover:text-gray-300">
                  Full Brief
                </summary>
                <pre className="mt-3 text-sm text-gray-300 whitespace-pre-wrap leading-relaxed">
                  {research.summary}
                </pre>
              </details>
            </div>
          )}
        </section>

        {/* Step 2 — Voice Call */}
        {research && (
          <section className="space-y-4">
            <h2 className="text-xs font-semibold uppercase tracking-widest text-gray-500">Step 2 — Call with Sato-san</h2>

            {/* Persona selector */}
            {!isConnected && (
              <div className="space-y-2">
                <p className="text-xs font-semibold uppercase tracking-widest text-gray-500">Sato-san&apos;s Mindset</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {(Object.entries(PERSONAS) as [PersonaKey, typeof PERSONAS[PersonaKey]][]).map(([key, p]) => (
                    <button
                      key={key}
                      onClick={() => setPersona(key)}
                      className={`text-left px-4 py-3 rounded-xl border text-sm transition-colors ${
                        persona === key
                          ? "border-blue-500 bg-blue-950 text-white"
                          : "border-gray-700 bg-gray-900 text-gray-400 hover:border-gray-500"
                      }`}
                    >
                      <span className="mr-2">{p.emoji}</span>
                      <span className="font-medium text-gray-200">{p.label}</span>
                      <p className="text-xs text-gray-500 mt-1 ml-6">{p.description}</p>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {!isConnected ? (
              <button
                onClick={startCall}
                className="flex items-center gap-2 px-6 py-3 bg-emerald-600 hover:bg-emerald-500 rounded-xl text-sm font-semibold transition-colors"
              >
                <span>🎙</span> Start Call
              </button>
            ) : (
              <div className="space-y-3">
                <div className="flex items-center gap-4">
                  <button
                    onClick={endCall}
                    className="flex items-center gap-2 px-6 py-3 bg-red-600 hover:bg-red-500 rounded-xl text-sm font-semibold transition-colors"
                  >
                    <span>⏹</span> End Call & Score
                  </button>
                  <span className="text-sm text-gray-400">
                    {conversation.isSpeaking ? "🔊 Sato-san is speaking…" : "🎤 Your turn"}
                  </span>
                </div>
              </div>
            )}

            {transcript.length > 0 && (
              <div className="bg-gray-900 border border-gray-800 rounded-xl overflow-hidden">
                <p className="text-xs font-semibold uppercase tracking-widest text-gray-500 px-4 py-3 border-b border-gray-800">
                  Live Transcript
                </p>
                <div className="max-h-72 overflow-y-auto px-4 py-3 space-y-2">
                  {transcript.map((msg, i) => (
                    <div key={i} className="text-sm">
                      <span className={`font-semibold ${msg.source === "ai" ? "text-blue-400" : "text-emerald-400"}`}>
                        {msg.source === "ai" ? "Sato-san" : "You"}:
                      </span>{" "}
                      <span className="text-gray-300">{msg.message}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </section>
        )}

        {/* Step 3 — Scorecard */}
        {(scorecardLoading || scorecard) && (
          <section className="space-y-4">
            <h2 className="text-xs font-semibold uppercase tracking-widest text-gray-500">Step 3 — Scorecard</h2>

            {scorecardLoading && (
              <div className="flex items-center gap-2 text-sm text-gray-400">
                <span className="inline-block w-4 h-4 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
                Analysing your call…
              </div>
            )}

            {scorecard && (
              <div className="space-y-6">

                {/* Verdict */}
                <div className={`rounded-xl p-6 border ${
                  scorecard.verdict === "leaning_to_buy"
                    ? "bg-emerald-950 border-emerald-700"
                    : "bg-red-950 border-red-700"
                }`}>
                  <div className="flex items-center gap-3 mb-3">
                    <span className="text-3xl">
                      {scorecard.verdict === "leaning_to_buy" ? "🟢" : "🔴"}
                    </span>
                    <h3 className={`text-xl font-bold ${
                      scorecard.verdict === "leaning_to_buy" ? "text-emerald-300" : "text-red-300"
                    }`}>
                      {scorecard.verdict === "leaning_to_buy"
                        ? "Sato-san is leaning to buy"
                        : "Sato-san is not leaning to buy"}
                    </h3>
                  </div>
                  <p className="text-sm text-gray-300 leading-relaxed">{scorecard.verdict_reasoning}</p>
                </div>

                {/* Overall */}
                <div className="bg-gray-900 border border-gray-800 rounded-xl p-6">
                  <div className="flex items-center justify-between mb-3">
                    <h3 className="text-lg font-semibold">Overall Score</h3>
                    <span className={`text-3xl font-bold ${scorecard.overall_score >= 7 ? "text-emerald-400" : scorecard.overall_score >= 5 ? "text-yellow-400" : "text-red-400"}`}>
                      {scorecard.overall_score.toFixed(1)}<span className="text-base text-gray-500">/10</span>
                    </span>
                  </div>
                  <p className="text-sm text-gray-300 leading-relaxed">{scorecard.call_summary}</p>
                  <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="bg-emerald-950 border border-emerald-900 rounded-lg px-4 py-3">
                      <p className="text-xs text-emerald-400 font-semibold uppercase tracking-wide mb-1">Top Strength</p>
                      <p className="text-sm text-gray-200">{scorecard.top_strength}</p>
                    </div>
                    <div className="bg-red-950 border border-red-900 rounded-lg px-4 py-3">
                      <p className="text-xs text-red-400 font-semibold uppercase tracking-wide mb-1">Top Weakness</p>
                      <p className="text-sm text-gray-200">{scorecard.top_weakness}</p>
                    </div>
                  </div>
                </div>

                {/* Dimension breakdown */}
                <div className="bg-gray-900 border border-gray-800 rounded-xl p-6 space-y-5">
                  <h3 className="text-base font-semibold">Dimension Breakdown</h3>
                  {Object.entries(scorecard.scores).map(([key, dim]) => (
                    <div key={key} className="space-y-1.5">
                      <div className="flex items-center justify-between">
                        <p className="text-sm font-medium text-gray-200">{DIMENSION_LABELS[key] ?? key}</p>
                      </div>
                      <ScoreBar score={dim.score} />
                      <p className="text-xs text-gray-400">{dim.rationale}</p>
                      <p className="text-xs text-blue-400 italic">Tip: {dim.tip}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </section>
        )}

      </div>
    </main>
  );
}
