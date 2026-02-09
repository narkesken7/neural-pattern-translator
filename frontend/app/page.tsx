"use client";
import ArchitectureDiagram from "./components/ArchitectureDiagram";
import { useState, useEffect } from "react";
import BrainTopomap from "./components/BrainTopomap";
import ComparisonMode from "./components/ComparisonMode";
import UploadPanel from "./components/UploadPanel";
import StreamingNarrative from "./components/StreamingNarrative";
import LiveEEGMonitor from "./components/LiveEEGMonitor";
// Types
interface Hypothesis {
  rank: number;
  hypothesis: string;
  reasoning: string;
  supporting_evidence: string[];
  confidence_level: string;
  alternative_explanations: string[];
}

interface Pattern {
  pattern_name: string;
  description: string;
  supporting_features: string[];
  confidence: string;
}

interface StructuredAnalysis {
  detected_patterns: Pattern[];
  cognitive_hypotheses: Hypothesis[];
  rejected_interpretations: {
    interpretation: string;
    reason_rejected: string;
  }[];
  uncertainty_statement: string;
  what_this_is_not: string;
  methodology_note: string;
}

interface ReasoningItem {
  id: string;
  title: string;
  description: string;
  task_context: string;
  structured_analysis: StructuredAnalysis;
  narrative: string;
}

interface ExampleItem {
  id: string;
  title: string;
  description: string;
}

function confidenceBadge(level: string) {
  const colors: Record<string, string> = {
    high: "bg-emerald-500/15 text-emerald-400 border-emerald-500/25",
    medium: "bg-amber-500/15 text-amber-400 border-amber-500/25",
    low: "bg-red-500/15 text-red-400 border-red-500/25",
  };
  return colors[level] || colors.medium;
}

const STAGES = {
  IDLE: 0,
  LOADING_PLOTS: 1,
  REASONING: 2,
  PATTERNS: 3,
  HYPOTHESES: 4,
  NARRATIVE: 5,
  COMPLETE: 6,
};

// Subtle animated pulse for the reasoning indicator
function ReasoningPulse() {
  return (
    <div className="flex items-center gap-3 mb-8">
      <div className="relative w-5 h-5">
        <div className="absolute inset-0 rounded-full bg-cyan-500/30 animate-ping" />
        <div className="absolute inset-1 rounded-full bg-cyan-500" />
      </div>
      <span className="text-sm text-gray-400 font-mono">
        Interpreting neural features...
      </span>
    </div>
  );
}

