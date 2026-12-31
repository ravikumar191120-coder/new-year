/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { MessageCircle, Mic, Music, RotateCcw, Sparkles } from 'lucide-react';
import { TIMELINE } from './data/wishes';
import { CelebrationAudio } from './engine/audio';
import { NewYearCanvas } from './engine/NewYearCanvas';
import { CodeTerminal } from './components/CodeTerminal';
import { TimelineControls } from './components/TimelineControls';
import { VoiceNoteFinale } from './components/VoiceNoteFinale';
import { triggerHaptic } from './utils/haptics';

const CHAPTERS = [0.0, 0.95, 4.35, 5.38, 6.42, 12.2];
const MIDNIGHT_2027 = new Date(2027, 0, 1, 0, 0, 0).getTime();

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function easeOutCubic(t: number): number {
  const c = clamp01(t);
  return 1 - Math.pow(1 - c, 3);
}

interface CountdownParts {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  remainingMs: number;
}

function computeCountdown(): CountdownParts {
  const diff = Math.max(0, MIDNIGHT_2027 - Date.now());
  const totalSec = Math.floor(diff / 1000);
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const minutes = Math.floor((totalSec % 3600) / 60);
  const seconds = totalSec % 60;
  return { days, hours, minutes, seconds, remainingMs: diff };
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export default function App() {
  const audio = useMemo(() => new CelebrationAudio(), []);

  // Support optional ?to=Recipient&by=Sender query params so shared wishes keep credit & personalization
  const [recipient, setRecipient] = useState<string>(() => {
    const params = new URLSearchParams(window.location.search);
    return (params.get('to') || '').trim().slice(0, 24);
  });

  const [senderName, setSenderName] = useState<string>(() => {
    const params = new URLSearchParams(window.location.search);
    return (params.get('by') || 'Som').trim().slice(0, 24) || 'Som';
  });

  // Live countdown state — checks real local time to Jan 1, 2027 00:00:00
  const [countdown, setCountdown] = useState<CountdownParts>(() => computeCountdown());
  const isBeforeMidnight = countdown.remainingMs > 0;

  // Start in celebration mode directly so the video choreography always plays immediately,
  // while allowing one-tap toggle into Live Countdown mode before midnight (and auto-launching at 00:00!).
  const [countdownMode, setCountdownMode] = useState<boolean>(false);

  const timeRef = useRef<number>(0);
  const [currentTime, setCurrentTime] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(true);
  const [isMuted, setIsMuted] = useState<boolean>(true);
  const [musicPromptDismissed, setMusicPromptDismissed] = useState<boolean>(false);
  const [resetNonce, setResetNonce] = useState<number>(0);
  const [wishNonce, setWishNonce] = useState<number>(0);
  const [wishBannerVisible, setWishBannerVisible] = useState<boolean>(false);
  const wishTimerRef = useRef<number | null>(null);
  const [vnOpen, setVnOpen] = useState<boolean>(false);
  const wasMusicOnBeforeMediaRef = useRef<boolean>(false);

  // Tick live countdown every 1s & auto-launch fireworks the exact moment midnight strikes!
  useEffect(() => {
    const id = window.setInterval(() => {
      const next = computeCountdown();
      setCountdown(next);
      if (next.remainingMs <= 0 && countdownMode) {
        setCountdownMode(false);
        timeRef.current = 0;
        setCurrentTime(0);
        setResetNonce((n) => n + 1);
        setIsPlaying(true);
        triggerHaptic([35, 50, 60]);
      }
    }, 1000);
    return () => window.clearInterval(id);
  }, [countdownMode]);

  // Master synchronized animation clock feeding both Canvas 2D and UI overlays
  useEffect(() => {
    let rafId = 0;
    let lastStamp = performance.now();
    let lastUiUpdate = 0;

    const tick = (now: number) => {
      const rawDt = (now - lastStamp) / 1000;
      lastStamp = now;
      const dt = Math.min(rawDt, 0.05);

      if (isPlaying && !countdownMode) {
        timeRef.current += dt;
      }

      if (now - lastUiUpdate > 32) {
        setCurrentTime(timeRef.current);
        lastUiUpdate = now;
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying, countdownMode]);

  useEffect(() => {
    return () => {
      audio.dispose();
      if (wishTimerRef.current) window.clearTimeout(wishTimerRef.current);
    };
  }, [audio]);

  const handleSendWish = useCallback(() => {
    triggerHaptic([20, 35, 25]);
    setWishNonce((n) => n + 1);
    audio.playWishChime();
    setWishBannerVisible(true);
    if (wishTimerRef.current) window.clearTimeout(wishTimerRef.current);
    wishTimerRef.current = window.setTimeout(() => {
      setWishBannerVisible(false);
    }, 4200);
  }, [audio]);

  const handleMediaActiveChange = useCallback(
    (active: boolean) => {
      if (active) {
        if (audio.isEnabled()) {
          wasMusicOnBeforeMediaRef.current = true;
          audio.setEnabled(false);
        }
      } else if (wasMusicOnBeforeMediaRef.current) {
        wasMusicOnBeforeMediaRef.current = false;
        audio.setEnabled(true);
        setIsMuted(false);
      }
    },
    [audio]
  );

  const handleCelebrateBurst = useCallback(() => {
    setWishNonce((n) => n + 1);
  }, []);

  const handleEnableMusic = useCallback(() => {
    triggerHaptic(30);
    setIsMuted(false);
    setMusicPromptDismissed(true);
    audio.setEnabled(true);
  }, [audio]);

  const handleTogglePlay = useCallback(() => {
    setIsPlaying((prev) => !prev);
  }, []);

  const handleReplay = useCallback(() => {
    setCountdownMode(false);
    timeRef.current = 0;
    setCurrentTime(0);
    setResetNonce((n) => n + 1);
    setIsPlaying(true);
  }, []);

  const handleSeek = useCallback((nextTime: number) => {
    timeRef.current = Math.max(0, nextTime);
    setCurrentTime(timeRef.current);
    setResetNonce((n) => n + 1);
  }, []);

  const handlePrevChapter = useCallback(() => {
    const t = timeRef.current;
    let target = 0;
    for (let i = CHAPTERS.length - 1; i >= 0; i--) {
      if (CHAPTERS[i] < t - 0.6) {
        target = CHAPTERS[i];
        break;
      }
    }
    handleSeek(target);
  }, [handleSeek]);

  const handleNextChapter = useCallback(() => {
    const t = timeRef.current;
    let target = CHAPTERS[CHAPTERS.length - 1];
    for (const ch of CHAPTERS) {
      if (ch > t + 0.35) {
        target = ch;
        break;
      }
    }
    handleSeek(target);
  }, [handleSeek]);

  const handleToggleMute = useCallback(() => {
    setMusicPromptDismissed(true);
    setIsMuted((prev) => {
      const nextMuted = !prev;
      audio.setEnabled(!nextMuted);
      return nextMuted;
    });
  }, [audio]);

  const handleChangeNames = useCallback((toVal: string, byVal: string) => {
    setRecipient(toVal);
    setSenderName(byVal);
  }, []);

  // Keyboard shortcuts: Space = Play/Pause, R = Replay, M = Mute, ArrowRight/Left = Skip
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.code === 'Space') {
        e.preventDefault();
        handleTogglePlay();
      } else if (e.key === 'r' || e.key === 'R') {
        handleReplay();
      } else if (e.key === 'm' || e.key === 'M') {
        handleToggleMute();
      } else if (e.key === 'ArrowRight' && !countdownMode) {
        handleNextChapter();
      } else if (e.key === 'ArrowLeft' && !countdownMode) {
        handlePrevChapter();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [countdownMode, handleNextChapter, handlePrevChapter, handleReplay, handleToggleMute, handleTogglePlay]);

  // Shareable WhatsApp link with warm personalized message
  const shareUrl = useMemo(() => {
    try {
      const url = new URL(window.location.href);
      if (recipient.trim()) url.searchParams.set('to', recipient.trim());
      else url.searchParams.delete('to');
      if (senderName.trim()) url.searchParams.set('by', senderName.trim());
      else url.searchParams.delete('by');
      return url.toString();
    } catch {
      return window.location.href;
    }
  }, [recipient, senderName]);

  const whatsappHref = useMemo(() => {
    const greeting = recipient.trim()
      ? `Happy New Year 2027, ${recipient.trim()}! ✨🎆`
      : 'Happy New Year 2027! ✨🎆';
    const msg = `${greeting}\nI wished you Happy New Year 2,027 times in 60 languages — tap to watch:\n${shareUrl}\n— ${senderName}`;
    return `https://wa.me/?text=${encodeURIComponent(msg)}`;
  }, [recipient, senderName, shareUrl]);

  // Headline transitions matching exact video choreography
  const slideProgress = easeOutCubic(
    (currentTime - TIMELINE.introHoldEnd) /
      (TIMELINE.headlineSlideEnd - TIMELINE.introHoldEnd)
  );
  const finaleProgress = easeOutCubic((currentTime - TIMELINE.finaleHeadlineSwap) / 0.65);
  const povTranslateY = (1 - slideProgress) * 33;

  const povText = recipient.trim()
    ? `POV: I wished ${recipient.trim()}`
    : 'POV: I wished you';

  const isFinale = !countdownMode && currentTime >= 12.9;

  return (
    <main className="relative w-full h-dvh overflow-hidden bg-[#060714] select-none">
      {/* Full-viewport 60fps night sky, typewriter wishes, sphere, fireworks, skyline, soft blurred water reflections & 2027 mosaic */}
      <NewYearCanvas
        timeRef={timeRef}
        resetNonce={resetNonce}
        wishNonce={wishNonce}
        isPlaying={isPlaying}
        audio={audio}
        customRecipient={recipient}
        countdownMode={countdownMode}
      />

      {/* Tap-to-Start Emotional Lo-fi Piano Pill (corner top-left, subtle & disappears on tap) */}
      {isMuted && !musicPromptDismissed && (
        <button
          type="button"
          onClick={handleEnableMusic}
          className="fixed top-3.5 left-3.5 sm:top-4 sm:left-5 z-30 inline-flex items-center gap-2 px-3.5 py-2 rounded-full bg-[#0b0f22]/72 hover:bg-[#171f42]/90 border border-amber-300/35 text-amber-200 text-[11.5px] font-medium backdrop-blur-md shadow-[0_6px_24px_rgba(0,0,0,0.45)] transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/70"
        >
          <Music className="w-3.5 h-3.5" />
          <span className="whitespace-nowrap">Tap for music</span>
        </button>
      )}

      {/* LIVE COUNTDOWN TO 2027 MODE (optional toggle before midnight, auto-launches celebration at 00:00!) */}
      {countdownMode ? (
        <section className="fixed inset-0 z-20 flex flex-col items-center justify-center px-5 pb-20 text-center pointer-events-none">
          <p className="text-xs sm:text-sm font-medium tracking-widest text-amber-200/80 mb-3">
            Counting down to midnight
          </p>
          <h1 className="font-bold tracking-tight text-white headline-glow text-[clamp(1.75rem,5vw,3.1rem)] mb-7">
            <span className="gold-gradient-text">Welcome 2027</span>
          </h1>

          <div className="flex items-center gap-3 sm:gap-5 tabular-nums font-mono">
            {[
              { val: pad2(countdown.days), label: 'days' },
              { val: pad2(countdown.hours), label: 'hrs' },
              { val: pad2(countdown.minutes), label: 'min' },
              { val: pad2(countdown.seconds), label: 'sec' },
            ].map((item, idx) => (
              <div key={item.label} className="flex items-center gap-3 sm:gap-5">
                <div className="flex flex-col items-center min-w-[54px] sm:min-w-[74px]">
                  <span className="text-[clamp(1.9rem,6vw,3.6rem)] font-semibold text-white leading-none headline-glow">
                    {item.val}
                  </span>
                  <span className="mt-1.5 text-[11px] text-slate-300/75 tracking-wider">
                    {item.label}
                  </span>
                </div>
                {idx < 3 && (
                  <span className="text-2xl sm:text-4xl text-amber-300/50 -mt-5">:</span>
                )}
              </div>
            ))}
          </div>

          <button
            type="button"
            onClick={() => {
              triggerHaptic(30);
              handleReplay();
            }}
            className="pointer-events-auto mt-9 inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-amber-400 hover:bg-amber-300 text-[#090b17] text-xs sm:text-sm font-semibold shadow-[0_8px_28px_rgba(245,171,61,0.32)] transition-colors cursor-pointer"
          >
            <Sparkles className="w-4 h-4" />
            Watch Celebration Now
          </button>

          <p className="mt-5 text-[11px] text-white/50 tracking-wide">
            Tap anywhere in the starry sky for fireworks
          </p>
        </section>
      ) : (
        <>
          {/* Exact Top Headline Transition Layer with Smooth Blur Cross-Fade */}
          <header className="fixed inset-x-0 top-[7.5vh] sm:top-[8.5vh] z-20 flex flex-col items-center justify-center px-4 text-center pointer-events-none">
            <div
              style={{
                transform: `translate3d(0, ${povTranslateY.toFixed(2)}vh, 0)`,
                opacity: 1 - finaleProgress,
                filter: finaleProgress > 0.02 ? `blur(${(finaleProgress * 8).toFixed(1)}px)` : 'none',
              }}
              className="will-change-transform"
            >
              <h1 className="font-bold tracking-tight text-white headline-glow leading-[1.2] text-[clamp(1.45rem,4.4vw,2.65rem)] text-balance">
                <span className="block">{povText}</span>
                <span className="block mt-0.5">
                  <span className="gold-gradient-text">Happy New Year</span>{' '}
                  <span className="text-white tabular-nums">2,027 times</span>
                </span>
              </h1>
            </div>

            {/* Finale Headline Blur Reveal (00:13 – 00:16+) */}
            <div
              style={{
                opacity: finaleProgress,
                transform: `translate3d(0, ${((1 - finaleProgress) * 16).toFixed(1)}px, 0) scale(${(
                  0.94 +
                  finaleProgress * 0.06
                ).toFixed(3)})`,
                filter:
                  finaleProgress < 0.98
                    ? `blur(${((1 - finaleProgress) * 8).toFixed(1)}px)`
                    : 'none',
              }}
              className="absolute inset-x-0 top-1/2 -translate-y-1/2 flex flex-col items-center px-4 pointer-events-none will-change-transform"
            >
              <h2 className="font-bold tracking-tight text-white finale-headline-glow text-[clamp(2rem,5.4vw,3.45rem)] leading-tight">
                Happy New Year
              </h2>
              {recipient.trim() && (
                <p className="mt-0.5 text-sm sm:text-base font-medium text-amber-200/90 tracking-wide">
                  for {recipient.trim()}
                </p>
              )}
            </div>
          </header>

          {/* Bottom Docked Synchronized Code Terminal (new_year_2027.py) + 2026 stats + Finale Actions + Warm Signature */}
          <section className="fixed inset-x-0 bottom-[2vh] sm:bottom-[2.4vh] z-20 flex flex-col items-center gap-2 pointer-events-none">
            {/* Sweet floating wish confirmation toast */}
            <div
              className={`px-4 py-1.5 rounded-full bg-[#0d1329]/82 border border-amber-300/40 text-amber-100 text-xs font-medium backdrop-blur-xl shadow-[0_8px_30px_rgba(255,188,68,0.28)] transition-all duration-500 ${
                wishBannerVisible
                  ? 'opacity-100 translate-y-0 scale-100'
                  : 'opacity-0 translate-y-2 scale-95 pointer-events-none'
              }`}
            >
              Make a wish for 2027! ✨
            </div>

            {/* One-Click Voice Note, Send a Wish, Replay & WhatsApp Share row right on the Finale */}
            <div
              className={`flex flex-wrap items-center justify-center gap-2 mb-0.5 px-3 transition-all duration-700 ${
                isFinale
                  ? 'opacity-100 translate-y-0 pointer-events-auto'
                  : 'opacity-0 translate-y-2 pointer-events-none'
              }`}
            >
              <button
                type="button"
                onClick={() => {
                  triggerHaptic(30);
                  setVnOpen(true);
                }}
                className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-gradient-to-r from-amber-300 via-amber-400 to-yellow-200 hover:brightness-110 text-[#120d04] text-xs font-semibold shadow-[0_6px_26px_rgba(245,179,66,0.42)] transition-all cursor-pointer"
              >
                <Mic className="w-3.5 h-3.5" />
                Play My VN
              </button>

              <button
                type="button"
                onClick={handleSendWish}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-amber-300/18 hover:bg-amber-300/28 border border-amber-300/40 text-amber-100 text-xs font-medium backdrop-blur-md shadow-[0_6px_22px_rgba(245,179,66,0.18)] transition-all cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                Send a Wish
              </button>

              <button
                type="button"
                onClick={() => {
                  triggerHaptic(30);
                  handleReplay();
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#0a0d1d]/78 hover:bg-[#161c38]/90 border border-white/18 text-white/95 text-xs font-medium backdrop-blur-md shadow-[0_6px_22px_rgba(0,0,0,0.45)] transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Replay
              </button>

              <a
                href={whatsappHref}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => triggerHaptic(30)}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#25D366]/90 hover:bg-[#22c35e] text-[#051a0d] text-xs font-semibold shadow-[0_6px_22px_rgba(37,211,102,0.28)] transition-colors cursor-pointer"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                WhatsApp
              </a>
            </div>

            <CodeTerminal currentTime={currentTime} customRecipient={recipient} />

            {/* Subtle footer with tap/swipe hint + warm sender credit */}
            <footer className="flex flex-wrap items-center justify-center gap-x-2.5 gap-y-0.5 px-4 text-[11px] tracking-wide text-white/55">
              {isFinale && (
                <>
                  <span className="text-white/45">Tap or swipe the sky to launch rockets</span>
                  <span aria-hidden="true" className="text-white/25">·</span>
                </>
              )}
              <span>— Made with ❤️ by {senderName}</span>
            </footer>
          </section>
        </>
      )}

      {/* Minimal Corner Playback, Chapter Skip, Countdown Toggle & Personalization */}
      <TimelineControls
        currentTime={currentTime}
        isPlaying={isPlaying}
        isMuted={isMuted}
        countdownMode={countdownMode}
        isBeforeMidnight={isBeforeMidnight}
        recipient={recipient}
        senderName={senderName}
        onTogglePlay={handleTogglePlay}
        onReplay={handleReplay}
        onToggleMute={handleToggleMute}
        onPrevChapter={handlePrevChapter}
        onNextChapter={handleNextChapter}
        onToggleCountdown={() => {
          setCountdownMode((prev) => !prev);
          if (countdownMode) {
            handleReplay();
          }
        }}
        onSeek={handleSeek}
        onChangeNames={handleChangeNames}
      />
      {/* Animated Voice Note -> Auto Final Video Clip Finale Overlay */}
      <VoiceNoteFinale
        open={vnOpen}
        senderName={senderName}
        onClose={() => setVnOpen(false)}
        onReplayAll={handleReplay}
        onMediaActiveChange={handleMediaActiveChange}
        onCelebrateBurst={handleCelebrateBurst}
      />
    </main>
  );
}
