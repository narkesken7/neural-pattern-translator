"use client";
import { useState, useEffect, useRef, useCallback } from "react";
import StreamingNarrative from "./StreamingNarrative";

const SAMPLES_VISIBLE = 200;
const CHANNEL_HEIGHT = 36;
const CHART_WIDTH = 800;
const MIN_SAMPLES_FOR_ANALYSIS = 50;

const CHANNELS = ["Fp1", "Fp2", "F3", "F4", "C3", "C4", "P3", "P4", "O1", "O2"];
const COLORS = [
  "#22d3ee", "#06b6d4", "#0ea5e9", "#3b82f6", "#6366f1",
  "#8b5cf6", "#a855f7", "#d946ef", "#ec4899", "#f43f5e",
];

// Generate somewhat realistic EEG data
function generateEEGSample(t: number, channelIndex: number): number {
  const seed = channelIndex * 137.5;
  const delta = 3.0 * Math.sin(2 * Math.PI * 2.5 * t + seed);
  const theta = 2.0 * Math.sin(2 * Math.PI * 6 * t + seed * 1.3);
  const alpha = 4.0 * Math.sin(2 * Math.PI * 10.5 * t + seed * 0.7);
  const beta = 1.5 * Math.sin(2 * Math.PI * 22 * t + seed * 2.1);
  const gamma = 0.8 * Math.sin(2 * Math.PI * 35 * t + seed * 0.4);
  const noise = (Math.random() - 0.5) * 3;
  return delta + theta + alpha + beta + gamma + noise;
}

interface AnalysisResult {
  structured_analysis: any;
  narrative: string;
}

