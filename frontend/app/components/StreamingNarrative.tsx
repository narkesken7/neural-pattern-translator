"use client";
import { useState, useEffect, useRef } from "react";

interface StreamingNarrativeProps {
  text: string;
  isStreaming: boolean;
}

export default function StreamingNarrative({ text, isStreaming }: StreamingNarrativeProps) {
  const [displayedText, setDisplayedText] = useState("");
  const containerRef = useRef<HTMLDivElement>(null);
  const targetTextRef = useRef("");
  const displayedIndexRef = useRef(0);
  const intervalRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    targetTextRef.current = text;

    if (!intervalRef.current) {
      intervalRef.current = setInterval(() => {
        if (displayedIndexRef.current < targetTextRef.current.length) {
          // Reveal 1-3 characters at a time for natural feel
          const charsToAdd = Math.random() > 0.7 ? 3 : Math.random() > 0.4 ? 2 : 1;
          const nextIndex = Math.min(
            displayedIndexRef.current + charsToAdd,
            targetTextRef.current.length
          );
          displayedIndexRef.current = nextIndex;
          setDisplayedText(targetTextRef.current.slice(0, nextIndex));
        }
      }, 20);
    }

    return () => {
      // Don't clear interval on text updates, only on unmount
    };
  }, [text]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
    };
  }, []);

  // When streaming ends, show full text immediately
  useEffect(() => {
    if (!isStreaming && text) {
      setTimeout(() => {
        displayedIndexRef.current = text.length;
        setDisplayedText(text);
        if (intervalRef.current) {
          clearInterval(intervalRef.current);
          intervalRef.current = null;
        }
      }, 500);
    }
  }, [isStreaming, text]);

  // Auto-scroll
  useEffect(() => {
    if (containerRef.current) {
      containerRef.current.scrollTop = containerRef.current.scrollHeight;
    }
  }, [displayedText]);

  const showCursor = isStreaming || displayedIndexRef.current < targetTextRef.current.length;

  return (
    <div className="bg-[#0c0c16] border border-gray-800/40 rounded-lg p-6">
      <div ref={containerRef} className="max-h-[400px] overflow-y-auto">
        <p className="text-sm text-gray-400 leading-relaxed whitespace-pre-line">
          {displayedText}
          {showCursor && (
            <span className="inline-block w-1.5 h-4 bg-cyan-500/70 ml-0.5 animate-pulse align-middle" />
          )}
        </p>
      </div>
      {isStreaming && displayedText.length < 10 && (
        <div className="flex items-center gap-2 mt-3 pt-3 border-t border-gray-800/20">
          <div className="relative w-2 h-2">
            <div className="absolute inset-0 rounded-full bg-cyan-500/30 animate-ping" />
            <div className="absolute inset-0.5 rounded-full bg-cyan-500" />
          </div>
          <span className="text-[10px] text-gray-600 font-mono">
            Gemini 3 is reasoning...
          </span>
        </div>
      )}
    </div>
  );
}