import React, { useEffect, useRef, useState } from 'react';
import {
  ExternalLink,
  Film,
  Mic,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  X,
} from 'lucide-react';
import { triggerHaptic } from '../utils/haptics';

export const VOICE_NOTE_AUDIO_URL = 'https://files.catbox.moe/8zkhcf.ogg';
export const FINAL_VIDEO_CLIP_URL = 'https://files.catbox.moe/tx9u5f.mp4';

interface VoiceNoteFinaleProps {
  open: boolean;
  senderName: string;
  onClose: () => void;
  onReplayAll: () => void;
  /** Called so parent can soften/mute background piano while VN or video plays */
  onMediaActiveChange: (active: boolean) => void;
  /** Optional firework celebration burst callback when opening/transitioning */
  onCelebrateBurst?: () => void;
}

type Stage = 'vn' | 'transition' | 'clip';

function formatTime(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return '0:00';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function VoiceNoteFinale({
  open,
  senderName,
  onClose,
  onReplayAll,
  onMediaActiveChange,
  onCelebrateBurst,
}: VoiceNoteFinaleProps) {
  const [stage, setStage] = useState<Stage>('vn');
  const [isAudioPlaying, setIsAudioPlaying] = useState<boolean>(false);
  const [audioCurrent, setAudioCurrent] = useState<number>(0);
  const [audioDuration, setAudioDuration] = useState<number>(0);
  const [audioError, setAudioError] = useState<boolean>(false);
  const [clipEnded, setClipEnded] = useState<boolean>(false);
  const [clipError, setClipError] = useState<boolean>(false);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const transitionTimerRef = useRef<number | null>(null);

  // Reset stage cleanly and auto-start the voice note when opened
  useEffect(() => {
    if (open) {
      setStage('vn');
      setClipEnded(false);
      setClipError(false);
      setAudioError(false);
      setAudioCurrent(0);
      setIsAudioPlaying(false);
      onCelebrateBurst?.();

      const timer = window.setTimeout(() => {
        if (audioRef.current) {
          audioRef.current.currentTime = 0;
          audioRef.current
            .play()
            .then(() => {
              setIsAudioPlaying(true);
              onMediaActiveChange(true);
            })
            .catch(() => {
              setIsAudioPlaying(false);
            });
        }
      }, 120);
      return () => window.clearTimeout(timer);
    } else {
      onMediaActiveChange(false);
      if (audioRef.current) {
        audioRef.current.pause();
      }
      if (videoRef.current) {
        videoRef.current.pause();
      }
      if (transitionTimerRef.current) {
        window.clearTimeout(transitionTimerRef.current);
      }
    }
  }, [open, onCelebrateBurst, onMediaActiveChange]);

  useEffect(() => {
    return () => {
      if (transitionTimerRef.current) {
        window.clearTimeout(transitionTimerRef.current);
      }
    };
  }, []);

  const startClipTransition = () => {
    triggerHaptic([25, 40, 45]);
    if (audioRef.current) audioRef.current.pause();
    setIsAudioPlaying(false);
    setClipEnded(false);
    setClipError(false);
    setStage('transition');
    onMediaActiveChange(true);
    onCelebrateBurst?.();

    transitionTimerRef.current = window.setTimeout(() => {
      setStage('clip');
    }, 900);
  };

  // Auto-play the final clip video when stage switches to 'clip'
  useEffect(() => {
    if (stage === 'clip' && videoRef.current) {
      const vid = videoRef.current;
      vid.currentTime = 0;
      vid.play().catch(() => {
        // Native video controls stay visible as fallback
      });
    }
  }, [stage]);

  const toggleInlineAudio = () => {
    const el = audioRef.current;
    if (!el) return;
    triggerHaptic(25);
    if (el.paused) {
      el.play()
        .then(() => {
          setIsAudioPlaying(true);
          onMediaActiveChange(true);
        })
        .catch(() => {
          setAudioError(true);
        });
    } else {
      el.pause();
      setIsAudioPlaying(false);
      onMediaActiveChange(false);
    }
  };

  const handleSeekAudio = (e: React.MouseEvent<HTMLDivElement>) => {
    const el = audioRef.current;
    if (!el || !audioDuration) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const frac = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    el.currentTime = frac * audioDuration;
    setAudioCurrent(el.currentTime);
    triggerHaptic(15);
  };

  if (!open) return null;

  const progressPct = audioDuration > 0 ? Math.min(100, (audioCurrent / audioDuration) * 100) : 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#04050e]/82 backdrop-blur-xl px-4 py-6 transition-all duration-500"
      onClick={() => {
        triggerHaptic(20);
        onClose();
      }}
    >
      {/* Direct inline .ogg voice note audio player — auto-triggers final video clip on end */}
      <audio
        ref={audioRef}
        src={VOICE_NOTE_AUDIO_URL}
        preload="auto"
        onLoadedMetadata={(e) => {
          const dur = e.currentTarget.duration;
          if (Number.isFinite(dur)) setAudioDuration(dur);
        }}
        onTimeUpdate={(e) => {
          setAudioCurrent(e.currentTarget.currentTime);
        }}
        onPlay={() => {
          setIsAudioPlaying(true);
          onMediaActiveChange(true);
        }}
        onPause={() => {
          setIsAudioPlaying(false);
        }}
        onError={() => {
          setAudioError(true);
          setIsAudioPlaying(false);
        }}
        onEnded={() => {
          setAudioCurrent(audioDuration);
          startClipTransition();
        }}
        className="hidden"
      />

      {/* Main Glassmorphic Stage Card */}
      <div
        className="relative w-full max-w-lg rounded-2xl border border-amber-200/20 bg-[#0b0e20]/88 backdrop-blur-2xl shadow-[0_28px_80px_rgba(0,0,0,0.75),0_0_45px_rgba(245,175,65,0.14)] overflow-hidden text-white"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Close Control */}
        <button
          type="button"
          onClick={() => {
            triggerHaptic(20);
            onClose();
          }}
          aria-label="Close voice note"
          className="absolute top-3.5 right-3.5 z-20 h-9 w-9 rounded-full flex items-center justify-center bg-white/[0.08] hover:bg-white/[0.16] text-white/80 hover:text-white transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        {/* STAGE 1: Animated Voice Note Card */}
        {stage === 'vn' && (
          <div className="relative px-6 pt-9 pb-7 flex flex-col items-center text-center overflow-hidden">
            {/* Soft ambient radial golden glow behind mic */}
            <div
              className="pointer-events-none absolute -top-16 left-1/2 -translate-x-1/2 w-72 h-72 rounded-full opacity-45"
              style={{
                background:
                  'radial-gradient(circle, rgba(255,196,86,0.45) 0%, rgba(255,140,66,0.14) 45%, rgba(0,0,0,0) 72%)',
              }}
            />

            {/* Animated concentric glowing rings around Voice Note icon */}
            <div className="relative mb-5 flex items-center justify-center">
              <span
                className={`absolute w-24 h-24 rounded-full border border-amber-300/35 ${
                  isAudioPlaying ? 'animate-ping' : 'opacity-40'
                }`}
                style={{ animationDuration: '2.2s' }}
              />
              <span
                className={`absolute w-20 h-20 rounded-full bg-amber-400/15 blur-sm ${
                  isAudioPlaying ? 'animate-pulse' : ''
                }`}
              />
              <div className="relative w-16 h-16 rounded-full bg-gradient-to-br from-amber-300 via-amber-400 to-orange-400 flex items-center justify-center text-[#120d05] shadow-[0_0_28px_rgba(245,179,66,0.52)]">
                <Mic className="w-7 h-7" />
              </div>
            </div>

            <p className="text-[11px] font-medium tracking-widest text-amber-200/80 mb-1.5">
              Voice message from {senderName}
            </p>
            <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-white headline-glow mb-1.5">
              One last voice note for 2027
            </h2>
            <p className="text-xs sm:text-sm text-slate-300/80 max-w-sm leading-relaxed mb-5">
              As soon as this voice note ends, a special surprise clip plays automatically.
            </p>

            {/* Animated Golden Soundwave Equalizer Visualizer */}
            <div className="flex items-center justify-center gap-[3.5px] h-11 mb-5 w-full max-w-[260px]">
              {Array.from({ length: 24 }).map((_, i) => {
                const centerFactor = 1 - Math.abs(i - 11.5) / 13;
                const baseH = 18 + centerFactor * 52;
                return (
                  <span
                    key={i}
                    className={`w-[4px] rounded-full bg-gradient-to-t from-amber-500 via-amber-300 to-yellow-100 transition-all duration-300 ${
                      isAudioPlaying ? 'eq-bar-active' : 'opacity-50'
                    }`}
                    style={{
                      height: isAudioPlaying ? `${baseH}%` : `${Math.max(18, baseH * 0.42)}%`,
                      animationDelay: `${(i * 0.08).toFixed(2)}s`,
                    }}
                  />
                );
              })}
            </div>

            {/* Interactive Scrub Bar & Live Time */}
            <div className="w-full max-w-xs mb-6">
              <div
                onClick={handleSeekAudio}
                className="w-full h-3 flex items-center cursor-pointer group"
              >
                <div className="w-full h-1.5 rounded-full bg-white/12 overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-amber-300 via-amber-400 to-yellow-200 transition-[width] duration-100"
                    style={{ width: `${progressPct.toFixed(1)}%` }}
                  />
                </div>
              </div>
              <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-slate-400 mt-1">
                <span>{formatTime(audioCurrent)}</span>
                <span>{audioDuration > 0 ? formatTime(audioDuration) : '--:--'}</span>
              </div>
            </div>

            {audioError && (
              <p className="text-[11px] text-rose-300/90 mb-3">
                Could not play audio inline.{' '}
                <a
                  href={VOICE_NOTE_AUDIO_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline text-amber-200"
                >
                  Open audio directly
                </a>
              </p>
            )}

            {/* Primary Action Buttons */}
            <div className="flex flex-col sm:flex-row items-center justify-center gap-2.5 w-full max-w-sm">
              <button
                type="button"
                onClick={toggleInlineAudio}
                className="w-full sm:w-auto flex-1 inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full bg-gradient-to-r from-amber-300 via-amber-400 to-yellow-200 hover:brightness-110 text-[#120d05] text-xs sm:text-sm font-semibold shadow-[0_8px_26px_rgba(245,179,66,0.34)] transition-all cursor-pointer"
              >
                {isAudioPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                {isAudioPlaying ? 'Pause Voice Note' : 'Play Voice Note'}
              </button>

              <button
                type="button"
                onClick={startClipTransition}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-full text-xs sm:text-sm font-medium border bg-white/[0.06] border-white/15 text-slate-200 hover:bg-white/[0.12] transition-all cursor-pointer"
              >
                <Film className="w-3.5 h-3.5" />
                Skip to Clip
              </button>
            </div>
          </div>
        )}

        {/* STAGE 2: Smooth Animated Transition Bridge into Final Clip */}
        {stage === 'transition' && (
          <div className="px-6 py-20 flex flex-col items-center justify-center text-center">
            <div className="relative mb-5">
              <div className="w-16 h-16 rounded-full bg-amber-300/20 animate-ping absolute inset-0" />
              <div className="relative w-16 h-16 rounded-full bg-gradient-to-br from-amber-200 to-amber-500 flex items-center justify-center text-[#120d05] shadow-[0_0_40px_rgba(255,208,108,0.6)]">
                <Sparkles className="w-7 h-7" />
              </div>
            </div>
            <p className="text-lg font-semibold text-white headline-glow">
              And one more surprise for 2027...
            </p>
            <p className="mt-1.5 text-xs text-amber-200/80">
              Starting your video clip
            </p>
          </div>
        )}

        {/* STAGE 3: Auto-Playing Final Video Clip */}
        {stage === 'clip' && (
          <div className="flex flex-col">
            <div className="relative bg-black w-full aspect-[9/16] max-h-[68vh] mx-auto flex items-center justify-center overflow-hidden">
              {clipError ? (
                <div className="px-6 py-10 text-center">
                  <p className="text-sm text-white/90 font-medium mb-2">
                    Video preview could not load inline.
                  </p>
                  <a
                    href={FINAL_VIDEO_CLIP_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-amber-400 text-[#120d05] text-xs font-semibold"
                  >
                    Open Video Clip
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>
              ) : (
                <video
                  ref={videoRef}
                  src={FINAL_VIDEO_CLIP_URL}
                  controls
                  autoPlay
                  playsInline
                  preload="auto"
                  onPlay={() => onMediaActiveChange(true)}
                  onEnded={() => {
                    setClipEnded(true);
                    triggerHaptic([20, 35, 25]);
                    onCelebrateBurst?.();
                  }}
                  onError={() => setClipError(true)}
                  className="w-full h-full object-contain"
                />
              )}
            </div>

            {/* Bottom bar under clip */}
            <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-t border-white/[0.08] bg-[#080b18]/90">
              <span className="text-[11.5px] text-amber-200/90 font-medium">
                {clipEnded ? 'Happy New Year 2027! ✨' : `— With love, ${senderName}`}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic(25);
                    setClipEnded(false);
                    if (videoRef.current) {
                      videoRef.current.currentTime = 0;
                      videoRef.current.play().catch(() => {});
                    }
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/[0.08] hover:bg-white/[0.15] text-white text-[11px] font-medium transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  Replay Clip
                </button>
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic(25);
                    onClose();
                    onReplayAll();
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-amber-400 hover:bg-amber-300 text-[#120d05] text-[11px] font-semibold transition-colors cursor-pointer"
                >
                  Replay All
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
