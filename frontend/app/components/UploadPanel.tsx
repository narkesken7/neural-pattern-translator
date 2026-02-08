"use client";
import { useState, useCallback } from "react";

interface UploadPanelProps {
  onFeaturesReady: (features: any, context: string) => void;
  isProcessing: boolean;
}

// Simple EEG feature extractor from CSV data
function extractFeaturesFromCSV(csvText: string) {
  const lines = csvText.trim().split("\n");
  const header = lines[0].split(",").map((h) => h.trim());
  const data: number[][] = [];

  for (let i = 1; i < lines.length; i++) {
    const vals = lines[i].split(",").map((v) => parseFloat(v.trim()));
    if (vals.some(isNaN)) continue;
    data.push(vals);
  }

  if (data.length === 0) throw new Error("No valid data rows found");

  const numChannels = header.length;
  const numSamples = data.length;

  // Compute basic features per channel
  const channelStats = header.map((name, col) => {
    const values = data.map((row) => row[col]);
    const mean = values.reduce((a, b) => a + b, 0) / values.length;
    const variance = values.reduce((a, b) => a + (b - mean) ** 2, 0) / values.length;
    const std = Math.sqrt(variance);
    const max = Math.max(...values);
    const min = Math.min(...values);
    const peakToPeak = max - min;
    const rms = Math.sqrt(values.reduce((a, b) => a + b * b, 0) / values.length);

    // Simple zero-crossing rate (proxy for dominant frequency)
    let zeroCrossings = 0;
    const centered = values.map((v) => v - mean);
    for (let i = 1; i < centered.length; i++) {
      if (centered[i] * centered[i - 1] < 0) zeroCrossings++;
    }
    const zeroCrossingRate = zeroCrossings / values.length;

    return {
      channel: name,
      mean: Math.round(mean * 1000) / 1000,
      std: Math.round(std * 1000) / 1000,
      rms: Math.round(rms * 1000) / 1000,
      peak_to_peak: Math.round(peakToPeak * 1000) / 1000,
      max: Math.round(max * 1000) / 1000,
      min: Math.round(min * 1000) / 1000,
      zero_crossing_rate: Math.round(zeroCrossingRate * 1000) / 1000,
    };
  });

  // Find most active channels (highest RMS)
  const sorted = [...channelStats].sort((a, b) => b.rms - a.rms);
  const activeChannels = sorted.slice(0, 5).map((ch) => ({
    channel: ch.channel,
    amplitude_uV: ch.rms,
  }));

  // Estimate dominant frequency band from zero crossing rates
  const avgZCR = channelStats.reduce((a, b) => a + b.zero_crossing_rate, 0) / channelStats.length;
  let dominantBand = "unknown";
  if (avgZCR < 0.02) dominantBand = "delta (1-4 Hz)";
  else if (avgZCR < 0.04) dominantBand = "theta (4-8 Hz)";
  else if (avgZCR < 0.06) dominantBand = "alpha (8-13 Hz)";
  else if (avgZCR < 0.12) dominantBand = "beta (13-30 Hz)";
  else dominantBand = "gamma (30+ Hz)";

  return {
    source: "user_upload",
    n_channels: numChannels,
    n_samples: numSamples,
    channel_names: header,
    active_channels: activeChannels,
    channel_statistics: channelStats,
    estimated_dominant_band: dominantBand,
    overall_rms: Math.round(
      (channelStats.reduce((a, b) => a + b.rms, 0) / channelStats.length) * 1000
    ) / 1000,
    overall_peak_to_peak: Math.round(
      Math.max(...channelStats.map((c) => c.peak_to_peak)) * 1000
    ) / 1000,
  };
}

