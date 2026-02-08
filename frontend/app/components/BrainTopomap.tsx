"use client";
import { useState, useEffect } from "react";

interface ActiveChannel {
  channel: string;
  amplitude_uV: number;
}

interface BrainTopomapProps {
  activeChannels: ActiveChannel[];
  title?: string;
}

// Standard 10-20 electrode positions mapped to SVG coordinates on a head outline
// x, y are percentages within a 200x200 viewBox
const ELECTRODE_POSITIONS: Record<string, { x: number; y: number }> = {
  Fp1: { x: 70, y: 25 }, Fp2: { x: 130, y: 25 }, Fpz: { x: 100, y: 20 },
  AF3: { x: 75, y: 38 }, AF4: { x: 125, y: 38 }, AF7: { x: 55, y: 35 }, AF8: { x: 145, y: 35 },
  F1: { x: 82, y: 52 }, F2: { x: 118, y: 52 }, F3: { x: 68, y: 55 }, F4: { x: 132, y: 55 },
  F5: { x: 55, y: 58 }, F6: { x: 145, y: 58 }, F7: { x: 42, y: 55 }, F8: { x: 158, y: 55 },
  Fz: { x: 100, y: 48 },
  FC1: { x: 85, y: 65 }, FC2: { x: 115, y: 65 }, FC3: { x: 70, y: 68 }, FC4: { x: 130, y: 68 },
  FC5: { x: 52, y: 70 }, FC6: { x: 148, y: 70 }, FT7: { x: 38, y: 68 }, FT8: { x: 162, y: 68 },
  C1: { x: 85, y: 82 }, C2: { x: 115, y: 82 }, C3: { x: 65, y: 82 }, C4: { x: 135, y: 82 },
  C5: { x: 48, y: 82 }, C6: { x: 152, y: 82 }, Cz: { x: 100, y: 80 },
  T7: { x: 32, y: 82 }, T8: { x: 168, y: 82 },
  CP1: { x: 85, y: 96 }, CP2: { x: 115, y: 96 }, CP3: { x: 68, y: 96 }, CP4: { x: 132, y: 96 },
  CP5: { x: 52, y: 96 }, CP6: { x: 148, y: 96 },
  TP7: { x: 38, y: 96 }, TP8: { x: 162, y: 96 }, TP9: { x: 28, y: 96 }, TP10: { x: 172, y: 96 },
  P1: { x: 82, y: 110 }, P2: { x: 118, y: 110 }, P3: { x: 68, y: 112 }, P4: { x: 132, y: 112 },
  P5: { x: 55, y: 112 }, P6: { x: 145, y: 112 }, P7: { x: 42, y: 110 }, P8: { x: 158, y: 110 },
  Pz: { x: 100, y: 108 },
  PO3: { x: 75, y: 125 }, PO4: { x: 125, y: 125 }, PO7: { x: 58, y: 125 }, PO8: { x: 142, y: 125 },
  POz: { x: 100, y: 122 },
  O1: { x: 75, y: 140 }, O2: { x: 125, y: 140 }, Oz: { x: 100, y: 142 },
};

// Map EEG 0XX channel names to standard names
const CHANNEL_MAP: Record<string, string> = {
  "EEG 001": "Fp1", "EEG 002": "Fp2", "EEG 003": "F3", "EEG 004": "F4",
  "EEG 005": "C3", "EEG 006": "C4", "EEG 007": "P3", "EEG 008": "P4",
  "EEG 009": "O1", "EEG 010": "O2", "EEG 011": "F7", "EEG 012": "F8",
  "EEG 013": "T7", "EEG 014": "T8", "EEG 015": "P7", "EEG 016": "P8",
  "EEG 017": "Fz", "EEG 018": "Cz", "EEG 019": "Pz", "EEG 020": "Oz",
  "EEG 021": "FC1", "EEG 022": "FC2", "EEG 023": "CP1", "EEG 024": "CP2",
  "EEG 025": "FC5", "EEG 026": "FC6", "EEG 027": "CP5", "EEG 028": "CP6",
  "EEG 029": "TP9", "EEG 030": "TP10", "EEG 031": "POz", "EEG 032": "F1",
  "EEG 033": "F2", "EEG 034": "C1", "EEG 035": "C2", "EEG 036": "P1",
  "EEG 037": "P2", "EEG 038": "AF3", "EEG 039": "AF4", "EEG 040": "FC3",
  "EEG 041": "FC4", "EEG 042": "CP3", "EEG 043": "CP4", "EEG 044": "PO3",
  "EEG 045": "PO4", "EEG 046": "F5", "EEG 047": "F6", "EEG 048": "C5",
  "EEG 049": "C6", "EEG 050": "P5", "EEG 051": "P6", "EEG 052": "AF7",
  "EEG 053": "AF8", "EEG 054": "FT7", "EEG 055": "FT8", "EEG 056": "TP7",
  "EEG 057": "TP8", "EEG 058": "PO7", "EEG 059": "PO8", "EEG 060": "Fpz",
};

