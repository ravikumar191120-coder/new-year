import React from 'react';
import {
  CODE_SCHEDULE,
  TIMELINE,
  TOTAL_LANGUAGES,
  TOTAL_WISHES,
  getCountersAtTime,
} from '../data/wishes';

interface CodeTerminalProps {
  currentTime: number;
  customRecipient?: string;
}

function renderHighlightedSlice(lineNumber: number, slice: string): React.ReactNode {
  if (!slice) return null;

  // Line 1: comment
  if (lineNumber === 1) {
    return <span className="text-[#6f7ca0]">{slice}</span>;
  }

  // Line 2: for wish in languages:
  if (lineNumber === 2) {
    return tokenize(slice, [
      { match: /^(for|in)\b/, cls: 'text-[#c4b5fd]' },
      { match: /^(wish|languages)\b/, cls: 'text-[#e2e8f0]' },
      { match: /^:/, cls: 'text-[#94a3b8]' },
    ]);
  }

  // Line 3:     write(wish, to=you)
  if (lineNumber === 3) {
    return tokenize(slice, [
      { match: /^write\b/, cls: 'text-[#93c5fd]' },
      { match: /^to(?==)/, cls: 'text-[#fda4af]' },
      { match: /^(wish|you)\b/, cls: 'text-[#e2e8f0]' },
      { match: /^[(),=]/, cls: 'text-[#94a3b8]' },
    ]);
  }

  // Line 4: camera.zoom_out()
  if (lineNumber === 4) {
    return tokenize(slice, [
      { match: /^zoom_out\b/, cls: 'text-[#93c5fd]' },
      { match: /^camera\b/, cls: 'text-[#e2e8f0]' },
      { match: /^[().]/, cls: 'text-[#94a3b8]' },
    ]);
  }

  // Line 5: wait_until("00:00")
  if (lineNumber === 5) {
    return tokenize(slice, [
      { match: /^wait_until\b/, cls: 'text-[#93c5fd]' },
      { match: /^"[^"]*"?/, cls: 'text-[#fcd34d]' },
      { match: /^[()]/, cls: 'text-[#94a3b8]' },
    ]);
  }

  // Line 6: sky.explode(wishes)
  if (lineNumber === 6) {
    return tokenize(slice, [
      { match: /^explode\b/, cls: 'text-[#93c5fd]' },
      { match: /^sky\b/, cls: 'text-[#e2e8f0]' },
      { match: /^wishes\b/, cls: 'text-[#fde68a]' },
      { match: /^[().]/, cls: 'text-[#94a3b8]' },
    ]);
  }

  // Line 7: sky.draw(2027)
  if (lineNumber === 7) {
    return tokenize(slice, [
      { match: /^draw\b/, cls: 'text-[#93c5fd]' },
      { match: /^sky\b/, cls: 'text-[#e2e8f0]' },
      { match: /^2027\b/, cls: 'text-[#fdba74]' },
      { match: /^[().]/, cls: 'text-[#94a3b8]' },
    ]);
  }

  return <span className="text-[#e2e8f0]">{slice}</span>;
}

function tokenize(
  input: string,
  rules: Array<{ match: RegExp; cls: string }>
): React.ReactNode {
  const nodes: React.ReactNode[] = [];
  let rest = input;
  let key = 0;

  while (rest.length > 0) {
    let matched = false;
    for (const r of rules) {
      const m = rest.match(r.match);
      if (m && m[0].length > 0) {
        nodes.push(
          <span key={key++} className={r.cls}>
            {m[0]}
          </span>
        );
        rest = rest.slice(m[0].length);
        matched = true;
        break;
      }
    }
    if (!matched) {
      // Preserve leading whitespace / unmatched characters cleanly
      const spaceMatch = rest.match(/^\s+/);
      const chunk = spaceMatch ? spaceMatch[0] : rest[0];
      nodes.push(
        <span key={key++} className="text-[#cbd5e1]">
          {chunk}
        </span>
      );
      rest = rest.slice(chunk.length);
    }
  }

  return nodes;
}