export default function Home() {
  const [examples, setExamples] = useState<ExampleItem[]>([]);
  const [reasoning, setReasoning] = useState<ReasoningItem[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [stage, setStage] = useState(STAGES.IDLE);
  const [visibleHypotheses, setVisibleHypotheses] = useState(0);
  const [showMethodology, setShowMethodology] = useState(false);
  const [streamingText, setStreamingText] = useState("");
  const [isStreaming, setIsStreaming] = useState(false);
  const [uploadResult, setUploadResult] = useState<any>(null);
  const [uploadProcessing, setUploadProcessing] = useState(false);

  async function handleUploadFeatures(features: any, context: string) {
    setUploadProcessing(true);
    setUploadResult(null);

    try {
      const res = await fetch("/api/reason", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          example: {
            title: "User-Uploaded EEG Recording",
            description: "Custom EEG data uploaded for analysis",
            task_context: context,
            features: features,
          },
        }),
      });
      const data = await res.json();

      if (data.error) {
        console.error("Reasoning failed:", data.error);
        setUploadProcessing(false);
        return;
      }

      setUploadResult({
        features,
        structured_analysis: data.structured_analysis,
        narrative: data.narrative,
        live: true,
      });
    } catch (err) {
      console.error("Upload reasoning failed:", err);
    }
    setUploadProcessing(false);
  }
  const [fullExamples, setFullExamples] = useState<any[]>([]);

  useEffect(() => {
    fetch("/examples.json")
      .then((r) => r.json())
      .then((data) => {
        setExamples(data);
        setFullExamples(data);
      });
    fetch("/reasoning.json")
      .then((r) => r.json())
      .then(setReasoning);
  }, []);

  useEffect(() => {
    if (stage === STAGES.IDLE) return;
    const timers: NodeJS.Timeout[] = [];

    if (stage === STAGES.LOADING_PLOTS) {
      timers.push(setTimeout(() => setStage(STAGES.REASONING), 800));
    }
    if (stage === STAGES.REASONING) {
      timers.push(setTimeout(() => setStage(STAGES.PATTERNS), 1800));
    }
    if (stage === STAGES.PATTERNS) {
      timers.push(setTimeout(() => setStage(STAGES.HYPOTHESES), 1000));
    }
    if (stage === STAGES.HYPOTHESES) {
      const current = reasoning.find((r) => r.id === selected);
      const total =
        current?.structured_analysis?.cognitive_hypotheses?.length || 2;
      for (let i = 0; i < total; i++) {
        timers.push(
          setTimeout(() => setVisibleHypotheses(i + 1), 500 * (i + 1))
        );
      }
      timers.push(
        setTimeout(() => setStage(STAGES.NARRATIVE), 500 * total + 400)
      );
    }
    if (stage === STAGES.NARRATIVE) {
      timers.push(setTimeout(() => setStage(STAGES.COMPLETE), 600));
    }

    return () => timers.forEach(clearTimeout);
  }, [stage, selected, reasoning]);

  function handleSelect(id: string) {
    setSelected(id);
    setStage(STAGES.LOADING_PLOTS);
    setVisibleHypotheses(0);
    setShowMethodology(false);
  }

  function handleBack() {
    setSelected(null);
    setStage(STAGES.IDLE);
    setVisibleHypotheses(0);
  }
  async function handleLiveReanalyze() {
    if (!selected) return;
    const allExamples = await fetch("/examples.json").then((r) => r.json());
    const fullExample = allExamples.find((e: any) => e.id === selected);
    if (!fullExample) return;

    setStage(STAGES.LOADING_PLOTS);
    setVisibleHypotheses(0);
    setStreamingText("");
    setIsStreaming(true);

    try {
      setStage(STAGES.REASONING);

      const res = await fetch("/api/reason", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ example: fullExample, stream: true }),
      });

      const reader = res.body?.getReader();
      const decoder = new TextDecoder();
      let narrativeText = "";

      if (reader) {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          const chunk = decoder.decode(value, { stream: true });
          const lines = chunk.split("\n");

          for (const line of lines) {
            if (!line.startsWith("data: ")) continue;
            try {
              const event = JSON.parse(line.slice(6));

              if (event.type === "structured") {
                setReasoning((prev) =>
                  prev.map((r) =>
                    r.id === selected
                      ? { ...r, structured_analysis: event.data }
                      : r
                  )
                );
                setStage(STAGES.PATTERNS);
                setTimeout(() => setStage(STAGES.HYPOTHESES), 800);
                const total = event.data.cognitive_hypotheses?.length || 2;
                for (let i = 0; i < total; i++) {
                  setTimeout(() => setVisibleHypotheses(i + 1), 800 + 400 * (i + 1));
                }
                setTimeout(() => setStage(STAGES.NARRATIVE), 800 + 400 * total + 300);
              }

              if (event.type === "token") {
                narrativeText += event.data;
                setStreamingText(narrativeText);
              }

              if (event.type === "done") {
                setIsStreaming(false);
                setReasoning((prev) =>
                  prev.map((r) =>
                    r.id === selected
                      ? { ...r, narrative: narrativeText }
                      : r
                  )
                );
                setTimeout(() => setStage(STAGES.COMPLETE), 500);
              }
            } catch {
              // skip malformed lines
            }
          }
        }
      }
    } catch (err) {
      console.error("Stream failed:", err);
      setIsStreaming(false);
    }
  }

  const currentReasoning = reasoning.find((r) => r.id === selected);
  const sa = currentReasoning?.structured_analysis;

  const plotMap: Record<string, { src: string; label: string }[]> = {
    auditory: [
      { src: "auditory_erp.png", label: "Event-Related Potential" },
      { src: "auditory_topo.png", label: "Scalp Topography" },
      { src: "auditory_bands.png", label: "Frequency Bands" },
    ],
    visual: [
      { src: "visual_erp.png", label: "Event-Related Potential" },
      { src: "visual_topo.png", label: "Scalp Topography" },
      { src: "visual_bands.png", label: "Frequency Bands" },
    ],
    lateralization: [
      { src: "lat_auditory_erp.png", label: "Auditory ERP" },
      { src: "lat_visual_erp.png", label: "Visual ERP" },
      { src: "lat_auditory_topo.png", label: "Auditory Topography" },
      { src: "lat_visual_topo.png", label: "Visual Topography" },
    ],
  };

  const cardMeta: Record<string, { icon: React.ReactNode; accent: string; border: string }> = {
    auditory: {
      icon: (
        <svg
          className="w-5 h-5"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          strokeWidth={1.5}
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M19.114 5.636a9 9 0 010 12.728M16.463 8.288a5.25 5.25 0 010 7.424M6.75 8.25l4.72-4.72a.75.75 0 011.28.53v15.88a.75.75 0 01-1.28.53l-4.72-4.72H4.51c-.88 0-1.704-.507-1.938-1.354A9.01 9.01 0 012.25 12c0-.83.112-1.633.322-2.396C2.806 8.756 3.63 8.25 4.51 8.25H6.75z"
          />
        </svg>
      ),
      accent: "text-cyan-400",
      border: "hover:border-cyan-500/40",
    },
    visual: {
      icon: (
        <svg
          className="w-5 h-5"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          strokeWidth={1.5}
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M2.036 12.322a1.012 1.012 0 010-.639C3.423 7.51 7.36 4.5 12 4.5c4.638 0 8.573 3.007 9.963 7.178.07.207.07.431 0 .639C20.577 16.49 16.64 19.5 12 19.5c-4.638 0-8.573-3.007-9.963-7.178z"
          />
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"
          />
        </svg>
      ),
      accent: "text-violet-400",
      border: "hover:border-violet-500/40",
    },
    lateralization: {
      icon: (
        <svg
          className="w-5 h-5"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          strokeWidth={1.5}
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M7.5 21L3 16.5m0 0L7.5 12M3 16.5h13.5m0-13.5L21 7.5m0 0L16.5 12M21 7.5H7.5"
          />
        </svg>
      ),
      accent: "text-amber-400",
      border: "hover:border-amber-500/40",
    },
  };

  // ─── LANDING ────────────────────────────────────────────
  if (!selected) {
    return (
      <main className="min-h-screen bg-[#08080f]">
        {/* Hero */}
        <div className="max-w-3xl mx-auto pt-24 pb-20 px-6 text-center">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-gray-800 text-xs text-gray-500 mb-8">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
            Built on Gemini 3
          </div>
          <h1 className="text-4xl md:text-5xl font-semibold tracking-tight text-gray-100 mb-4">
            Neural Pattern Translator
          </h1>
          <p className="text-base text-gray-500 max-w-xl mx-auto leading-relaxed">
            A reasoning interface that interprets EEG signals into structured
            cognitive hypotheses — with evidence, alternatives, and explicit
            uncertainty.
          </p>
        </div>

        {/* Example cards */}
        <div className="max-w-4xl mx-auto px-6 pb-24">
          <p className="text-xs text-gray-600 uppercase tracking-widest mb-6">
            Select an EEG recording to analyze
          </p>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {examples.map((ex) => {
              const meta = cardMeta[ex.id];
              return (
                <button
                  key={ex.id}
                  onClick={() => handleSelect(ex.id)}
                  className={`group bg-[#0c0c16] border border-gray-800/60 rounded-lg p-5 text-left transition-all duration-200 ${meta?.border} hover:bg-[#0e0e1a]`}
                >
                  <div
                    className={`${meta?.accent} mb-3 opacity-60 group-hover:opacity-100 transition-opacity`}
                  >
                    {meta?.icon}
                  </div>
                  <h3 className="text-sm font-medium text-gray-200 mb-1.5">
                    {ex.title}
                  </h3>
                  <p className="text-xs text-gray-600 leading-relaxed">
                    {ex.description}
                  </p>
                </button>
              );
            })}
          </div>
        </div>
        <div className="max-w-4xl mx-auto px-6">
          <ArchitectureDiagram />
        </div>


        {/* Live EEG Monitor */}
        <div className="max-w-4xl mx-auto px-6 py-12">
          <p className="text-[10px] text-gray-600 uppercase tracking-widest mb-6">
            Live Neural Monitor
          </p>
          <p className="text-xs text-gray-500 mb-4">
            Simulated 10-channel EEG stream. Freeze at any moment to let Gemini 3 analyze the captured segment in real time.
          </p>
          <LiveEEGMonitor />
        </div>

        {/* Upload Your Own */}
        <div className="max-w-4xl mx-auto px-6 py-12">
          <p className="text-[10px] text-gray-600 uppercase tracking-widest mb-6">
            Try It Yourself
          </p>
          <UploadPanel
            onFeaturesReady={handleUploadFeatures}
            isProcessing={uploadProcessing}
          />

          {/* Upload Results */}
          {uploadResult && (
            <div className="mt-8 space-y-6">
              <p className="text-[10px] text-gray-600 uppercase tracking-widest">
                Live Analysis Results
              </p>

              {/* Patterns */}
              {uploadResult.structured_analysis?.detected_patterns && (
                <div>
                  <p className="text-[10px] text-gray-700 mb-2">Detected Patterns</p>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {uploadResult.structured_analysis.detected_patterns.map(
                      (p: any, i: number) => (
                        <div
                          key={i}
                          className="bg-[#0c0c16] border border-gray-800/40 rounded-lg p-4"
                        >
                          <div className="flex items-center justify-between mb-2">
                            <span className="text-sm text-gray-200">
                              {p.pattern_name}
                            </span>
                            <span
                              className={`text-[10px] px-2 py-0.5 rounded-full border ${
                                p.confidence === "high"
                                  ? "bg-emerald-500/15 text-emerald-400 border-emerald-500/25"
                                  : p.confidence === "medium"
                                  ? "bg-amber-500/15 text-amber-400 border-amber-500/25"
                                  : "bg-red-500/15 text-red-400 border-red-500/25"
                              }`}
                            >
                              {p.confidence}
                            </span>
                          </div>
                          <p className="text-xs text-gray-500">{p.description}</p>
                        </div>
                      )
                    )}
                  </div>
                </div>
              )}

              {/* Hypotheses */}
              {uploadResult.structured_analysis?.cognitive_hypotheses && (
                <div>
                  <p className="text-[10px] text-gray-700 mb-2">Cognitive Hypotheses</p>
                  <div className="space-y-3">
                    {uploadResult.structured_analysis.cognitive_hypotheses.map(
                      (h: any, i: number) => (
                        <div
                          key={i}
                          className="bg-[#0c0c16] border border-gray-800/40 rounded-lg p-5"
                        >
                          <div className="flex items-start justify-between mb-2">
                            <span className="text-sm font-medium text-gray-100">
                              {h.hypothesis}
                            </span>
                            <span
                              className={`text-[10px] px-2 py-0.5 rounded-full border ml-3 whitespace-nowrap ${
                                h.confidence_level === "high"
                                  ? "bg-emerald-500/15 text-emerald-400 border-emerald-500/25"
                                  : h.confidence_level === "medium"
                                  ? "bg-amber-500/15 text-amber-400 border-amber-500/25"
                                  : "bg-red-500/15 text-red-400 border-red-500/25"
                              }`}
                            >
                              {h.confidence_level}
                            </span>
                          </div>
                          <p className="text-xs text-gray-500">{h.reasoning}</p>
                        </div>
                      )
                    )}
                  </div>
                </div>
              )}

              {/* Narrative */}
              {uploadResult.narrative && (
                <div>
                  <p className="text-[10px] text-gray-700 mb-2">Interpretation</p>
                  <div className="bg-[#0c0c16] border border-gray-800/40 rounded-lg p-6">
                    <p className="text-sm text-gray-400 leading-relaxed whitespace-pre-line">
                      {uploadResult.narrative}
                    </p>
                  </div>
                </div>
              )}

              {/* Uncertainty */}
              {uploadResult.structured_analysis?.uncertainty_statement && (
                <div className="bg-amber-500/[0.03] border border-amber-500/10 rounded-lg p-5">
                  <p className="text-xs text-amber-500/70 font-medium mb-1.5">
                    Limitations & Uncertainty
                  </p>
                  <p className="text-xs text-gray-500">
                    {uploadResult.structured_analysis.uncertainty_statement}
                  </p>
                </div>
              )}

              <div className="flex items-center gap-2 text-[10px] text-gray-700">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                Analyzed live with Gemini 3
              </div>
            </div>
          )}
        </div>
        {/* Comparison Mode */}
        {reasoning.length >= 2 && (
          <div className="max-w-4xl mx-auto px-6 py-12">
            <p className="text-[10px] text-gray-600 uppercase tracking-widest mb-6">
              Compare Reasoning Across Conditions
            </p>
            <div className="bg-[#0c0c16] border border-gray-800/40 rounded-lg p-6">
              <ComparisonMode reasoning={reasoning} />
            </div>
          </div>
        )}
        {/* Footer */}
        <div className="border-t border-gray-800/40 py-8 text-center">
          <div className="flex items-center justify-center gap-6 text-xs text-gray-700">
            <span>MNE-Python signal processing</span>
            <span className="w-1 h-1 rounded-full bg-gray-800" />
            <span>Two-pass Gemini 3 reasoning</span>
            <span className="w-1 h-1 rounded-full bg-gray-800" />
            <span>Real EEG data</span>
          </div>
        </div>
      </main>
    );
  }

  // ─── ANALYSIS VIEW ──────────────────────────────────────
  return (
    <main className="min-h-screen bg-[#08080f]">
      <div className="max-w-5xl mx-auto px-6 py-10">
        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <button
            onClick={handleBack}
            className="text-xs text-gray-600 hover:text-gray-400 transition-colors flex items-center gap-1.5"
          >
            <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 19.5L8.25 12l7.5-7.5" />
            </svg>
            Back
          </button>
          {stage >= STAGES.COMPLETE && (
            <button
              onClick={handleLiveReanalyze}
              className="text-xs px-3 py-1.5 rounded border border-cyan-500/20 text-cyan-500/70 hover:text-cyan-400 hover:border-cyan-500/40 transition-all flex items-center gap-1.5"
            >
              Re-analyze live
            </button>
          )}
        </div>

        <div className="mb-10">
          <div className="flex items-center gap-3 mb-2">
            <span className={cardMeta[selected]?.accent}>
              {cardMeta[selected]?.icon}
            </span>
            <h2 className="text-xl font-semibold text-gray-100">
              {currentReasoning?.title}
            </h2>
          </div>
          <p className="text-sm text-gray-600">
            {currentReasoning?.task_context}
          </p>
        </div>

        {/* Plots */}
        <div
          className={`transition-all duration-500 ${
            stage >= STAGES.LOADING_PLOTS
              ? "opacity-100"
              : "opacity-0 translate-y-3"
          }`}
        >
          <SectionLabel text="Signal Analysis" />
          <div
            className={`grid gap-3 mb-10 ${
              selected === "lateralization"
                ? "grid-cols-1 md:grid-cols-2"
                : "grid-cols-1 md:grid-cols-3"
            }`}
          >
            {plotMap[selected]?.map((plot) => (
              <div
                key={plot.src}
                className="bg-[#0c0c16] rounded-lg border border-gray-800/40 overflow-hidden"
              >
                <img
                  src={`/plots/${plot.src}`}
                  alt={plot.label}
                  className="w-full h-auto"
                />
                <div className="px-3 py-2 border-t border-gray-800/30">
                  <span className="text-xs text-gray-600">{plot.label}</span>
                </div>
              </div>
            ))}
          </div>
          {/* Interactive Brain Map */}
          {(() => {
            const fullEx = fullExamples.find((e: any) => e.id === selected);
            const channels = fullEx?.features?.active_channels || 
              fullEx?.features?.auditory_left?.active_channels || [];
            if (channels.length === 0) return null;
            return (
              <div className="mb-10">
                <SectionLabel text="Active Electrode Regions" />
                <div className="max-w-sm">
                  <BrainTopomap
                    activeChannels={channels}
                    title="Peak activation at stimulus response"
                  />
                </div>
              </div>
            );
          })()}
        </div>

        {/* Reasoning pulse */}
        {stage === STAGES.REASONING && <ReasoningPulse />}

        {/* Detected Patterns */}
        {stage >= STAGES.PATTERNS && sa?.detected_patterns && (
          <div
            className={`mb-10 transition-all duration-500 ${
              stage >= STAGES.PATTERNS
                ? "opacity-100"
                : "opacity-0 translate-y-3"
            }`}
          >
            <SectionLabel text="Detected Patterns" />
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {sa.detected_patterns.map((p, i) => (
                <div
                  key={i}
                  className="bg-[#0c0c16] border border-gray-800/40 rounded-lg p-4"
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-sm font-medium text-gray-200">
                      {p.pattern_name}
                    </span>
                    <span
                      className={`text-[10px] px-2 py-0.5 rounded-full border ${confidenceBadge(
                        p.confidence
                      )}`}
                    >
                      {p.confidence}
                    </span>
                  </div>
                  <p className="text-xs text-gray-500 leading-relaxed">
                    {p.description}
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Hypotheses */}
        {stage >= STAGES.HYPOTHESES && sa?.cognitive_hypotheses && (
          <div className="mb-10">
            <SectionLabel text="Cognitive Hypotheses" />
            <div className="space-y-3">
              {sa.cognitive_hypotheses
                .slice(0, visibleHypotheses)
                .map((h, i) => (
                  <div
                    key={i}
                    className="bg-[#0c0c16] border border-gray-800/40 rounded-lg p-5 transition-all duration-500"
                  >
                    <div className="flex items-start justify-between mb-3">
                      <div className="flex items-baseline gap-2.5">
                        <span className="text-[10px] text-gray-700 font-mono tabular-nums">
                          {String(h.rank).padStart(2, "0")}
                        </span>
                        <span className="text-sm font-medium text-gray-100">
                          {h.hypothesis}
                        </span>
                      </div>
                      <span
                        className={`text-[10px] px-2 py-0.5 rounded-full border ml-4 whitespace-nowrap ${confidenceBadge(
                          h.confidence_level
                        )}`}
                      >
                        {h.confidence_level}
                      </span>
                    </div>
                    <p className="text-xs text-gray-500 leading-relaxed mb-3">
                      {h.reasoning}
                    </p>
                    <div className="flex flex-wrap gap-1.5 mb-3">
                      {h.supporting_evidence.map((e, j) => (
                        <span
                          key={j}
                          className="text-[10px] bg-white/[0.03] text-gray-500 border border-gray-800/50 px-2 py-0.5 rounded"
                        >
                          {e}
                        </span>
                      ))}
                    </div>
                    {h.alternative_explanations.length > 0 && (
                      <details className="group">
                        <summary className="text-[10px] text-gray-700 cursor-pointer hover:text-gray-500 transition-colors">
                          {h.alternative_explanations.length} alternative
                          explanation
                          {h.alternative_explanations.length > 1 ? "s" : ""}
                        </summary>
                        <div className="mt-2 pl-3 border-l border-gray-800/40 space-y-1">
                          {h.alternative_explanations.map((alt, k) => (
                            <p
                              key={k}
                              className="text-[10px] text-gray-600 leading-relaxed"
                            >
                              {alt}
                            </p>
                          ))}
                        </div>
                      </details>
                    )}
                  </div>
                ))}
            </div>
          </div>
        )}


        {/* Narrative */}
        {stage >= STAGES.NARRATIVE && (
            <div
              className={`mb-10 transition-all duration-500 ${
                stage >= STAGES.NARRATIVE
                  ? "opacity-100"
                  : "opacity-0 translate-y-3"
              }`}
            >
              <SectionLabel text="Interpretation" />
              {isStreaming || streamingText ? (
                <StreamingNarrative
                  text={streamingText || currentReasoning?.narrative || ""}
                  isStreaming={isStreaming}
                />
              ) : (
                <div className="bg-[#0c0c16] border border-gray-800/40 rounded-lg p-6">
                  <p className="text-sm text-gray-400 leading-relaxed whitespace-pre-line">
                    {currentReasoning?.narrative}
                  </p>
                </div>
              )}
            </div>
          )}

        {/* Limitations */}
        {stage >= STAGES.COMPLETE && sa && (
          <div className="mb-10 transition-all duration-500 opacity-100 space-y-3">
            {sa.rejected_interpretations?.length > 0 && (
              <div>
                <SectionLabel text="Ruled Out" />
                <div className="space-y-2">
                  {sa.rejected_interpretations.map((r, i) => (
                    <div
                      key={i}
                      className="bg-[#0c0c16] border border-gray-800/40 rounded-lg px-4 py-3 flex items-start gap-3"
                    >
                      <svg
                        className="w-3.5 h-3.5 text-red-500/60 mt-0.5 shrink-0"
                        fill="none"
                        viewBox="0 0 24 24"
                        stroke="currentColor"
                        strokeWidth={2}
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          d="M6 18L18 6M6 6l12 12"
                        />
                      </svg>
                      <div>
                        <span className="text-xs text-gray-400">
                          {r.interpretation}
                        </span>
                        <span className="text-xs text-gray-700 ml-1">
                          — {r.reason_rejected}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="bg-amber-500/[0.03] border border-amber-500/10 rounded-lg p-5">
              <p className="text-xs text-amber-500/70 font-medium mb-1.5">
                Limitations & Uncertainty
              </p>
              <p className="text-xs text-gray-500 leading-relaxed">
                {sa.uncertainty_statement}
              </p>
              {sa.what_this_is_not && (
                <p className="text-[10px] text-gray-700 mt-3">
                  {sa.what_this_is_not}
                </p>
              )}
            </div>

            {sa.methodology_note && (
              <button
                onClick={() => setShowMethodology(!showMethodology)}
                className="text-[10px] text-gray-700 hover:text-gray-500 transition-colors"
              >
                {showMethodology ? "Hide" : "Show"} methodology notes
              </button>
            )}
            {showMethodology && sa.methodology_note && (
              <div className="bg-[#0c0c16] border border-gray-800/40 rounded-lg p-4">
                <p className="text-[10px] text-gray-600 leading-relaxed font-mono">
                  {sa.methodology_note}
                </p>
              </div>
            )}
          </div>
        )}

        {/* Pipeline info */}
        {stage >= STAGES.COMPLETE && (
          <div className="border-t border-gray-800/30 pt-6 mt-12 mb-8">
            <div className="flex flex-wrap gap-x-6 gap-y-2 text-[10px] text-gray-700">
              <span>Signal processing: MNE-Python</span>
              <span>Reasoning: Gemini 3 (two-pass pipeline)</span>
              <span>Pass 1: Structured scientific analysis</span>
              <span>Pass 2: Narrative synthesis</span>
            </div>
          </div>
        )}
      </div>
    </main>
  );
}

function SectionLabel({ text }: { text: string }) {
  return (
    <p className="text-[10px] text-gray-600 uppercase tracking-widest mb-3">
      {text}
    </p>
  );
}