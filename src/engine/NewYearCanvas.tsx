import { useEffect, useRef } from 'react';
import {
  TIMELINE,
  TYPE_SEQUENCE_TIMINGS,
  WISHES,
} from '../data/wishes';
import {
  BuildingDef,
  TargetPoint,
  buildSkylineCanvas,
  generateBuildings,
  sampleHeartTargets,
  sampleTextTargets,
} from './skyline';
import { CelebrationAudio } from './audio';
import { triggerHaptic } from '../utils/haptics';

interface NewYearCanvasProps {
  /** Shared live timeline clock ref (seconds from 0) so canvas runs at 60fps without React re-renders */
  timeRef: React.MutableRefObject<number>;
  /** Incremented whenever user scrubs or replays so transient bursts reset cleanly */
  resetNonce: number;
  /** Incremented whenever user taps "Send a Wish ✨" to launch a glowing sky lantern & shooting star */
  wishNonce: number;
  /** Whether animation is actively advancing */
  isPlaying: boolean;
  /** Audio controller */
  audio: CelebrationAudio;
  /** Optional custom wish appended on interactive sky click */
  customRecipient?: string;
  /** When true, displays calm starry night + skyline + interactive tap fireworks behind live countdown */
  countdownMode?: boolean;
}

interface Star {
  x: number;
  y: number;
  r: number;
  alpha: number;
  phase: number;
  speed: number;
  warm: boolean;
  depth: number; // 0.3 (far) .. 1.0 (near) for parallax
}

interface BokehOrb {
  x: number;
  y: number;
  r: number;
  alpha: number;
  vx: number;
  vy: number;
  hue: 'gold' | 'amber' | 'cyan' | 'cream';
  depth: number;
  phase: number;
}

interface SphereNode {
  text: string;
  baseX: number;
  baseY: number;
  baseZ: number;
  fontSizeFactor: number;
  brightness: number;
}

interface TextRay {
  angle: number;
  text: string;
  distFactor: number;
  speed: number;
  fontSize: number;
  color: string;
  twinkleOffset: number;
}

interface SparkParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  maxLife: number;
  size: number;
  color: string;
  gravity: number;
  isWillow?: boolean;
}

interface TextBurst {
  id: string;
  spawnTime: number;
  cx: number; // normalized 0..1
  cy: number; // normalized 0..1
  radiusScale: number;
  duration: number;
  palette: 'gold' | 'crimson' | 'champagne' | 'amber' | 'rose' | 'cyan';
  rays: TextRay[];
  sparks: SparkParticle[];
  isHeart?: boolean;
  fromSphere?: boolean;
}

interface Rocket {
  id: string;
  spawnTime: number;
  duration: number;
  startX: number; // normalized 0..1
  targetX: number; // normalized 0..1
  targetY: number; // normalized 0..1
  palette: TextBurst['palette'];
  color: string;
  exploded: boolean;
  customText?: string;
}

interface WishLantern {
  spawnTime: number;
  startX: number; // normalized
  driftAmp: number;
  driftFreq: number;
  speed: number;
  scale: number;
  phase: number;
}

interface ShootingStar {
  spawnTime: number;
  duration: number;
  startX: number;
  startY: number;
  vx: number;
  vy: number;
}

interface CoalesceParticle {
  target: TargetPoint;
  startX: number;
  startY: number;
  ctrlX: number;
  ctrlY: number;
  delay: number;
  duration: number;
}

const PALETTES: Record<
  TextBurst['palette'],
  { core: string; ray: string; glow: string; sparkColors: string[] }
> = {
  gold: {
    core: '#fff7d6',
    ray: '#ffd271',
    glow: 'rgba(255, 196, 78, 0.34)',
    sparkColors: ['#fff6cc', '#ffd26b', '#f59e0b', '#fbbf24'],
  },
  crimson: {
    core: '#ffe0db',
    ray: '#ff6b5b',
    glow: 'rgba(255, 88, 72, 0.30)',
    sparkColors: ['#ffe4df', '#ff6454', '#ef4444', '#fca5a5'],
  },
  champagne: {
    core: '#ffffff',
    ray: '#fff1cc',
    glow: 'rgba(255, 244, 212, 0.32)',
    sparkColors: ['#ffffff', '#fef3c7', '#fde68a', '#e2e8f0'],
  },
  amber: {
    core: '#ffedc2',
    ray: '#ffaa44',
    glow: 'rgba(255, 162, 52, 0.30)',
    sparkColors: ['#ffefc7', '#ffb14d', '#f97316', '#fcd34d'],
  },
  rose: {
    core: '#fff0f2',
    ray: '#ff96a8',
    glow: 'rgba(255, 132, 160, 0.28)',
    sparkColors: ['#ffffff', '#ffc2d1', '#ffd6a5', '#fb7185'],
  },
  cyan: {
    core: '#e6fcff',
    ray: '#7de4ff',
    glow: 'rgba(102, 218, 255, 0.26)',
    sparkColors: ['#ffffff', '#a5f3fc', '#67e8f9', '#fef08a'],
  },
};

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function easeOutCubic(t: number): number {
  const c = clamp01(t);
  return 1 - Math.pow(1 - c, 3);
}

function easeInOutCubic(t: number): number {
  const c = clamp01(t);
  return c < 0.5 ? 4 * c * c * c : 1 - Math.pow(-2 * c + 2, 3) / 2;
}

function easeOutQuint(t: number): number {
  const c = clamp01(t);
  return 1 - Math.pow(1 - c, 5);
}

function createSeededRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s |= 0;
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Generates a true 3D Fibonacci-lattice sphere containing all 60 languages.
 */
function build3DSphereNodes(): SphereNode[] {
  const rng = createSeededRng(602027);
  const nodes: SphereNode[] = [];
  const total = WISHES.length;
  const goldenAngle = Math.PI * (3 - Math.sqrt(5));

  for (let i = 0; i < total; i++) {
    const y = 1 - (i / Math.max(1, total - 1)) * 2; // 1 .. -1
    const ringRadius = Math.sqrt(Math.max(0, 1 - y * y));
    const theta = goldenAngle * i;
    const x = Math.cos(theta) * ringRadius;
    const z = Math.sin(theta) * ringRadius;

    nodes.push({
      text: WISHES[i].text,
      baseX: x,
      baseY: y,
      baseZ: z,
      fontSizeFactor: 0.88 + rng() * 0.28,
      brightness: 0.72 + rng() * 0.28,
    });
  }
  return nodes;
}

