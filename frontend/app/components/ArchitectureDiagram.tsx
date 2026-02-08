"use client";

export default function ArchitectureDiagram() {
  return (
    <div className="w-full py-12">
      <p className="text-[10px] text-gray-600 uppercase tracking-widest mb-6">
        System Architecture
      </p>
      <div className="bg-[#0c0c16] border border-gray-800/40 rounded-lg p-8 overflow-x-auto">
        <svg viewBox="0 0 900 320" className="w-full min-w-[700px]" xmlns="http://www.w3.org/2000/svg">
          {/* Connection lines */}
          <defs>
            <linearGradient id="lineGrad" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#22d3ee" stopOpacity="0.6" />
              <stop offset="100%" stopColor="#a855f7" stopOpacity="0.6" />
            </linearGradient>
            <linearGradient id="cyanGrad" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#22d3ee" stopOpacity="0.15" />
              <stop offset="100%" stopColor="#22d3ee" stopOpacity="0.05" />
            </linearGradient>
            <linearGradient id="purpleGrad" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#a855f7" stopOpacity="0.15" />
              <stop offset="100%" stopColor="#a855f7" stopOpacity="0.05" />
            </linearGradient>
            <linearGradient id="greenGrad" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#10b981" stopOpacity="0.15" />
              <stop offset="100%" stopColor="#10b981" stopOpacity="0.05" />
            </linearGradient>
          </defs>

          {/* Arrows between boxes */}
          <line x1="155" y1="160" x2="195" y2="160" stroke="url(#lineGrad)" strokeWidth="2" />
          <polygon points="193,155 203,160 193,165" fill="#22d3ee" opacity="0.6" />
          
          <line x1="355" y1="160" x2="395" y2="160" stroke="url(#lineGrad)" strokeWidth="2" />
          <polygon points="393,155 403,160 393,165" fill="#22d3ee" opacity="0.6" />
          
          <line x1="555" y1="130" x2="595" y2="130" stroke="url(#lineGrad)" strokeWidth="2" />
          <polygon points="593,125 603,130 593,135" fill="#a855f7" opacity="0.6" />
          
          <line x1="555" y1="190" x2="595" y2="190" stroke="url(#lineGrad)" strokeWidth="2" />
          <polygon points="593,185 603,190 593,195" fill="#a855f7" opacity="0.6" />
          
          <line x1="755" y1="160" x2="795" y2="160" stroke="url(#lineGrad)" strokeWidth="2" />
          <polygon points="793,155 803,160 793,165" fill="#10b981" opacity="0.6" />

          {/* Pass 1 to Pass 2 arrow */}
          <line x1="675" y1="155" x2="675" y2="175" stroke="#a855f7" strokeWidth="1.5" opacity="0.4" />
          <polygon points="670,173 675,183 680,173" fill="#a855f7" opacity="0.4" />

          {/* Box 1: EEG Input */}
          <rect x="10" y="110" width="145" height="100" rx="8" fill="url(#cyanGrad)" stroke="#22d3ee" strokeWidth="1" strokeOpacity="0.3" />
          <text x="82" y="145" textAnchor="middle" fill="#22d3ee" fontSize="11" fontWeight="600">EEG Recording</text>
          <text x="82" y="165" textAnchor="middle" fill="#94a3b8" fontSize="9">MNE Sample Dataset</text>
          <text x="82" y="182" textAnchor="middle" fill="#64748b" fontSize="8">60 channels · 4 conditions</text>
          <text x="82" y="196" textAnchor="middle" fill="#64748b" fontSize="8">auditory + visual stimuli</text>

          {/* Box 2: Signal Processing */}
          <rect x="205" y="100" width="150" height="120" rx="8" fill="url(#cyanGrad)" stroke="#22d3ee" strokeWidth="1" strokeOpacity="0.3" />
          <text x="280" y="130" textAnchor="middle" fill="#22d3ee" fontSize="11" fontWeight="600">Signal Processing</text>
          <text x="280" y="148" textAnchor="middle" fill="#94a3b8" fontSize="9">MNE-Python</text>
          <line x1="225" y1="158" x2="335" y2="158" stroke="#334155" strokeWidth="0.5" />
          <text x="280" y="175" textAnchor="middle" fill="#64748b" fontSize="8">ERP extraction</text>
          <text x="280" y="189" textAnchor="middle" fill="#64748b" fontSize="8">Band power (δ θ α β γ)</text>
          <text x="280" y="203" textAnchor="middle" fill="#64748b" fontSize="8">Electrode mapping</text>

          {/* Box 3a: Gemini Pass 1 */}
          <rect x="405" y="85" width="150" height="90" rx="8" fill="url(#purpleGrad)" stroke="#a855f7" strokeWidth="1" strokeOpacity="0.3" />
          <text x="480" y="112" textAnchor="middle" fill="#a855f7" fontSize="11" fontWeight="600">Gemini 3 — Pass 1</text>
          <text x="480" y="130" textAnchor="middle" fill="#94a3b8" fontSize="9">Structured Reasoning</text>
          <line x1="425" y1="138" x2="535" y2="138" stroke="#334155" strokeWidth="0.5" />
          <text x="480" y="155" textAnchor="middle" fill="#64748b" fontSize="8">Hypotheses + evidence</text>
          <text x="480" y="167" textAnchor="middle" fill="#64748b" fontSize="8">Uncertainty quantification</text>

          {/* Box 3b: Gemini Pass 2 */}
          <rect x="405" y="185" width="150" height="75" rx="8" fill="url(#purpleGrad)" stroke="#a855f7" strokeWidth="1" strokeOpacity="0.3" />
          <text x="480" y="212" textAnchor="middle" fill="#a855f7" fontSize="11" fontWeight="600">Gemini 3 — Pass 2</text>
          <text x="480" y="230" textAnchor="middle" fill="#94a3b8" fontSize="9">Narrative Synthesis</text>
          <text x="480" y="250" textAnchor="middle" fill="#64748b" fontSize="8">Plain-language interpretation</text>

          {/* Box 4: Output Assembly */}
          <rect x="605" y="95" width="150" height="130" rx="8" fill="url(#purpleGrad)" stroke="#a855f7" strokeWidth="1" strokeOpacity="0.3" />
          <text x="680" y="122" textAnchor="middle" fill="#a855f7" fontSize="11" fontWeight="600">Reasoning Output</text>
          <line x1="625" y1="132" x2="735" y2="132" stroke="#334155" strokeWidth="0.5" />
          <text x="680" y="150" textAnchor="middle" fill="#64748b" fontSize="8">Detected patterns</text>
          <text x="680" y="164" textAnchor="middle" fill="#64748b" fontSize="8">Ranked hypotheses</text>
          <text x="680" y="178" textAnchor="middle" fill="#64748b" fontSize="8">Rejected alternatives</text>
          <text x="680" y="192" textAnchor="middle" fill="#64748b" fontSize="8">Limitations</text>
          <text x="680" y="206" textAnchor="middle" fill="#64748b" fontSize="8">Narrative explanation</text>

          {/* Box 5: UI */}
          <rect x="805" y="115" width="85" height="90" rx="8" fill="url(#greenGrad)" stroke="#10b981" strokeWidth="1" strokeOpacity="0.3" />
          <text x="847" y="148" textAnchor="middle" fill="#10b981" fontSize="11" fontWeight="600">Interface</text>
          <text x="847" y="166" textAnchor="middle" fill="#64748b" fontSize="8">Staged reveal</text>
          <text x="847" y="180" textAnchor="middle" fill="#64748b" fontSize="8">Interactive</text>
          <text x="847" y="194" textAnchor="middle" fill="#64748b" fontSize="8">plots + text</text>

          {/* Labels */}
          <text x="82" y="90" textAnchor="middle" fill="#475569" fontSize="8" fontStyle="italic">Input</text>
          <text x="280" y="85" textAnchor="middle" fill="#475569" fontSize="8" fontStyle="italic">Classical DSP</text>
          <text x="480" y="70" textAnchor="middle" fill="#475569" fontSize="8" fontStyle="italic">AI Reasoning Layer</text>
          <text x="847" y="105" textAnchor="middle" fill="#475569" fontSize="8" fontStyle="italic">Output</text>

          {/* Bottom annotation */}
          <text x="450" y="300" textAnchor="middle" fill="#334155" fontSize="9">
            Two-pass architecture: structured analysis → narrative synthesis
          </text>
        </svg>
      </div>
    </div>
  );
}