export default function UploadPanel({ onFeaturesReady, isProcessing }: UploadPanelProps) {
  const [dragActive, setDragActive] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  const [taskContext, setTaskContext] = useState("");

  const processFile = useCallback(
    (file: File) => {
      setError(null);
      setFileName(file.name);

      const reader = new FileReader();
      reader.onload = (e) => {
        try {
          const text = e.target?.result as string;
          const features = extractFeaturesFromCSV(text);
          const context = taskContext || "EEG recording uploaded by user. Task context not specified.";
          onFeaturesReady(features, context);
        } catch (err: any) {
          setError(err.message || "Failed to parse file");
        }
      };
      reader.readAsText(file);
    },
    [onFeaturesReady, taskContext]
  );

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setDragActive(false);
      const file = e.dataTransfer.files[0];
      if (file) processFile(file);
    },
    [processFile]
  );

  const handleFileInput = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (file) processFile(file);
    },
    [processFile]
  );

  return (
    <div className="bg-[#0c0c16] border border-gray-800/40 rounded-lg p-6">
      <p className="text-sm text-gray-300 mb-1">Analyze your own EEG data</p>
      <p className="text-[10px] text-gray-600 mb-5">
        Upload a CSV file with channels as columns and time samples as rows.
        Values should be in microvolts (µV).
      </p>

      {/* Task context input */}
      <div className="mb-4">
        <label className="text-[10px] text-gray-600 block mb-1.5">
          Experiment context (optional — helps Gemini reason better)
        </label>
        <input
          type="text"
          value={taskContext}
          onChange={(e) => setTaskContext(e.target.value)}
          placeholder="e.g., Subject performed a visual oddball task with target and non-target stimuli"
          className="w-full bg-[#08080f] border border-gray-800/40 rounded px-3 py-2 text-xs text-gray-300 placeholder:text-gray-700 focus:outline-none focus:border-gray-700 transition-colors"
        />
      </div>

      {/* Drop zone */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragActive(true);
        }}
        onDragLeave={() => setDragActive(false)}
        onDrop={handleDrop}
        className={`relative border-2 border-dashed rounded-lg p-8 text-center transition-all cursor-pointer ${
          dragActive
            ? "border-cyan-500/50 bg-cyan-500/5"
            : "border-gray-800/40 hover:border-gray-700/50"
        }`}
      >
        <input
          type="file"
          accept=".csv,.tsv,.txt"
          onChange={handleFileInput}
          className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
        />
        {isProcessing ? (
          <div className="flex items-center justify-center gap-3">
            <div className="relative w-4 h-4">
              <div className="absolute inset-0 rounded-full bg-cyan-500/30 animate-ping" />
              <div className="absolute inset-1 rounded-full bg-cyan-500" />
            </div>
            <span className="text-xs text-gray-400 font-mono">
              Gemini 3 is reasoning over your data...
            </span>
          </div>
        ) : fileName ? (
          <div>
            <p className="text-xs text-cyan-400 mb-1">{fileName}</p>
            <p className="text-[10px] text-gray-600">
              Drop another file to replace
            </p>
          </div>
        ) : (
          <div>
            <svg
              className="w-6 h-6 mx-auto mb-2 text-gray-700"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth={1.5}
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5m-13.5-9L12 3m0 0l4.5 4.5M12 3v13.5"
              />
            </svg>
            <p className="text-xs text-gray-500">
              Drop a CSV file here or click to browse
            </p>
            <p className="text-[10px] text-gray-700 mt-1">
              .csv with channel columns × time rows
            </p>
          </div>
        )}
      </div>

      {error && (
        <p className="text-xs text-red-400 mt-3">{error}</p>
      )}

      {/* Sample format hint */}
      <details className="mt-4">
        <summary className="text-[10px] text-gray-700 cursor-pointer hover:text-gray-500 transition-colors">
          Expected CSV format
        </summary>
        <pre className="mt-2 text-[10px] text-gray-600 bg-[#08080f] rounded p-3 font-mono overflow-x-auto">
{`Fp1,Fp2,F3,F4,C3,C4,P3,P4,O1,O2
2.31,-1.05,0.87,-0.44,1.22,-0.98,0.15,0.67,-1.33,0.89
1.98,-0.77,1.12,-0.33,0.95,-1.11,0.28,0.54,-1.21,0.76
...`}
        </pre>
      </details>
    </div>
  );
}