function createBurst(
  id: string,
  spawnTime: number,
  cx: number,
  cy: number,
  radiusScale: number,
  duration: number,
  palette: TextBurst['palette'],
  rayCount: number,
  seed: number,
  options?: { isHeart?: boolean; fromSphere?: boolean; willowCount?: number; customText?: string }
): TextBurst {
  const rng = createSeededRng(seed);
  const pal = PALETTES[palette];
  const rays: TextRay[] = [];

  for (let i = 0; i < rayCount; i++) {
    const baseAngle = (i / rayCount) * Math.PI * 2;
    const jitter = (rng() - 0.5) * (Math.PI / rayCount) * 0.65;
    const wishEntry = WISHES[Math.floor(rng() * WISHES.length)];
    const label =
      options?.customText && i % 4 === 0 ? options.customText : wishEntry.text;
    rays.push({
      angle: baseAngle + jitter,
      text: label,
      distFactor: 0.72 + rng() * 0.42,
      speed: 0.85 + rng() * 0.35,
      fontSize: 0.8 + rng() * 0.42,
      color: rng() > 0.25 ? pal.ray : pal.core,
      twinkleOffset: rng() * Math.PI * 2,
    });
  }

  const sparks: SparkParticle[] = [];
  const sparkCount = options?.willowCount ?? 64;
  for (let i = 0; i < sparkCount; i++) {
    const angle = rng() * Math.PI * 2;
    const speed = (0.35 + rng() * 0.95) * radiusScale;
    const isWillow = i < Math.floor(sparkCount * 0.46);
    sparks.push({
      x: 0,
      y: 0,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      maxLife: isWillow ? duration * (0.85 + rng() * 0.35) : duration * (0.55 + rng() * 0.3),
      size: isWillow ? 1.5 + rng() * 1.6 : 1.0 + rng() * 1.4,
      color: pal.sparkColors[Math.floor(rng() * pal.sparkColors.length)],
      gravity: isWillow ? 0.16 : 0.09,
      isWillow,
    });
  }

  return {
    id,
    spawnTime,
    cx,
    cy,
    radiusScale,
    duration,
    palette,
    rays,
    sparks,
    isHeart: options?.isHeart,
    fromSphere: options?.fromSphere,
  };
}

function buildChoreographedBursts(): TextBurst[] {
  return [
    createBurst('sphere-boom', TIMELINE.explodeStart, 0.5, 0.34, 1.08, 3.6, 'gold', 54, 1001, {
      fromSphere: true,
      willowCount: 94,
    }),
    createBurst('left-red-1', 7.12, 0.25, 0.37, 0.72, 3.1, 'crimson', 38, 1002, {
      willowCount: 64,
    }),
    createBurst('right-champagne-1', 7.62, 0.76, 0.35, 0.78, 3.2, 'champagne', 40, 1003, {
      willowCount: 72,
    }),
    createBurst('center-amber-1', 8.32, 0.63, 0.38, 0.88, 3.25, 'amber', 44, 1004, {
      willowCount: 78,
    }),
    createBurst('peak-white-gold', 9.02, 0.44, 0.29, 0.96, 3.4, 'champagne', 46, 1005, {
      willowCount: 84,
    }),
    createBurst('far-right-red', 9.52, 0.81, 0.43, 0.74, 3.2, 'crimson', 34, 1006, {
      willowCount: 56,
    }),
    createBurst('far-left-gold', 9.88, 0.19, 0.42, 0.82, 3.25, 'gold', 38, 1007, {
      willowCount: 68,
    }),
    createBurst('heart-center', TIMELINE.heartBurstTime, 0.5, 0.36, 0.94, 3.3, 'rose', 32, 1008, {
      isHeart: true,
      willowCount: 72,
    }),
    createBurst('finale-willow-l', 11.88, 0.24, 0.32, 1.04, 4.4, 'gold', 42, 1009, {
      willowCount: 96,
    }),
    createBurst('finale-willow-r', 12.18, 0.76, 0.31, 1.04, 4.4, 'amber', 42, 1010, {
      willowCount: 96,
    }),
    createBurst('finale-willow-c', 12.55, 0.5, 0.26, 0.92, 4.3, 'champagne', 36, 1011, {
      willowCount: 82,
    }),
  ];
}

