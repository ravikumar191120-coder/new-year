import React, { useState } from 'react';
import {
  Check,
  Clock,
  Pause,
  Play,
  RotateCcw,
  Share2,
  SkipBack,
  SkipForward,
  SlidersHorizontal,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { TIMELINE } from '../data/wishes';
import { triggerHaptic } from '../utils/haptics';

interface TimelineControlsProps {
  currentTime: number;
  isPlaying: boolean;
  isMuted: boolean;
  countdownMode: boolean;
  isBeforeMidnight: boolean;
  recipient: string;
  senderName: string;
  onTogglePlay: () => void;
  onReplay: () => void;
  onToggleMute: () => void;
  onPrevChapter: () => void;
  onNextChapter: () => void;
  onToggleCountdown: () => void;
  onSeek: (timeSec: number) => void;
  onChangeNames: (recipient: string, senderName: string) => void;
}

export function TimelineControls({
  currentTime,
  isPlaying,
  isMuted,
  countdownMode,
  isBeforeMidnight,
  recipient,
  senderName,
  onTogglePlay,
  onReplay,
  onToggleMute,
  onPrevChapter,
  onNextChapter,
  onToggleCountdown,
  onSeek,
  onChangeNames,
}: TimelineControlsProps) {
  const [customizeOpen, setCustomizeOpen] = useState(false);
  const [draftRecipient, setDraftRecipient] = useState(recipient);
  const [draftSender, setDraftSender] = useState(senderName);
  const [copied, setCopied] = useState(false);

  const clampedProgress = Math.max(0, Math.min(1, currentTime / TIMELINE.loopPoint));

  const handleScrub = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const frac = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    triggerHaptic(20);
    onSeek(frac * TIMELINE.loopPoint);
  };

  const buildShareUrl = (toVal: string, byVal: string): string => {
    try {
      const url = new URL(window.location.href);
      if (toVal.trim()) url.searchParams.set('to', toVal.trim());
      else url.searchParams.delete('to');
      if (byVal.trim()) url.searchParams.set('by', byVal.trim());
      else url.searchParams.delete('by');
      return url.toString();
    } catch {
      return window.location.href;
    }
  };

  const handleShare = async () => {
    triggerHaptic(30);
    const shareUrl = buildShareUrl(recipient, senderName);
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  const handleSaveNames = (e: React.FormEvent) => {
    e.preventDefault();
    triggerHaptic(30);
    const cleanTo = draftRecipient.trim().slice(0, 24);
    const cleanBy = draftSender.trim().slice(0, 24) || 'Som';
    onChangeNames(cleanTo, cleanBy);
    try {
      window.history.replaceState({}, '', buildShareUrl(cleanTo, cleanBy));
    } catch {
      // Ignore in restricted iframe contexts
    }
    setCustomizeOpen(false);
  };

  const btnClass =
    'h-9 w-9 rounded-full flex items-center justify-center bg-[#0b0f22]/60 hover:bg-[#151c3d]/85 border border-white/12 text-white/85 hover:text-white backdrop-blur-md transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/70';

  return (
    <>
      {/* Minimal corner controls — keep full night-sky canvas unobstructed */}
      <div className="fixed top-3.5 right-3.5 sm:top-4 sm:right-5 z-30 flex items-center gap-1.5">
        {isBeforeMidnight && (
          <button
            type="button"
            onClick={() => {
              triggerHaptic(30);
              onToggleCountdown();
            }}
            title={countdownMode ? 'Switch to celebration' : 'View live countdown'}
            aria-label={countdownMode ? 'Switch to celebration' : 'View live countdown'}
            className={`h-9 px-3 rounded-full flex items-center gap-1.5 border backdrop-blur-md text-[11px] font-medium transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/70 ${
              countdownMode
                ? 'bg-amber-400/20 border-amber-300/40 text-amber-200 hover:bg-amber-400/30'
                : 'bg-[#0b0f22]/60 hover:bg-[#151c3d]/85 border-white/12 text-white/85 hover:text-white'
            }`}
          >
            <Clock className="w-3.5 h-3.5" />
            <span className="hidden sm:inline whitespace-nowrap">
              {countdownMode ? 'Watch 2027' : 'Countdown'}
            </span>
          </button>
        )}

        {!countdownMode && (
          <>
            <button
              type="button"
              onClick={() => {
                triggerHaptic(25);
                onPrevChapter();
              }}
              title="Previous moment"
              aria-label="Previous moment"
              className={`${btnClass} hidden sm:flex`}
            >
              <SkipBack className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={() => {
                triggerHaptic(25);
                onTogglePlay();
              }}
              title={isPlaying ? 'Pause (Space)' : 'Play (Space)'}
              aria-label={isPlaying ? 'Pause animation' : 'Play animation'}
              className={btnClass}
            >
              {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5 translate-x-[0.5px]" />}
            </button>

            <button
              type="button"
              onClick={() => {
                triggerHaptic(25);
                onNextChapter();
              }}
              title="Skip ahead"
              aria-label="Skip to next chapter"
              className={btnClass}
            >
              <SkipForward className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={() => {
                triggerHaptic(30);
                onReplay();
              }}
              title="Replay (R)"
              aria-label="Replay animation"
              className={btnClass}
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </>
        )}

        <button
          type="button"
          onClick={() => {
            triggerHaptic(30);
            onToggleMute();
          }}
          title={isMuted ? 'Play music & sound (M)' : 'Mute sound (M)'}
          aria-label={isMuted ? 'Play music and sound' : 'Mute sound'}
          className={`h-9 w-9 rounded-full flex items-center justify-center border backdrop-blur-md transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/70 ${
            !isMuted
              ? 'bg-amber-400/20 border-amber-300/40 text-amber-200 hover:bg-amber-400/30'
              : 'bg-[#0b0f22]/60 hover:bg-[#151c3d]/85 border-white/12 text-white/85 hover:text-white'
          }`}
        >
          {isMuted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
        </button>

        <button
          type="button"
          onClick={() => {
            triggerHaptic(25);
            setDraftRecipient(recipient);
            setDraftSender(senderName);
            setCustomizeOpen(true);
          }}
          title="Personalize names"
          aria-label="Personalize names"
          className={btnClass}
        >
          <SlidersHorizontal className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Subtle interactive razor-thin scrubber at the very bottom edge */}
      {!countdownMode && (
        <div className="fixed bottom-0 left-0 right-0 z-30 group">
          <div
            role="slider"
            aria-label="Animation progress"
            aria-valuemin={0}
            aria-valuemax={TIMELINE.loopPoint}
            aria-valuenow={Math.min(TIMELINE.loopPoint, Number(currentTime.toFixed(1)))}
            tabIndex={0}
            onClick={handleScrub}
            onKeyDown={(e) => {
              if (e.key === 'ArrowRight') onSeek(Math.min(TIMELINE.loopPoint, currentTime + 1));
              if (e.key === 'ArrowLeft') onSeek(Math.max(0, currentTime - 1));
            }}
            className="w-full h-3 flex items-end cursor-pointer"
          >
            <div className="w-full h-[2px] group-hover:h-[4px] bg-white/10 transition-all duration-150 relative">
              <div
                className="h-full bg-gradient-to-r from-amber-300 via-amber-400 to-yellow-200 transition-[width] duration-75"
                style={{ width: `${(clampedProgress * 100).toFixed(2)}%` }}
              />
            </div>
          </div>
        </div>
      )}

      {/* Personalization & Share Modal */}
      {customizeOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-sm px-4"
          onClick={() => setCustomizeOpen(false)}
        >
          <div
            className="w-full max-w-sm rounded-xl border border-white/15 bg-[#0b0e1f]/95 p-5 shadow-2xl text-white"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-semibold tracking-tight text-white">
                Personalize Wish
              </h2>
              <button
                type="button"
                onClick={() => setCustomizeOpen(false)}
                aria-label="Close modal"
                className="h-8 w-8 rounded-full flex items-center justify-center text-white/60 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveNames} className="space-y-4">
              <div>
                <label
                  htmlFor="recipient-input"
                  className="block text-xs font-medium text-slate-300 mb-1.5"
                >
                  Wishing to (optional)
                </label>
                <input
                  id="recipient-input"
                  type="text"
                  value={draftRecipient}
                  onChange={(e) => setDraftRecipient(e.target.value)}
                  placeholder="you"
                  maxLength={24}
                  className="w-full rounded-lg border border-white/15 bg-white/[0.06] px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-amber-400/70"
                />
              </div>

              <div>
                <label
                  htmlFor="sender-input"
                  className="block text-xs font-medium text-slate-300 mb-1.5"
                >
                  Your name (footer signature)
                </label>
                <input
                  id="sender-input"
                  type="text"
                  value={draftSender}
                  onChange={(e) => setDraftSender(e.target.value)}
                  placeholder="Som"
                  maxLength={24}
                  className="w-full rounded-lg border border-white/15 bg-white/[0.06] px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-amber-400/70"
                />
                <p className="mt-1.5 text-[11px] text-slate-400">
                  Shown as <span className="text-slate-200">— Made with ❤️ by {draftSender.trim() || 'Som'}</span>
                </p>
              </div>

              <div className="flex items-center justify-between gap-2 pt-1">
                <button
                  type="button"
                  onClick={handleShare}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium border border-white/14 bg-white/[0.05] hover:bg-white/[0.1] text-slate-200 transition-colors cursor-pointer"
                >
                  {copied ? <Check className="w-3.5 h-3.5 text-amber-300" /> : <Share2 className="w-3.5 h-3.5" />}
                  {copied ? 'Link copied' : 'Copy link'}
                </button>

                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg text-xs font-semibold bg-amber-400 hover:bg-amber-300 text-[#090b17] transition-colors cursor-pointer"
                >
                  Apply &amp; Save
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