function getColor(amplitude: number, maxAmp: number): string {
  const normalized = Math.min(Math.abs(amplitude) / maxAmp, 1);
  if (amplitude >= 0) {
    const r = Math.round(255 * normalized);
    const g = Math.round(80 * normalized);
    return `rgba(${r}, ${g}, 50, ${0.3 + normalized * 0.7})`;
  } else {
    const b = Math.round(255 * normalized);
    const g = Math.round(120 * normalized);
    return `rgba(50, ${g}, ${b}, ${0.3 + normalized * 0.7})`;
  }
}

function getGlowRadius(amplitude: number, maxAmp: number): number {
  const normalized = Math.min(Math.abs(amplitude) / maxAmp, 1);
  return 8 + normalized * 25;
}

export default function BrainTopomap({ activeChannels, title }: BrainTopomapProps) {
  const [animatedChannels, setAnimatedChannels] = useState<ActiveChannel[]>([]);

  useEffect(() => {
    setAnimatedChannels([]);
    activeChannels.forEach((ch, i) => {
      setTimeout(() => {
        setAnimatedChannels((prev) => [...prev, ch]);
      }, i * 300);
    });
  }, [activeChannels]);

  const maxAmp = Math.max(...activeChannels.map((c) => Math.abs(c.amplitude_uV)), 1);

  // Resolve channel names
  const resolvedChannels = animatedChannels.map((ch) => ({
    ...ch,
    standardName: CHANNEL_MAP[ch.channel] || ch.channel,
  }));

  return (
    <div className="bg-[#0c0c16] border border-gray-800/40 rounded-lg p-5">
      {title && (
        <p className="text-xs text-gray-500 mb-4">{title}</p>
      )}
      <svg viewBox="0 0 200 170" className="w-full max-w-[280px] mx-auto">
        {/* Head outline */}
        <ellipse cx="100" cy="82" rx="78" ry="72" fill="none" stroke="#1e293b" strokeWidth="1.5" />
        {/* Nose */}
        <path d="M 93 11 L 100 2 L 107 11" fill="none" stroke="#1e293b" strokeWidth="1.2" />
        {/* Ears */}
        <path d="M 22 72 Q 14 82 22 92" fill="none" stroke="#1e293b" strokeWidth="1" />
        <path d="M 178 72 Q 186 82 178 92" fill="none" stroke="#1e293b" strokeWidth="1" />

        {/* All electrode positions as dim dots */}
        {Object.entries(ELECTRODE_POSITIONS).map(([name, pos]) => (
          <circle
            key={name}
            cx={pos.x}
            cy={pos.y}
            r="2"
            fill="#1e293b"
            opacity="0.4"
          />
        ))}

        {/* Active channels with glow */}
        {resolvedChannels.map((ch, i) => {
          const pos = ELECTRODE_POSITIONS[ch.standardName];
          if (!pos) return null;
          const color = getColor(ch.amplitude_uV, maxAmp);
          const glowR = getGlowRadius(ch.amplitude_uV, maxAmp);

          return (
            <g key={`${ch.channel}-${i}`}>
              {/* Glow */}
              <circle
                cx={pos.x}
                cy={pos.y}
                r={glowR}
                fill={color}
                opacity="0.15"
                className="animate-pulse"
              />
              {/* Dot */}
              <circle
                cx={pos.x}
                cy={pos.y}
                r="4"
                fill={color}
                className="transition-all duration-500"
              />
              {/* Label */}
              <text
                x={pos.x}
                y={pos.y - 7}
                textAnchor="middle"
                fill="#94a3b8"
                fontSize="5"
              >
                {ch.standardName}
              </text>
            </g>
          );
        })}
      </svg>

      {/* Legend */}
      {animatedChannels.length > 0 && (
        <div className="mt-4 space-y-1">
          {animatedChannels.map((ch, i) => {
            const stdName = CHANNEL_MAP[ch.channel] || ch.channel;
            return (
              <div key={i} className="flex items-center justify-between text-[10px]">
                <span className="text-gray-500">{stdName} ({ch.channel})</span>
                <span className={`font-mono ${ch.amplitude_uV >= 0 ? "text-red-400/70" : "text-blue-400/70"}`}>
                  {ch.amplitude_uV > 0 ? "+" : ""}{ch.amplitude_uV.toFixed(2)} µV
                </span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}