export function NewYearCanvas({
  timeRef,
  resetNonce,
  wishNonce,
  isPlaying,
  audio,
  customRecipient,
  countdownMode = false,
}: NewYearCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const isPlayingRef = useRef(isPlaying);
  const recipientRef = useRef(customRecipient);
  const countdownModeRef = useRef(countdownMode);

  useEffect(() => {
    isPlayingRef.current = isPlaying;
  }, [isPlaying]);

  useEffect(() => {
    recipientRef.current = customRecipient;
  }, [customRecipient]);

  useEffect(() => {
    countdownModeRef.current = countdownMode;
  }, [countdownMode]);

  const stateRef = useRef<{
    w: number;
    h: number;
    dpr: number;
    horizonY: number;
    stars: Star[];
    bokeh: BokehOrb[];
    buildings: BuildingDef[];
    skylineCanvas: HTMLCanvasElement | null;
    sphereNodes: SphereNode[];
    choreoBursts: TextBurst[];
    extraBursts: TextBurst[];
    rockets: Rocket[];
    lanterns: WishLantern[];
    shootingStars: ShootingStar[];
    coalesce: CoalesceParticle[];
    heartPts: Array<{ x: number; y: number }>;
    firedBursts: Set<string>;
    lastTypeTickCount: number;
    chimePlayed: boolean;
    nextAmbientTime: number;
    parallaxTargetX: number;
    parallaxTargetY: number;
    parallaxX: number;
    parallaxY: number;
  }>({
    w: 1280,
    h: 720,
    dpr: 1,
    horizonY: 540,
    stars: [],
    bokeh: [],
    buildings: generateBuildings(),
    skylineCanvas: null,
    sphereNodes: build3DSphereNodes(),
    choreoBursts: buildChoreographedBursts(),
    extraBursts: [],
    rockets: [],
    lanterns: [],
    shootingStars: [],
    coalesce: [],
    heartPts: [],
    firedBursts: new Set(),
    lastTypeTickCount: 0,
    chimePlayed: false,
    nextAmbientTime: 14.3,
    parallaxTargetX: 0,
    parallaxTargetY: 0,
    parallaxX: 0,
    parallaxY: 0,
  });

  // Reset transient effects on scrub/replay
  useEffect(() => {
    const s = stateRef.current;
    s.firedBursts.clear();
    s.extraBursts = [];
    s.rockets = [];
    s.lastTypeTickCount = 0;
    s.chimePlayed = false;
    s.nextAmbientTime = Math.max(14.3, timeRef.current + 1.8);
  }, [resetNonce, timeRef]);

  // Launch a glowing Wish Lantern + golden Shooting Star whenever "Send a Wish ✨" is tapped
  useEffect(() => {
    if (wishNonce <= 0) return;
    const s = stateRef.current;
    const nowT = timeRef.current;

    s.lanterns.push({
      spawnTime: nowT,
      startX: 0.24 + Math.random() * 0.52,
      driftAmp: 16 + Math.random() * 26,
      driftFreq: 0.55 + Math.random() * 0.35,
      speed: 0.055 + Math.random() * 0.022,
      scale: 0.88 + Math.random() * 0.36,
      phase: Math.random() * Math.PI * 2,
    });
    if (s.lanterns.length > 10) s.lanterns.shift();

    s.shootingStars.push({
      spawnTime: nowT,
      duration: 1.45,
      startX: 0.1 + Math.random() * 0.35,
      startY: 0.07 + Math.random() * 0.16,
      vx: 0.52 + Math.random() * 0.18,
      vy: 0.19 + Math.random() * 0.08,
    });
    if (s.shootingStars.length > 5) s.shootingStars.shift();
  }, [wishNonce, timeRef]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) return;

    const rebuildAssets = () => {
      const rect = canvas.getBoundingClientRect();
      const w = Math.max(320, Math.round(rect.width));
      const h = Math.max(400, Math.round(rect.height));
      const dpr = Math.min(window.devicePixelRatio || 1, 2);

      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const s = stateRef.current;
      s.w = w;
      s.h = h;
      s.dpr = dpr;
      s.horizonY = Math.round(h * 0.72);

      // Depth-layered twinkling starfield for parallax
      const starRng = createSeededRng(202799);
      const starCount = Math.min(260, Math.round((w * h) / 4600));
      s.stars = [];
      for (let i = 0; i < starCount; i++) {
        const depth = 0.25 + starRng() * 0.75;
        s.stars.push({
          x: starRng() * w,
          y: starRng() * (h * 0.78),
          r: (0.45 + starRng() * 1.35) * (0.6 + depth * 0.55),
          alpha: 0.22 + starRng() * 0.72,
          phase: starRng() * Math.PI * 2,
          speed: 0.8 + starRng() * 1.9,
          warm: starRng() > 0.58,
          depth,
        });
      }

      // Soft warm golden & amber bokeh dust circles floating in depth
      const bokehRng = createSeededRng(884422);
      const hues: BokehOrb['hue'][] = ['gold', 'amber', 'cream', 'cyan'];
      s.bokeh = [];
      const bokehCount = Math.min(24, Math.max(12, Math.round(w / 70)));
      for (let i = 0; i < bokehCount; i++) {
        const depth = 0.35 + bokehRng() * 0.65;
        s.bokeh.push({
          x: bokehRng() * w,
          y: bokehRng() * (h * 0.76),
          r: 18 + bokehRng() * 54,
          alpha: 0.025 + bokehRng() * 0.045,
          vx: (bokehRng() - 0.5) * 8,
          vy: -4 - bokehRng() * 7,
          hue: hues[Math.floor(bokehRng() * (bokehRng() > 0.82 ? 4 : 3))],
          depth,
          phase: bokehRng() * Math.PI * 2,
        });
      }

      const maxSkylineH = Math.round(Math.min(h * 0.24, Math.max(108, w * 0.19)));
      s.skylineCanvas = buildSkylineCanvas(w, maxSkylineH, s.buildings);

      // Giant golden "2027" mosaic particles
      const fontSize = Math.round(Math.min(w * 0.26, h * 0.26, 250));
      const targetCenterY = Math.round(h * 0.365);
      const targets = sampleTextTargets('2027', w / 2, targetCenterY, w * 0.92, fontSize);
      const cRng = createSeededRng(772027);
      s.coalesce = targets.map((target) => {
        const angle = cRng() * Math.PI * 2;
        const spread = Math.max(w, h) * (0.28 + cRng() * 0.36);
        const startX = w / 2 + Math.cos(angle) * spread;
        const startY = targetCenterY + Math.sin(angle) * spread * 0.72;
        const ctrlAngle = angle + (cRng() - 0.5) * 1.1;
        const ctrlR = spread * (0.35 + cRng() * 0.35);
        return {
          target,
          startX,
          startY,
          ctrlX: w / 2 + Math.cos(ctrlAngle) * ctrlR,
          ctrlY: targetCenterY + Math.sin(ctrlAngle) * ctrlR * 0.65,
          delay: cRng() * 0.65,
          duration: 1.05 + cRng() * 0.55,
        };
      });

      const heartScale = Math.min(w, h) * 0.0086;
      s.heartPts = sampleHeartTargets(w / 2, h * 0.35, heartScale, 112);
    };

    rebuildAssets();
    const ro = new ResizeObserver(rebuildAssets);
    ro.observe(canvas);

    // Subtle parallax from mouse movement on desktop
    const handleMouseMove = (e: MouseEvent) => {
      const s = stateRef.current;
      const nx = (e.clientX / Math.max(1, window.innerWidth) - 0.5) * 2;
      const ny = (e.clientY / Math.max(1, window.innerHeight) - 0.5) * 2;
      s.parallaxTargetX = nx * 24;
      s.parallaxTargetY = ny * 16;
    };
    window.addEventListener('mousemove', handleMouseMove, { passive: true });

    // Subtle parallax from mobile tilt (DeviceOrientationEvent)
    const handleTilt = (e: DeviceOrientationEvent) => {
      if (e.gamma === null || e.beta === null) return;
      const s = stateRef.current;
      const gx = Math.max(-25, Math.min(25, e.gamma)) / 25;
      const by = Math.max(-25, Math.min(25, e.beta - 45)) / 25;
      s.parallaxTargetX = gx * 26;
      s.parallaxTargetY = by * 16;
    };
    window.addEventListener('deviceorientation', handleTilt, { passive: true });

    // Launch real ascending rockets with spark trails on tap OR swipe!
    let isDragging = false;
    let lastLaunchMs = 0;

    const launchRocketAt = (clientX: number, clientY: number, isSwipe: boolean) => {
      const inCountdown = countdownModeRef.current;
      if (!inCountdown && timeRef.current < TIMELINE.explodeStart - 0.5) return;
      const nowMs = performance.now();
      if (isSwipe && nowMs - lastLaunchMs < 240) return;
      lastLaunchMs = nowMs;

      const rect = canvas.getBoundingClientRect();
      const nx = clamp01((clientX - rect.left) / rect.width);
      const ny = clamp01((clientY - rect.top) / rect.height);
      if (ny > 0.7) return;

      const palettes: TextBurst['palette'][] = ['gold', 'crimson', 'champagne', 'amber', 'rose', 'cyan'];
      const chosen = palettes[Math.floor(Math.random() * palettes.length)];
      const customText = recipientRef.current?.trim()
        ? `Happy New Year, ${recipientRef.current.trim()}!`
        : undefined;

      const startX = nx + (Math.random() - 0.5) * 0.08;
      stateRef.current.rockets.push({
        id: `rocket-${nowMs}-${Math.random()}`,
        spawnTime: timeRef.current,
        duration: 0.42 + Math.random() * 0.16,
        startX: clamp01(startX),
        targetX: nx,
        targetY: ny,
        palette: chosen,
        color: PALETTES[chosen].core,
        exploded: false,
        customText,
      });
      if (stateRef.current.rockets.length > 12) {
        stateRef.current.rockets.shift();
      }
      audio.playRocketLaunch();
      triggerHaptic(isSwipe ? 18 : 30);
    };

    const handlePointerDown = (e: PointerEvent) => {
      isDragging = true;
      launchRocketAt(e.clientX, e.clientY, false);
    };
    const handlePointerMove = (e: PointerEvent) => {
      if (!isDragging) return;
      launchRocketAt(e.clientX, e.clientY, true);
    };
    const handlePointerUp = () => {
      isDragging = false;
    };

    canvas.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    window.addEventListener('pointerup', handlePointerUp, { passive: true });
    window.addEventListener('pointercancel', handlePointerUp, { passive: true });

    let rafId = 0;

    const drawFrame = () => {
      const s = stateRef.current;
      const { w, h, horizonY } = s;
      const t = timeRef.current;
      const inCountdown = countdownModeRef.current;

      // Smoothly damp parallax offsets
      s.parallaxX += (s.parallaxTargetX - s.parallaxX) * 0.05;
      s.parallaxY += (s.parallaxTargetY - s.parallaxY) * 0.05;

      // Process launched rockets -> detonate into multilingual text firework bursts at apex!
      for (const r of s.rockets) {
        const age = (t - r.spawnTime) / r.duration;
        if (age >= 1 && !r.exploded) {
          r.exploded = true;
          s.extraBursts.push(
            createBurst(
              `rx-${r.id}`,
              t,
              r.targetX,
              r.targetY,
              0.78 + Math.random() * 0.3,
              3.5,
              r.palette,
              32,
              Math.floor(Math.random() * 1e6),
              { willowCount: 72, customText: r.customText }
            )
          );
          if (s.extraBursts.length > 14) s.extraBursts.shift();
          audio.playFireworkBurst(0.88);
          triggerHaptic(30);
        }
      }
      s.rockets = s.rockets.filter((r) => !r.exploded || t - r.spawnTime < r.duration + 0.15);

      // Ambient continuous golden fireworks after 14.3s
      if (!inCountdown && isPlayingRef.current && t >= s.nextAmbientTime) {
        const palettes: TextBurst['palette'][] = ['gold', 'amber', 'champagne', 'crimson', 'cyan'];
        const p = palettes[Math.floor(Math.random() * palettes.length)];
        const nx = 0.14 + Math.random() * 0.72;
        const ny = 0.19 + Math.random() * 0.27;
        s.extraBursts.push(
          createBurst(
            `ambient-${t.toFixed(2)}`,
            t,
            nx,
            ny,
            0.66 + Math.random() * 0.34,
            3.8,
            p,
            26,
            Math.floor(Math.random() * 1e6),
            { willowCount: 68 }
          )
        );
        if (s.extraBursts.length > 12) s.extraBursts.shift();
        s.nextAmbientTime = t + 1.5 + Math.random() * 1.15;
        audio.playFireworkBurst(0.42);
      }

      // Sync audio SFX & haptics to choreographed milestones
      if (!inCountdown && isPlayingRef.current) {
        if (t >= TIMELINE.typeStart && t <= TIMELINE.typeEnd) {
          let totalChars = 0;
          for (const item of TYPE_SEQUENCE_TIMINGS) {
            if (t >= item.start) {
              const frac = clamp01((t - item.start) / (item.end - item.start));
              totalChars += Math.floor(WISHES[item.wishIndex].text.length * frac);
            }
          }
          if (totalChars > s.lastTypeTickCount) {
            s.lastTypeTickCount = totalChars;
            if (totalChars % 2 === 1) audio.playKeyTick();
          }
        }
        for (const b of s.choreoBursts) {
          if (t >= b.spawnTime && t - b.spawnTime < 0.25 && !s.firedBursts.has(b.id)) {
            s.firedBursts.add(b.id);
            audio.playFireworkBurst(b.id === 'sphere-boom' ? 1.0 : 0.62);
            if (b.id === 'sphere-boom' || b.id === 'heart-center') {
              triggerHaptic(30);
            }
          }
        }
        if (t >= 12.6 && !s.chimePlayed) {
          s.chimePlayed = true;
          audio.playFinaleChime();
          triggerHaptic([25, 45, 45]);
        }
      }

      // 1. Deep midnight sky background
      const skyGrad = ctx.createLinearGradient(0, 0, 0, h);
      skyGrad.addColorStop(0, '#04050d');
      skyGrad.addColorStop(0.55, '#070a19');
      skyGrad.addColorStop(0.75, '#0d1022');
      skyGrad.addColorStop(1, '#080914');
      ctx.fillStyle = skyGrad;
      ctx.fillRect(0, 0, w, h);

      // 2. Parallax Starfield
      for (const st of s.stars) {
        const px = st.x + s.parallaxX * st.depth;
        const py = st.y + s.parallaxY * st.depth;
        const twinkle = 0.55 + 0.45 * Math.sin(t * st.speed + st.phase);
        const alpha = st.alpha * twinkle;
        ctx.fillStyle = st.warm
          ? `rgba(255, 240, 210, ${alpha.toFixed(3)})`
          : `rgba(210, 226, 255, ${alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(px, py, st.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // 3. Floating Warm Bokeh Dust Circles (depth parallax)
      for (const orb of s.bokeh) {
        const driftX = ((orb.x + t * orb.vx) % (w + 120) + (w + 120)) % (w + 120) - 60;
        const driftY = ((orb.y + t * orb.vy) % (h * 0.8 + 100) + (h * 0.8 + 100)) % (h * 0.8 + 100) - 50;
        const bx = driftX + s.parallaxX * orb.depth * 1.45;
        const by = driftY + s.parallaxY * orb.depth * 1.35;
        const pulse = 0.72 + 0.28 * Math.sin(t * 0.9 + orb.phase);
        const g = ctx.createRadialGradient(bx, by, 1, bx, by, orb.r);
        const rgb =
          orb.hue === 'gold'
            ? '255, 214, 120'
            : orb.hue === 'amber'
            ? '255, 170, 74'
            : orb.hue === 'cyan'
            ? '120, 220, 255'
            : '255, 244, 214';
        g.addColorStop(0, `rgba(${rgb}, ${(orb.alpha * pulse).toFixed(4)})`);
        g.addColorStop(0.6, `rgba(${rgb}, ${(orb.alpha * pulse * 0.4).toFixed(4)})`);
        g.addColorStop(1, `rgba(${rgb}, 0)`);
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(bx, by, orb.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // Active bursts
      const activeBursts = (inCountdown ? s.extraBursts : [...s.choreoBursts, ...s.extraBursts]).filter(
        (b) => t >= b.spawnTime && t <= b.spawnTime + b.duration
      );

      // 4. Firework atmospheric blooms behind text & skyline
      let totalGlowIntensity = 0;
      const waterReflectColors: Array<{ x: number; color: string; intensity: number; radius: number }> = [];

      for (const b of activeBursts) {
        const age = (t - b.spawnTime) / b.duration;
        const env = Math.sin(clamp01(age) * Math.PI);
        const bloomAlpha = env * (b.fromSphere ? 0.48 : 0.34);
        const bx = b.cx * w;
        const by = b.cy * h;
        const br = Math.min(w, h) * 0.44 * b.radiusScale * (0.55 + easeOutCubic(age) * 0.65);

        const g = ctx.createRadialGradient(bx, by, 4, bx, by, br);
        const pal = PALETTES[b.palette];
        g.addColorStop(0, pal.glow.replace(/[\d.]+\)$/, `${(bloomAlpha * 1.1).toFixed(3)})`));
        g.addColorStop(0.5, pal.glow.replace(/[\d.]+\)$/, `${(bloomAlpha * 0.45).toFixed(3)})`));
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, w, horizonY + 12);

        totalGlowIntensity += env;
        waterReflectColors.push({
          x: bx,
          color: pal.ray,
          intensity: env * (b.fromSphere ? 0.62 : 0.42),
          radius: br * 0.68,
        });
      }

      // 5. Phase 1: Stacked glowing multilingual typewriter with smooth blur fade-out
      if (!inCountdown && t >= TIMELINE.typeStart - 0.1 && t < TIMELINE.zoomOutStart + 0.65) {
        const fadeOut =
          t > TIMELINE.zoomOutStart
            ? 1 - easeInOutCubic((t - TIMELINE.zoomOutStart) / 0.55)
            : 1;
        drawTypewriterPhase(ctx, t, w, h, fadeOut);
      }

      // 6. Phase 2: TRUE 3D Rotating Glowing Text Sphere (60 Languages) -> Zoom Out to Explosion
      if (!inCountdown && t >= TIMELINE.zoomOutStart && t <= TIMELINE.sphereHoldEnd + 0.3) {
        drawRotating3DSpherePhase(ctx, t, w, h, s.sphereNodes);
      }

      // 7. Shooting Stars (magical streak across upper starry sky)
      for (const ss of s.shootingStars) {
        const age = (t - ss.spawnTime) / ss.duration;
        if (age < 0 || age > 1) continue;
        const headX = (ss.startX + ss.vx * age) * w;
        const headY = (ss.startY + ss.vy * age) * h;
        const tailLen = Math.min(w * 0.18, 175);
        const tailX = headX - (ss.vx / 0.6) * tailLen;
        const tailY = headY - (ss.vy / 0.6) * tailLen;
        const alpha = Math.sin(age * Math.PI);

        const grad = ctx.createLinearGradient(tailX, tailY, headX, headY);
        grad.addColorStop(0, 'rgba(255,255,255,0)');
        grad.addColorStop(0.7, `rgba(255, 224, 150, ${(alpha * 0.72).toFixed(3)})`);
        grad.addColorStop(1, `rgba(255, 255, 255, ${alpha.toFixed(3)})`);
        ctx.save();
        ctx.strokeStyle = grad;
        ctx.lineWidth = 2.2;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(tailX, tailY);
        ctx.lineTo(headX, headY);
        ctx.stroke();

        ctx.fillStyle = `rgba(255, 252, 232, ${alpha.toFixed(3)})`;
        ctx.shadowColor = 'rgba(255, 214, 120, 0.9)';
        ctx.shadowBlur = 12;
        ctx.beginPath();
        ctx.arc(headX, headY, 2.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      s.shootingStars = s.shootingStars.filter((ss) => t - ss.spawnTime < ss.duration + 0.1);

      // 8. Ascending Interactive Rockets with Glowing Spark Trails
      for (const r of s.rockets) {
        const age = clamp01((t - r.spawnTime) / r.duration);
        if (age >= 1) continue;
        const e = easeOutCubic(age);
        const sx = r.startX * w;
        const sy = horizonY + 8;
        const tx = r.targetX * w;
        const ty = r.targetY * h;
        const x = sx + (tx - sx) * e;
        const y = sy + (ty - sy) * e;

        const prevE = easeOutCubic(Math.max(0, age - 0.18));
        const px = sx + (tx - sx) * prevE;
        const py = sy + (ty - sy) * prevE;

        ctx.save();
        const tg = ctx.createLinearGradient(px, py, x, y);
        tg.addColorStop(0, 'rgba(255,200,90,0)');
        tg.addColorStop(0.65, PALETTES[r.palette].ray);
        tg.addColorStop(1, '#ffffff');
        ctx.strokeStyle = tg;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(x, y);
        ctx.stroke();

        // Sparkle particles trailing rocket tail
        for (let k = 0; k < 4; k++) {
          const spFrac = k * 0.25;
          const jx = (Math.random() - 0.5) * 6;
          const jy = (Math.random() - 0.5) * 6;
          ctx.fillStyle = PALETTES[r.palette].core;
          ctx.globalAlpha = 0.75 * (1 - spFrac);
          ctx.beginPath();
          ctx.arc(x + (px - x) * spFrac + jx, y + (py - y) * spFrac + jy, 1.4, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();

        waterReflectColors.push({
          x,
          color: PALETTES[r.palette].ray,
          intensity: 0.25,
          radius: 110,
        });
      }

      // 9. Radiating multilingual text fireworks + golden willow streaks
      if (activeBursts.length > 0) {
        for (const b of activeBursts) {
          drawTextBurst(ctx, b, t, w, h, s.heartPts);
        }
      }

      // 10. Floating Golden Wish Lanterns (rising gracefully above the city skyline)
      for (const l of s.lanterns) {
        const age = t - l.spawnTime;
        if (age < 0 || age > 14) continue;
        const yNorm = 0.69 - age * l.speed;
        if (yNorm < -0.1) continue;
        const x =
          l.startX * w +
          Math.sin(age * l.driftFreq + l.phase) * l.driftAmp;
        const y = yNorm * h;
        const fade = age < 0.7 ? age / 0.7 : yNorm < 0.14 ? clamp01((yNorm + 0.08) / 0.22) : 1;
        const flicker = 0.88 + 0.12 * Math.sin(t * 11 + l.phase);

        ctx.save();
        ctx.globalAlpha = fade;

        // Warm outer halo
        const haloR = 38 * l.scale;
        const hg = ctx.createRadialGradient(x, y, 2, x, y, haloR);
        hg.addColorStop(0, `rgba(255, 224, 145, ${(0.52 * flicker).toFixed(3)})`);
        hg.addColorStop(0.5, `rgba(255, 162, 64, ${(0.22 * flicker).toFixed(3)})`);
        hg.addColorStop(1, 'rgba(255, 140, 40, 0)');
        ctx.fillStyle = hg;
        ctx.beginPath();
        ctx.arc(x, y, haloR, 0, Math.PI * 2);
        ctx.fill();

        // Paper lantern body (cross-browser rounded rectangle fallback)
        const lw = 14 * l.scale;
        const lh = 19 * l.scale;
        const lr = Math.min(5 * l.scale, lw / 2, lh / 2);
        const lx = x - lw / 2;
        const ly = y - lh / 2;
        const lg = ctx.createLinearGradient(x, ly, x, ly + lh);
        lg.addColorStop(0, '#ffefc0');
        lg.addColorStop(0.55, '#ffb74d');
        lg.addColorStop(1, '#f57c00');
        ctx.fillStyle = lg;
        ctx.beginPath();
        if (typeof ctx.roundRect === 'function') {
          ctx.roundRect(lx, ly, lw, lh, lr);
        } else {
          ctx.moveTo(lx + lr, ly);
          ctx.lineTo(lx + lw - lr, ly);
          ctx.quadraticCurveTo(lx + lw, ly, lx + lw, ly + lr);
          ctx.lineTo(lx + lw, ly + lh - lr);
          ctx.quadraticCurveTo(lx + lw, ly + lh, lx + lw - lr, ly + lh);
          ctx.lineTo(lx + lr, ly + lh);
          ctx.quadraticCurveTo(lx, ly + lh, lx, ly + lh - lr);
          ctx.lineTo(lx, ly + lr);
          ctx.quadraticCurveTo(lx, ly, lx + lr, ly);
          ctx.closePath();
        }
        ctx.fill();

        // Bright flame core inside bottom of lantern
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(x, y + lh * 0.18, 2.5 * l.scale * flicker, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();

        waterReflectColors.push({
          x,
          color: '#ffbe66',
          intensity: fade * 0.22 * Math.max(0.25, yNorm),
          radius: 90,
        });
      }
      s.lanterns = s.lanterns.filter((l) => t - l.spawnTime < 14);

      // 11. Swirling golden particles coalesce into sparkling "2027" mosaic
      if (!inCountdown && t >= TIMELINE.coalesceStart - 0.1) {
        drawCoalesce2027(ctx, t, s.coalesce, w, h);
      }

      // 12. Rising illuminated city skyline & realistic soft blurred water reflections
      const skylineReveal = inCountdown
        ? 0.92
        : easeOutCubic((t - (TIMELINE.zoomOutStart + 0.08)) / 1.15);
      if (skylineReveal > 0.005 && s.skylineCanvas) {
        const has2027Glow = !inCountdown && t >= TIMELINE.coalesceStart + 0.5;
        drawSkylineAndWater(
          ctx,
          s.skylineCanvas,
          w,
          h,
          horizonY,
          skylineReveal,
          t,
          waterReflectColors,
          totalGlowIntensity,
          !inCountdown && t >= TIMELINE.sphereFormStart && t < TIMELINE.explodeStart + 0.5,
          has2027Glow ? clamp01((t - (TIMELINE.coalesceStart + 0.5)) / 1.1) : 0
        );
      }

      rafId = requestAnimationFrame(drawFrame);
    };

    rafId = requestAnimationFrame(drawFrame);

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('deviceorientation', handleTilt);
      canvas.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerUp);
    };
  }, [audio, timeRef]);

  return (
    <canvas
      ref={canvasRef}
      className="fixed inset-0 w-full h-full block cursor-crosshair touch-none"
      aria-label="Happy New Year 2027 interactive 3D sphere and fireworks canvas"
    />
  );
}

/**
 * Stacked glowing typewriter wishes with smooth vertical scroll, golden cursor bar,
 * and soft blur fade-out as lines exit upward.
 */
function drawTypewriterPhase(
  ctx: CanvasRenderingContext2D,
  t: number,
  w: number,
  h: number,
  globalAlpha: number
) {
  const fontSize = Math.round(Math.max(25, Math.min(w * 0.056, h * 0.068, 56)));
  const lineSpacing = fontSize * 1.62;
  const centerY = h * 0.44;

  let activeSlot = 0;
  for (let i = 0; i < TYPE_SEQUENCE_TIMINGS.length; i++) {
    if (t >= TYPE_SEQUENCE_TIMINGS[i].start) {
      activeSlot = i;
    }
  }

  let scrollIndex = 0;
  for (let i = 1; i < TYPE_SEQUENCE_TIMINGS.length; i++) {
    const start = TYPE_SEQUENCE_TIMINGS[i].start;
    if (t >= start) {
      scrollIndex += easeOutCubic((t - start) / 0.34);
    }
  }

  ctx.save();
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'center';

  for (let i = 0; i < TYPE_SEQUENCE_TIMINGS.length; i++) {
    const item = TYPE_SEQUENCE_TIMINGS[i];
    if (t < item.start) continue;

    const wish = WISHES[item.wishIndex];
    const progress = clamp01((t - item.start) / (item.end - item.start));
    const charCount = Math.max(1, Math.round(wish.text.length * progress));
    const visibleText = wish.text.slice(0, charCount);

    const distanceAbove = scrollIndex - i;
    if (distanceAbove > 2.4) continue;

    const y = centerY - distanceAbove * lineSpacing;
    const distFade =
      distanceAbove < 0.25 ? 1 : Math.max(0, 1 - (distanceAbove - 0.15) * 0.46);
    const alpha = globalAlpha * distFade;
    if (alpha <= 0.01) continue;

    const scale = 1 - Math.max(0, distanceAbove) * 0.06;
    const blurPx = (1 - globalAlpha) * 6 + Math.max(0, distanceAbove - 0.5) * 1.6;

    ctx.save();
    ctx.translate(w / 2, y);
    ctx.scale(scale, scale);
    ctx.globalAlpha = alpha;
    if (blurPx > 0.35) {
      ctx.filter = `blur(${blurPx.toFixed(1)}px)`;
    }
    ctx.font = `600 ${fontSize}px "Playfair Display", "Noto Sans Devanagari", "Noto Sans JP", "Noto Sans Arabic", Georgia, serif`;

    ctx.shadowColor =
      distanceAbove < 0.4 ? 'rgba(255, 248, 224, 0.72)' : 'rgba(255, 240, 210, 0.35)';
    ctx.shadowBlur = distanceAbove < 0.4 ? 24 : 12;
    ctx.fillStyle = '#ffffff';
    ctx.fillText(visibleText, 0, 0);

    if (i === activeSlot && t < TIMELINE.zoomOutStart) {
      const measured = ctx.measureText(visibleText).width;
      const cursorX = wish.rtl ? -measured / 2 - 6 : measured / 2 + 6;
      const cursorH = fontSize * 0.96;
      const pulse = 0.85 + 0.15 * Math.sin(t * 14);

      ctx.filter = 'none';
      ctx.shadowColor = 'rgba(255, 178, 56, 0.95)';
      ctx.shadowBlur = 18;
      ctx.fillStyle = `rgba(255, 214, 118, ${pulse.toFixed(3)})`;
      ctx.fillRect(cursorX - 2, -cursorH / 2, 4, cursorH);
    }

    ctx.restore();
  }

  ctx.restore();
}

/**
 * TRUE 3D Rotating Glowing Text Sphere containing all 60 languages on a Fibonacci lattice!
 * Rotates smoothly around Y-axis with slight X tilt, perspective projection, depth sorting,
 * then zooms out and expands slightly right as explosion begins.
 */
function drawRotating3DSpherePhase(
  ctx: CanvasRenderingContext2D,
  t: number,
  w: number,
  h: number,
  nodes: SphereNode[]
) {
  const enter = easeOutCubic((t - TIMELINE.zoomOutStart) / 0.78);
  const exit =
    t > TIMELINE.sphereHoldEnd
      ? easeOutCubic((t - TIMELINE.sphereHoldEnd) / 0.28)
      : 0;

  const cx = w / 2;
  const cy = h * 0.365;
  const baseRadius = Math.min(w * 0.28, h * 0.21, 185);
  // Start wide (zoom-out feel), condense tightly into glowing 3D orb, then gently burst outward
  const radiusScale = 1.65 - 0.72 * easeInOutCubic((t - TIMELINE.zoomOutStart) / 1.45) + exit * 0.45;
  const sphereR = baseRadius * radiusScale;

  // Continuous smooth 3D rotation
  const rotY = (t - TIMELINE.zoomOutStart) * 0.92;
  const rotX = 0.22 + Math.sin(t * 0.6) * 0.1;
  const cosY = Math.cos(rotY);
  const sinY = Math.sin(rotY);
  const cosX = Math.cos(rotX);
  const sinX = Math.sin(rotX);

  // Inner luminous golden core bloom
  const coreAlpha = enter * (1 - exit * 0.8) * 0.36;
  const coreGlow = ctx.createRadialGradient(cx, cy, 4, cx, cy, sphereR * 1.45);
  coreGlow.addColorStop(0, `rgba(255, 228, 156, ${coreAlpha.toFixed(3)})`);
  coreGlow.addColorStop(0.5, `rgba(255, 182, 74, ${(coreAlpha * 0.35).toFixed(3)})`);
  coreGlow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = coreGlow;
  ctx.fillRect(0, 0, w, h * 0.76);

  // Project all 60 3D sphere points & sort back-to-front
  const projected = nodes.map((n) => {
    // Rotate around Y axis
    const x1 = n.baseX * cosY - n.baseZ * sinY;
    const z1 = n.baseX * sinY + n.baseZ * cosY;
    // Rotate around X axis
    const y2 = n.baseY * cosX - z1 * sinX;
    const z2 = n.baseY * sinX + z1 * cosX;

    const perspective = 3.2 / (3.2 - z2 * 0.95);
    const sx = cx + x1 * sphereR * perspective;
    const sy = cy + y2 * sphereR * perspective;
    return {
      text: n.text,
      sx,
      sy,
      z: z2,
      perspective,
      fontSizeFactor: n.fontSizeFactor,
      brightness: n.brightness,
    };
  });

  projected.sort((a, b) => a.z - b.z);

  ctx.save();
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'center';
  const baseFont = Math.max(8.5, Math.min(w * 0.0155, 13.5));

  for (const p of projected) {
    const depthNorm = (p.z + 1) / 2; // 0 (back) .. 1 (front)
    const alpha = enter * (1 - exit) * (0.24 + depthNorm * 0.76) * p.brightness;
    if (alpha <= 0.02) continue;

    const fSize = baseFont * p.fontSizeFactor * (0.64 + depthNorm * 0.56);
    ctx.font = `${depthNorm > 0.65 ? 700 : 500} ${fSize.toFixed(1)}px "Playfair Display", "Noto Sans Devanagari", "Noto Sans JP", "Noto Sans Arabic", "Noto Sans SC", "Noto Sans KR", Georgia, serif`;

    const r = 255;
    const g = Math.round(212 + depthNorm * 38);
    const b = Math.round(135 + depthNorm * 95);

    ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${alpha.toFixed(3)})`;
    ctx.shadowColor = `rgba(255, 198, 92, ${(alpha * 0.65).toFixed(3)})`;
    ctx.shadowBlur = depthNorm > 0.6 ? 12 : 4;
    ctx.fillText(p.text, p.sx, p.sy);
  }

  ctx.restore();
}

