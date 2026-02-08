"use client";
import { useState } from "react";

interface ReasoningItem {
  id: string;
  title: string;
  structured_analysis: {
    detected_patterns: { pattern_name: string; confidence: string; description: string }[];
    cognitive_hypotheses: { rank: number; hypothesis: string; confidence_level: string; reasoning: string }[];
    uncertainty_statement: string;
  };
  narrative: string;
}

function confidenceBadge(level: string) {
  const colors: Record<string, string> = {
    high: "bg-emerald-500/15 text-emerald-400 border-emerald-500/25",
    medium: "bg-amber-500/15 text-amber-400 border-amber-500/25",
    low: "bg-red-500/15 text-red-400 border-red-500/25",
  };
  return colors[level] || colors.medium;
}

export default function ComparisonMode({ reasoning }: { reasoning: ReasoningItem[] }) {
  const [left, setLeft] = useState("auditory");
  const [right, setRight] = useState("visual");
  const [tab, setTab] = useState<"patterns" | "hypotheses" | "narrative">("hypotheses");

  const leftData = reasoning.find((r) => r.id === left);
  const rightData = reasoning.find((r) => r.id === right);

  if (!leftData || !rightData) return null;

  const options = reasoning.map((r) => ({ id: r.id, title: r.title }));

  return (
    <div>
      {/* Selectors */}
      <div className="grid grid-cols-2 gap-4 mb-6">
        <div>
          <p className="text-[10px] text-gray-700 mb-2">Left</p>
          <div className="flex gap-2">
            {options.map((o) => (
              <button
                key={o.id}
                onClick={() => setLeft(o.id)}
                className={`text-[10px] px-2.5 py-1 rounded border transition-all ${
                  left === o.id
                    ? "border-cyan-500/40 text-cyan-400 bg-cyan-500/10"
                    : "border-gray-800/40 text-gray-600 hover:text-gray-400"
                }`}
              >
                {o.title.split(" ")[0]}
              </button>
            ))}
          </div>
        </div>
        <div>
          <p className="text-[10px] text-gray-700 mb-2">Right</p>
          <div className="flex gap-2">
            {options.map((o) => (
              <button
                key={o.id}
                onClick={() => setRight(o.id)}
                className={`text-[10px] px-2.5 py-1 rounded border transition-all ${
                  right === o.id
                    ? "border-violet-500/40 text-violet-400 bg-violet-500/10"
                    : "border-gray-800/40 text-gray-600 hover:text-gray-400"
                }`}
              >
                {o.title.split(" ")[0]}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Tab selector */}
      <div className="flex gap-1 mb-6 border-b border-gray-800/30 pb-2">
        {(["patterns", "hypotheses", "narrative"] as const).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`text-[10px] px-3 py-1.5 rounded-t transition-all ${
              tab === t
                ? "text-gray-300 bg-white/[0.03]"
                : "text-gray-700 hover:text-gray-500"
            }`}
          >
            {t.charAt(0).toUpperCase() + t.slice(1)}
          </button>
        ))}
      </div>

      {/* Side by side content */}
      <div className="grid grid-cols-2 gap-4">
        {[leftData, rightData].map((data, idx) => (
          <div key={data.id + idx}>
            <p className={`text-xs font-medium mb-3 ${idx === 0 ? "text-cyan-400/70" : "text-violet-400/70"}`}>
              {data.title}
            </p>

            {tab === "patterns" && (
              <div className="space-y-2">
                {data.structured_analysis.detected_patterns.map((p, i) => (
                  <div key={i} className="bg-[#0c0c16] border border-gray-800/30 rounded p-3">
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-[11px] text-gray-300">{p.pattern_name}</span>
                      <span className={`text-[9px] px-1.5 py-0.5 rounded-full border ${confidenceBadge(p.confidence)}`}>
                        {p.confidence}
                      </span>
                    </div>
                    <p className="text-[10px] text-gray-600 leading-relaxed">{p.description}</p>
                  </div>
                ))}
              </div>
            )}

            {tab === "hypotheses" && (
              <div className="space-y-2">
                {data.structured_analysis.cognitive_hypotheses.map((h, i) => (
                  <div key={i} className="bg-[#0c0c16] border border-gray-800/30 rounded p-3">
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-[11px] text-gray-300">{h.hypothesis}</span>
                      <span className={`text-[9px] px-1.5 py-0.5 rounded-full border ${confidenceBadge(h.confidence_level)}`}>
                        {h.confidence_level}
                      </span>
                    </div>
                    <p className="text-[10px] text-gray-600 leading-relaxed">{h.reasoning}</p>
                  </div>
                ))}
              </div>
            )}

            {tab === "narrative" && (
              <div className="bg-[#0c0c16] border border-gray-800/30 rounded p-4">
                <p className="text-[11px] text-gray-400 leading-relaxed">{data.narrative}</p>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}