export function CodeTerminal({ currentTime, customRecipient }: CodeTerminalProps) {
  const scrollRef = React.useRef<HTMLDivElement | null>(null);
  const activeLineRef = React.useRef<HTMLDivElement | null>(null);

  // Smooth reveal starting right as the headline lifts to the top (00:00.72)
  const enterProgress = Math.max(0, Math.min(1, (currentTime - TIMELINE.codePanelIn) / 0.48));
  const easedEnter = 1 - Math.pow(1 - enterProgress, 3);

  const counters = getCountersAtTime(currentTime);

  // Determine which line is currently active / highlighted
  let activeLineNumber = 1;
  for (const line of CODE_SCHEDULE) {
    if (currentTime >= line.startTime - 0.04) {
      activeLineNumber = line.lineNumber;
    }
  }

  // Smoothly scroll only inside the code viewport so the active typing line stays visible
  React.useEffect(() => {
    const container = scrollRef.current;
    const lineEl = activeLineRef.current;
    if (!container || !lineEl) return;
    const top = lineEl.offsetTop;
    const bottom = top + lineEl.offsetHeight;
    if (top < container.scrollTop) {
      container.scrollTo({ top, behavior: 'smooth' });
    } else if (bottom > container.scrollTop + container.clientHeight) {
      container.scrollTo({ top: bottom - container.clientHeight, behavior: 'smooth' });
    }
  }, [activeLineNumber]);

  const recipientLabel = customRecipient?.trim() ? customRecipient.trim() : 'you';

  return (
    <div
      className="w-full max-w-[600px] mx-auto px-3 sm:px-0 transition-opacity duration-300 pointer-events-none"
      style={{
        opacity: easedEnter,
        transform: `translate3d(0, ${((1 - easedEnter) * 28).toFixed(1)}px, 0)`,
      }}
      aria-hidden={enterProgress < 0.05}
    >
      <div className="rounded-xl border border-amber-200/[0.16] bg-[#0a0d1d]/74 backdrop-blur-xl shadow-[0_20px_54px_rgba(0,0,0,0.62),0_0_26px_rgba(245,179,76,0.09),0_0_48px_rgba(102,218,255,0.06)] overflow-hidden">
        {/* Header Bar */}
        <div className="flex items-center justify-between gap-4 px-3.5 sm:px-4 py-2 border-b border-white/[0.09] font-mono text-[11px] sm:text-[12px] bg-gradient-to-r from-amber-300/[0.04] via-transparent to-cyan-300/[0.04]">
          <span className="text-slate-100/95 font-medium tracking-tight whitespace-nowrap">
            new_year_2027.py
          </span>
          <div className="flex items-center gap-4 sm:gap-5 tabular-nums whitespace-nowrap">
            <span className="text-slate-300/85">
              <span className="text-amber-200 font-medium">{counters.languages}</span>
              <span className="text-slate-400/80"> / {TOTAL_LANGUAGES} languages</span>
            </span>
            <span className="text-slate-300/85">
              <span className="text-cyan-200 font-medium">{counters.wishes.toLocaleString()}</span>
              <span className="text-slate-400/80"> / {TOTAL_WISHES.toLocaleString()} times</span>
            </span>
          </div>
        </div>

        {/* 7-Line Synchronized Code Editor with smooth auto-scroll */}
        <div
          ref={scrollRef}
          className="py-2 sm:py-2.5 px-2 sm:px-2.5 font-mono text-[11.5px] sm:text-[13px] leading-[1.58] sm:leading-[1.64] max-h-[188px] overflow-y-auto scroll-smooth"
        >
          {CODE_SCHEDULE.map((line) => {
            const displayText =
              line.lineNumber === 3
                ? line.text.replace('to=you', `to=${recipientLabel}`)
                : line.text;

            let typedSlice = '';
            let isTypingLine = false;
            if (currentTime >= line.endTime) {
              typedSlice = displayText;
            } else if (currentTime >= line.startTime) {
              const frac = (currentTime - line.startTime) / Math.max(0.01, line.endTime - line.startTime);
              const chars = Math.max(0, Math.round(displayText.length * frac));
              typedSlice = displayText.slice(0, chars);
              isTypingLine = true;
            }

            const isActive = line.lineNumber === activeLineNumber && currentTime >= TIMELINE.codePanelIn;
            const showCursor = isTypingLine || (isActive && currentTime >= line.endTime);

            return (
              <div
                key={line.lineNumber}
                ref={isActive ? activeLineRef : undefined}
                className={`flex items-center rounded-[5px] px-2 transition-colors duration-200 ${
                  isActive
                    ? 'bg-gradient-to-r from-[#7db4ff]/[0.16] via-[#93c5fd]/[0.12] to-[#fbbf24]/[0.08]'
                    : 'bg-transparent'
                }`}
              >
                <span className="w-5 shrink-0 text-left text-[10.5px] sm:text-[11.5px] text-slate-500/80 tabular-nums select-none">
                  {line.lineNumber}
                </span>
                <pre className="m-0 whitespace-pre overflow-hidden text-ellipsis">
                  {renderHighlightedSlice(line.lineNumber, typedSlice)}
                  {showCursor && (
                    <span
                      className={`inline-block w-[6.5px] h-[13px] sm:h-[14px] align-middle ml-[1px] rounded-[1px] bg-white/95 shadow-[0_0_8px_rgba(255,255,255,0.75)] ${
                        isTypingLine ? '' : 'caret-blink'
                      }`}
                    />
                  )}
                </pre>
              </div>
            );
          })}
        </div>

        {/* 2026 Mini-Stats Counter Strip */}
        <div
          className={`flex flex-wrap items-center justify-center sm:justify-between gap-x-4 gap-y-1 px-3.5 sm:px-4 py-2 border-t border-white/[0.08] font-mono text-[10.5px] sm:text-[11px] bg-white/[0.02] transition-opacity duration-700 ${
            currentTime >= 2.2 ? 'opacity-100' : 'opacity-0'
          }`}
        >
          <span className="whitespace-nowrap">
            <span className="text-slate-400/90">memories_made: </span>
            <span className="text-amber-300 font-medium">∞</span>
          </span>
          <span className="hidden sm:inline text-white/15" aria-hidden="true">·</span>
          <span className="whitespace-nowrap tabular-nums">
            <span className="text-slate-400/90">laughs_shared: </span>
            <span className="text-sky-200 font-medium">
              {currentTime >= 11.5
                ? '10,000+'
                : `${Math.min(10000, Math.round(Math.max(0, (currentTime - 2.2) / 9.3) * 10000)).toLocaleString()}+`}
            </span>
          </span>
          <span className="hidden sm:inline text-white/15" aria-hidden="true">·</span>
          <span className="whitespace-nowrap">
            <span className="text-slate-400/90">stress_level: </span>
            <span className="text-emerald-300/90 font-medium">survived</span>
          </span>
        </div>
      </div>
    </div>
  );
}