function drawTextBurst(
  ctx: CanvasRenderingContext2D,
  burst: TextBurst,
  t: number,
  w: number,
  h: number,
  heartPts: Array<{ x: number; y: number }>
) {
  const age = (t - burst.spawnTime) / burst.duration;
  if (age < 0 || age > 1) return;

  const bx = burst.cx * w;
  const by = burst.cy * h;
  const maxR = Math.min(w * 0.44, h * 0.34) * burst.radiusScale;
  const expand = easeOutQuint(age * 1.15);
  const fadeOut = age < 0.58 ? 1 : Math.pow(1 - (age - 0.58) / 0.42, 1.5);
  const gravityDrop = age * age * h * 0.055;
  const pal = PALETTES[burst.palette];

  ctx.save();

  if (age < 0.22) {
    const flashAlpha = (1 - age / 0.22) * 0.85;
    const flashR = Math.min(w, h) * 0.14 * (0.4 + age * 3);
    const fg = ctx.createRadialGradient(bx, by, 1, bx, by, flashR);
    fg.addColorStop(0, `rgba(255, 255, 255, ${flashAlpha.toFixed(3)})`);
    fg.addColorStop(0.4, pal.glow.replace(/[\d.]+\)$/, `${(flashAlpha * 0.7).toFixed(3)})`));
    fg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = fg;
    ctx.beginPath();
    ctx.arc(bx, by, flashR, 0, Math.PI * 2);
    ctx.fill();
  }

  const rayBaseFont = Math.max(8, Math.min(w * 0.014, 12.5));
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';

  for (const ray of burst.rays) {
    const dist = expand * maxR * ray.distFactor * ray.speed;
    const rx = bx + Math.cos(ray.angle) * dist * 0.32;
    const ry = by + Math.sin(ray.angle) * dist * 0.32 + gravityDrop * 0.55;
    const sparkle = 0.78 + 0.22 * Math.sin(t * 16 + ray.twinkleOffset);
    const alpha = fadeOut * sparkle * (age < 0.06 ? age / 0.06 : 1);
    if (alpha <= 0.02) continue;

    const streakEndDist = dist * 0.92;
    const sx0 = bx + Math.cos(ray.angle) * (dist * 0.14);
    const sy0 = by + Math.sin(ray.angle) * (dist * 0.14) + gravityDrop * 0.35;
    const sx1 = bx + Math.cos(ray.angle) * streakEndDist;
    const sy1 = by + Math.sin(ray.angle) * streakEndDist + gravityDrop * 0.9;

    const sg = ctx.createLinearGradient(sx0, sy0, sx1, sy1);
    sg.addColorStop(0, 'rgba(255,255,255,0)');
    sg.addColorStop(0.65, ray.color);
    sg.addColorStop(1, pal.core);
    ctx.strokeStyle = sg;
    ctx.globalAlpha = alpha * 0.42;
    ctx.lineWidth = burst.fromSphere ? 1.5 : 1.1;
    ctx.beginPath();
    ctx.moveTo(sx0, sy0);
    ctx.lineTo(sx1, sy1);
    ctx.stroke();

    ctx.save();
    ctx.translate(rx, ry);
    let textAngle = ray.angle;
    if (textAngle > Math.PI / 2 && textAngle < (Math.PI * 3) / 2) {
      textAngle += Math.PI;
      ctx.textAlign = 'right';
    } else {
      ctx.textAlign = 'left';
    }
    ctx.rotate(textAngle);
    ctx.globalAlpha = alpha * 0.92;
    const fSize = rayBaseFont * ray.fontSize * (0.72 + expand * 0.35);
    ctx.font = `600 ${fSize.toFixed(1)}px "Playfair Display", "Noto Sans Devanagari", "Noto Sans JP", "Noto Sans Arabic", Georgia, serif`;
    ctx.fillStyle = ray.color;
    ctx.fillText(ray.text, 0, 0);
    ctx.restore();
  }

  for (const sp of burst.sparks) {
    const spAge = (t - burst.spawnTime) / sp.maxLife;
    if (spAge < 0 || spAge > 1) continue;
    const e = 1 - Math.pow(1 - spAge, 2.6);
    const travelX = sp.vx * maxR * 0.95 * e;
    const travelY = sp.vy * maxR * 0.95 * e + spAge * spAge * maxR * sp.gravity * 3.1;
    const prevE = 1 - Math.pow(1 - Math.max(0, spAge - 0.08), 2.6);
    const prevX = sp.vx * maxR * 0.95 * prevE;
    const prevY =
      sp.vy * maxR * 0.95 * prevE + Math.pow(Math.max(0, spAge - 0.08), 2) * maxR * sp.gravity * 3.1;

    const alpha = Math.pow(1 - spAge, 1.35) * 0.92;
    ctx.globalAlpha = alpha;
    if (sp.isWillow) {
      ctx.strokeStyle = sp.color;
      ctx.lineWidth = sp.size * 0.85;
      ctx.beginPath();
      ctx.moveTo(bx + prevX, by + prevY);
      ctx.lineTo(bx + travelX, by + travelY);
      ctx.stroke();
    }

    ctx.fillStyle = sp.color;
    ctx.beginPath();
    ctx.arc(bx + travelX, by + travelY, sp.size * (1 - spAge * 0.4), 0, Math.PI * 2);
    ctx.fill();
  }

  if (burst.isHeart && heartPts.length > 0) {
    const hExpand = easeOutCubic(Math.min(1, age * 1.45));
    const hAlpha =
      age < 0.65
        ? Math.sin(clamp01(age / 0.65) * Math.PI * 0.85)
        : Math.max(0, 1 - (age - 0.65) / 0.35);
    const hg = ctx.createRadialGradient(bx, by, 2, bx, by, Math.min(w, h) * 0.14 * hExpand);
    hg.addColorStop(0, `rgba(255, 250, 245, ${(hAlpha * 0.9).toFixed(3)})`);
    hg.addColorStop(0.55, `rgba(255, 196, 196, ${(hAlpha * 0.42).toFixed(3)})`);
    hg.addColorStop(1, 'rgba(255, 140, 160, 0)');
    ctx.globalAlpha = 1;
    ctx.fillStyle = hg;
    ctx.beginPath();
    ctx.arc(bx, by, Math.min(w, h) * 0.14 * hExpand, 0, Math.PI * 2);
    ctx.fill();

    for (let i = 0; i < heartPts.length; i++) {
      const pt = heartPts[i];
      const px = bx + (pt.x - w / 2) * hExpand;
      const py = by + (pt.y - h * 0.35) * hExpand;
      ctx.fillStyle = i % 3 === 0 ? '#ffffff' : '#ffe2dc';
      ctx.globalAlpha = hAlpha * (0.7 + 0.3 * Math.sin(t * 14 + i));
      ctx.beginPath();
      ctx.arc(px, py, 2.1, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.restore();
}

function drawCoalesce2027(
  ctx: CanvasRenderingContext2D,
  t: number,
  particles: CoalesceParticle[],
  w: number,
  h: number
) {
  const localT = t - TIMELINE.coalesceStart;
  if (localT < 0) return;

  ctx.save();

  const assembledFrac = clamp01((localT - 0.5) / 1.25);
  if (assembledFrac > 0.05) {
    const cy = h * 0.365;
    const g = ctx.createRadialGradient(w / 2, cy, 20, w / 2, cy, Math.min(w * 0.45, 420));
    g.addColorStop(0, `rgba(255, 202, 102, ${(assembledFrac * 0.22).toFixed(3)})`);
    g.addColorStop(0.55, `rgba(255, 165, 62, ${(assembledFrac * 0.08).toFixed(3)})`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h * 0.72);
  }

  for (const p of particles) {
    const rawU = (localT - p.delay) / p.duration;
    if (rawU <= 0) continue;
    const u = clamp01(rawU);
    const e = easeInOutCubic(u);

    const inv = 1 - e;
    const x = inv * inv * p.startX + 2 * inv * e * p.ctrlX + e * e * p.target.x;
    const y = inv * inv * p.startY + 2 * inv * e * p.ctrlY + e * e * p.target.y;

    const twinkle = 0.68 + 0.32 * Math.sin(t * 7.2 + p.target.twinkleOffset);
    const alpha = Math.min(1, u * 1.6) * twinkle;

    if (p.target.tone < 0.32) {
      ctx.fillStyle = `rgba(255, 246, 214, ${alpha.toFixed(3)})`;
    } else if (p.target.tone < 0.76) {
      ctx.fillStyle = `rgba(255, 208, 108, ${alpha.toFixed(3)})`;
    } else {
      ctx.fillStyle = `rgba(244, 160, 56, ${alpha.toFixed(3)})`;
    }

    const r = p.target.size * (u < 1 ? 0.7 + u * 0.45 : 0.92 + 0.2 * twinkle);
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function drawSkylineAndWater(
  ctx: CanvasRenderingContext2D,
  skylineCanvas: HTMLCanvasElement,
  w: number,
  h: number,
  horizonY: number,
  reveal: number,
  t: number,
  waterReflectColors: Array<{ x: number; color: string; intensity: number; radius: number }>,
  totalGlowIntensity: number,
  hasSphereReflect: boolean,
  glow2027Strength: number
) {
  const skyH = skylineCanvas.height;
  const slideOffset = (1 - reveal) * (skyH * 0.75);
  const drawY = horizonY - skyH + 6 + slideOffset;

  const waterH = h - horizonY;
  const waterGrad = ctx.createLinearGradient(0, horizonY, 0, h);
  waterGrad.addColorStop(0, totalGlowIntensity > 0.2 ? '#23171d' : '#101222');
  waterGrad.addColorStop(0.35, '#0b0d19');
  waterGrad.addColorStop(1, '#05060d');
  ctx.fillStyle = waterGrad;
  ctx.fillRect(0, horizonY, w, waterH);

  ctx.save();
  ctx.globalAlpha = reveal;
  ctx.drawImage(skylineCanvas, 0, drawY, w, skyH);
  ctx.restore();

  ctx.save();
  ctx.beginPath();
  ctx.rect(0, horizonY, w, waterH);
  ctx.clip();

  // Soft blurred skyline shadow bed for wet depth
  ctx.save();
  ctx.filter = 'blur(4px)';
  ctx.globalAlpha = reveal * 0.36;
  ctx.translate(0, horizonY * 2 + 2);
  ctx.scale(1, -0.78);
  ctx.drawImage(skylineCanvas, 0, drawY, w, skyH);
  ctx.restore();

  // Crisp animated horizontal ripple slices mirroring the lit skyline
  const sliceH = 3;
  const maxRefH = Math.min(waterH, skyH * 0.96);
  for (let sy = 0; sy < maxRefH; sy += sliceH) {
    const progress = sy / maxRefH;
    const rippleX = Math.sin(sy * 0.2 + t * 3.1) * (1.2 + progress * 5.2);
    const alpha = reveal * (0.44 - progress * 0.38);
    if (alpha <= 0.01) continue;
    ctx.globalAlpha = alpha;
    const srcY = Math.max(0, skyH - 8 - sy);
    ctx.drawImage(
      skylineCanvas,
      0,
      srcY,
      skylineCanvas.width,
      Math.min(sliceH, srcY + 1),
      rippleX,
      horizonY + sy,
      w,
      sliceH
    );
  }

  if (hasSphereReflect) {
    const g = ctx.createRadialGradient(w / 2, horizonY + 16, 4, w / 2, horizonY + 60, Math.min(w * 0.3, 240));
    g.addColorStop(0, 'rgba(255, 224, 150, 0.38)');
    g.addColorStop(0.5, 'rgba(255, 185, 86, 0.16)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.globalAlpha = 1;
    ctx.fillStyle = g;
    ctx.fillRect(0, horizonY, w, waterH);
  }

  if (glow2027Strength > 0.02) {
    const g = ctx.createRadialGradient(
      w / 2,
      horizonY + 10,
      10,
      w / 2,
      horizonY + waterH * 0.42,
      Math.min(w * 0.42, 360)
    );
    g.addColorStop(0, `rgba(255, 214, 118, ${(glow2027Strength * 0.32).toFixed(3)})`);
    g.addColorStop(0.5, `rgba(255, 174, 68, ${(glow2027Strength * 0.13).toFixed(3)})`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.globalAlpha = 1;
    ctx.fillStyle = g;
    ctx.fillRect(0, horizonY, w, waterH);
  }

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const ref of waterReflectColors) {
    const colW = Math.min(w * 0.32, Math.max(140, ref.radius));
    const sway = Math.sin(t * 2.8 + ref.x * 0.01) * 10;
    const rg = ctx.createRadialGradient(
      ref.x + sway,
      horizonY + 6,
      4,
      ref.x + sway * 0.4,
      horizonY + waterH * 0.48,
      colW
    );
    rg.addColorStop(0, ref.color);
    rg.addColorStop(0.38, ref.color);
    rg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.globalAlpha = Math.min(0.3, ref.intensity * 0.46);
    ctx.fillStyle = rg;
    ctx.fillRect(ref.x - colW + sway, horizonY, colW * 2, waterH);
  }
  ctx.restore();

  for (let i = 0; i < 32; i++) {
    const depth = i / 32;
    const ly = horizonY + 3 + ((i * 15 + t * 9) % Math.max(18, waterH - 6));
    const lx = ((i * 149 + Math.sin(t * 1.6 + i * 0.7) * 52) % w + w) % w;
    const lw = 24 + (i % 6) * 20;
    const glintAlpha = (0.14 + Math.min(0.24, totalGlowIntensity * 0.06)) * (1 - depth * 0.45);
    ctx.fillStyle =
      i % 3 === 0
        ? `rgba(255, 240, 200, ${glintAlpha.toFixed(3)})`
        : i % 2 === 0
        ? `rgba(255, 208, 120, ${glintAlpha.toFixed(3)})`
        : `rgba(255, 162, 82, ${(glintAlpha * 0.85).toFixed(3)})`;
    ctx.fillRect(lx, ly, lw, 1.3);
  }

  ctx.restore();
}