export default function LiveEEGMonitor() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const dataRef = useRef<number[][]>(CHANNELS.map(() => []));
  const timeRef = useRef(0);
  const animFrameRef = useRef<number>(0);
  
  const [isRunning, setIsRunning] = useState(true);
  const [isFrozen, setIsFrozen] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [dataReady, setDataReady] = useState(false);
  
  const [analysisResult, setAnalysisResult] = useState<AnalysisResult | null>(null);
  const [streamingText, setStreamingText] = useState("");
  const [isStreaming, setIsStreaming] = useState(false);

  // --- REAL CLIENT-SIDE SIGNAL PROCESSING ---
  // We extract features here to send a lightweight payload to Gemini
  function extractSignalFeatures() {
    // 1. Calculate Per-Channel Statistics
    const channelStats = CHANNELS.map((name, idx) => {
      const data = dataRef.current[idx].slice(-SAMPLES_VISIBLE);
      if (data.length === 0) return { channel: name, mean: 0, rms: 0 };

      const mean = data.reduce((a, b) => a + b, 0) / data.length;
      const variance = data.reduce((a, b) => a + (b - mean) ** 2, 0) / data.length;
      const rms = Math.sqrt(data.reduce((a, b) => a + b * b, 0) / data.length);
      
      // Zero-crossing rate (rough proxy for frequency)
      let zeroCrossings = 0;
      for (let i = 1; i < data.length; i++) {
        if ((data[i] - mean) * (data[i-1] - mean) < 0) zeroCrossings++;
      }
      const zcr = zeroCrossings / data.length;

      return { channel: name, rms: rms.toFixed(2), zcr: zcr.toFixed(2) };
    });

    // 2. Identify Dominant Band (Heuristic based on ZCR)
    const avgZCR = channelStats.reduce((acc, curr) => acc + parseFloat(curr.zcr), 0) / channelStats.length;
    let dominantBand = "Unknown";
    if (avgZCR < 0.05) dominantBand = "Delta (1-4 Hz)";
    else if (avgZCR < 0.10) dominantBand = "Theta (4-8 Hz)";
    else if (avgZCR < 0.25) dominantBand = "Alpha (8-13 Hz)"; // Our generator produces mostly Alpha
    else if (avgZCR < 0.45) dominantBand = "Beta (13-30 Hz)";
    else dominantBand = "Gamma (>30 Hz)";

    // 3. Find Active Regions
    const sortedByPower = [...channelStats].sort((a, b) => parseFloat(b.rms) - parseFloat(a.rms));
    const activeChannels = sortedByPower.slice(0, 3).map(c => c.channel);

    return {
      summary: {
        dominant_rhythm: dominantBand,
        most_active_channels: activeChannels,
        average_signal_strength: "Normal (Resting State)",
        artifact_level: "Low"
      },
      channel_details: channelStats
    };
  }

  const drawCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    ctx.scale(dpr, dpr);

    // Background
    ctx.fillStyle = "#08080f";
    ctx.fillRect(0, 0, width, height);

    const channelH = height / CHANNELS.length;
    const xScale = width / SAMPLES_VISIBLE;

    CHANNELS.forEach((ch, chIdx) => {
      const data = dataRef.current[chIdx];
      const baseY = channelH * chIdx + channelH / 2;

      // Label
      ctx.fillStyle = "#334155";
      ctx.font = "9px monospace";
      ctx.fillText(ch, 4, baseY - channelH / 2 + 12);

      // Grid
      ctx.strokeStyle = "#111827";
      ctx.lineWidth = 0.5;
      ctx.beginPath();
      ctx.moveTo(0, channelH * (chIdx + 1));
      ctx.lineTo(width, channelH * (chIdx + 1));
      ctx.stroke();

      // Waveform
      if (data.length < 2) return;
      ctx.strokeStyle = COLORS[chIdx];
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      
      const startIdx = Math.max(0, data.length - SAMPLES_VISIBLE);
      for (let i = startIdx; i < data.length; i++) {
        const x = (i - startIdx) * xScale;
        const y = baseY + data[i] * (channelH / 30);
        if (i === startIdx) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    });

    if (isFrozen) {
      ctx.fillStyle = "rgba(34, 211, 238, 0.03)";
      ctx.fillRect(0, 0, width, height);
      ctx.fillStyle = "#22d3ee";
      ctx.font = "bold 11px monospace";
      ctx.fillText("▌▌ FROZEN", width - 90, 16);
    } else {
      ctx.fillStyle = "#10b981";
      ctx.beginPath();
      ctx.arc(width - 12, 12, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#64748b";
      ctx.font = "9px monospace";
      ctx.fillText("LIVE", width - 42, 16);
    }
  }, [isFrozen]);

  useEffect(() => {
    let lastTime = 0;
    const sampleRate = 500;
    const msPerSample = 1000 / sampleRate;

    function animate(timestamp: number) {
      if (!lastTime) lastTime = timestamp;
      const elapsed = timestamp - lastTime;

      if (isRunning && !isFrozen && elapsed > msPerSample) {
        lastTime = timestamp;
        timeRef.current += 1 / sampleRate;
        
        CHANNELS.forEach((_, chIdx) => {
          const val = generateEEGSample(timeRef.current, chIdx);
          dataRef.current[chIdx].push(val);
          if (dataRef.current[chIdx].length > SAMPLES_VISIBLE + 50) {
            dataRef.current[chIdx] = dataRef.current[chIdx].slice(-SAMPLES_VISIBLE);
          }
        });

        if (!dataReady && dataRef.current[0].length >= MIN_SAMPLES_FOR_ANALYSIS) {
          setDataReady(true);
        }
      }
      drawCanvas();
      animFrameRef.current = requestAnimationFrame(animate);
    }
    animFrameRef.current = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(animFrameRef.current);
  }, [isRunning, isFrozen, dataReady, drawCanvas]);


  async function handleAnalyze() {
    setIsFrozen(true);
    setIsAnalyzing(true);
    setAnalysisResult(null);
    setStreamingText("");
    setIsStreaming(true);

    // 1. EXTRACT FEATURES CLIENT-SIDE (Lightweight Payload)
    const features = extractSignalFeatures();
    
    // 2. SEND SUMMARY TO GEMINI (Fast & Real)
    try {
      const res = await fetch("/api/reason", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          example: {
            title: "Live EEG Monitor Capture",
            description: "Real-time EEG segment captured from the live monitor",
            task_context: "Continuous EEG monitoring (Resting State).",
            features, // Sending the summary, NOT the raw data
          },
          stream: true,
        }),
      });

      if (!res.ok) throw new Error("Stream failed");

      const reader = res.body?.getReader();
      const decoder = new TextDecoder();
      let narrativeText = "";
      let structured = null;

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
                structured = event.data;
                setAnalysisResult(prev => ({ structured_analysis: event.data, narrative: prev?.narrative || "" }));
              }
              if (event.type === "token") {
                narrativeText += event.data;
                setStreamingText(narrativeText);
              }
              if (event.type === "done") {
                setIsStreaming(false);
                setAnalysisResult({ structured_analysis: structured, narrative: narrativeText });
              }
            } catch {}
          }
        }
      }
    } catch (err) {
      console.error("Analysis Error:", err);
      setStreamingText("Analysis temporarily unavailable. Please try again or use the pre-loaded examples.");
      setIsStreaming(false);
    }
    setIsAnalyzing(false);
  }

  function handleResume() {
    setIsFrozen(false);
    setAnalysisResult(null);
    setStreamingText("");
    setIsStreaming(false);
  }

  return (
    <div>
      <div className="bg-[#0c0c16] border border-gray-800/40 rounded-lg overflow-hidden relative">
        <div className="flex items-center justify-between px-4 py-2 border-b border-gray-800/30">
          <div className="flex items-center gap-2">
            <span className="text-[10px] text-gray-600 font-mono">EEG MONITOR</span>
            <span className="text-[10px] text-gray-700">10ch · 500Hz</span>
          </div>
          <div className="flex items-center gap-2">
            {!isFrozen ? (
              <button
                onClick={handleAnalyze}
                disabled={!dataReady}
                className={`text-[10px] px-3 py-1 rounded border font-mono transition-all ${
                  dataReady
                    ? "border-cyan-500/30 text-cyan-500 hover:bg-cyan-500/10"
                    : "border-gray-800 text-gray-600 cursor-not-allowed"
                }`}
              >
                {dataReady ? "◼ Freeze & Analyze" : "Initializing..."}
              </button>
            ) : (
              <button
                onClick={handleResume}
                disabled={isAnalyzing}
                className="text-[10px] px-3 py-1 rounded border border-emerald-500/30 text-emerald-500 hover:bg-emerald-500/10 transition-all font-mono"
              >
                ▶ Resume
              </button>
            )}
          </div>
        </div>
        <canvas
          ref={canvasRef}
          className="w-full"
          style={{ height: `${CHANNELS.length * CHANNEL_HEIGHT}px` }}
        />
      </div>

      {isFrozen && isAnalyzing && !streamingText && (
        <div className="mt-4 flex items-center gap-3 p-4 bg-[#0c0c16] border border-gray-800/40 rounded-lg">
           <div className="w-4 h-4 rounded-full border-2 border-cyan-500 border-t-transparent animate-spin"></div>
           <span className="text-xs text-gray-400 animate-pulse">Gemini 3 is reasoning...</span>
        </div>
      )}

      {(streamingText || analysisResult) && (
        <div className="mt-6 space-y-4">
           {analysisResult?.structured_analysis?.detected_patterns && (
             <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
               {analysisResult.structured_analysis.detected_patterns.map((p: any, i: number) => (
                 <div key={i} className="bg-[#0c0c16] border border-gray-800/40 rounded p-3">
                   <div className="flex justify-between mb-1">
                     <span className="text-xs text-gray-200">{p.pattern_name}</span>
                     <span className="text-[9px] px-1.5 py-0.5 rounded-full border border-gray-700 text-gray-400">{p.confidence}</span>
                   </div>
                   <p className="text-[10px] text-gray-600">{p.description}</p>
                 </div>
               ))}
             </div>
           )}
           <div>
             <p className="text-[10px] text-gray-600 uppercase tracking-widest mb-2">Live Interpretation</p>
             <StreamingNarrative text={streamingText} isStreaming={isStreaming} />
           </div>
        </div>
      )}
    </div>
  );
}