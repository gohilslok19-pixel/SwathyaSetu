import React, { useEffect, useRef, useState } from "react";
import { CloudOff } from "lucide-react";
import type { AppStrings } from "../data/strings";

const BRAND_SPLASH_TIMELINE_MS = 6050;

function clampf(v: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, v));
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clampf((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function easeOutCubic(t: number): number {
  const u = 1 - t;
  return 1 - u * u * u;
}

function easeInOutSine(t: number): number {
  return -(Math.cos(Math.PI * t) - 1) * 0.5;
}

function easeOutQuart(t: number): number {
  const u = 1 - t;
  return 1 - u * u * u * u;
}

function easeOutBackSoft(t: number): number {
  const c1 = 1.05;
  const c3 = c1 + 1;
  const u = t - 1;
  return 1 + c3 * u * u * u + c1 * u * u;
}

export const SplashAnimationScreen: React.FC<{
  strings: AppStrings;
  onComplete: () => void;
}> = ({ strings, onComplete }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [elapsedMs, setElapsedMs] = useState(0);

  useEffect(() => {
    const start = performance.now();
    let rafId = 0;

    const tick = (now: number) => {
      const elapsed = Math.min(BRAND_SPLASH_TIMELINE_MS, now - start);
      setElapsedMs(elapsed);

      if (elapsed < BRAND_SPLASH_TIMELINE_MS) {
        rafId = requestAnimationFrame(tick);
      } else {
        setTimeout(onComplete, 260);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [onComplete]);

  // Draw the Caduceus double-helix + staff + wings emblem matching SwasthyaSetuBranding.kt
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    const cssW = 220;
    const cssH = 248;
    if (canvas.width !== cssW * dpr || canvas.height !== cssH * dpr) {
      canvas.width = cssW * dpr;
      canvas.height = cssH * dpr;
    }

    ctx.save();
    ctx.scale((cssW * dpr) / 240, (cssH * dpr) / 270);
    ctx.clearRect(0, 0, 240, 270);

    // Phase timings matching SwasthyaSetuBranding.kt
    const seedAppear = clampf(elapsedMs / 180, 0, 1);
    const seedFadeOut = 1 - smoothstep(320, 760, elapsedMs);
    const seedOpacity = elapsedMs < 780 ? seedAppear * seedFadeOut : 0;
    const seedScale =
      elapsedMs < 220
        ? 0.2 + 0.95 * easeOutCubic(clampf(elapsedMs / 220, 0, 1))
        : 1.15 - 0.45 * smoothstep(220, 780, elapsedMs);

    const climbLinear = clampf((elapsedMs - 120) / 2960, 0, 1);
    const climb = easeInOutSine(climbLinear);
    const snakeOpacity = climb <= 0.005 ? 0 : clampf(climb / 0.04, 0, 1);

    const s3 = clampf((elapsedMs - 3200) / 840, 0, 1);
    const staffOpacity = s3 <= 0 ? 0 : clampf(s3 / 0.18, 0, 1);
    const staffY = s3 <= 0 ? -255 : -255 * (1 - easeOutBackSoft(s3));

    const floorP = clampf((elapsedMs - 3680) / 480, 0, 1);
    const floorShadowOpacity = floorP * 0.42;
    const floorShadowScale = 0.6 + 0.4 * easeOutCubic(floorP);

    const s5 = clampf((elapsedMs - 4800) / 500, 0, 1);
    const assemblyScale =
      s5 <= 0 || s5 >= 1 ? 1 : 1 + 0.022 * Math.sin(s5 * Math.PI);

    ctx.translate(120, 145);
    ctx.scale(assemblyScale, assemblyScale);
    ctx.translate(-120, -145);

    // Phase 1: glowing emerald seed halo
    if (seedOpacity > 0.005) {
      ctx.save();
      ctx.globalAlpha = seedOpacity;
      const rOuter = 22 * (0.5 + 1.5 * easeOutQuart(clampf(elapsedMs / 780, 0, 1)));
      const rad = ctx.createRadialGradient(120, 239, 1, 120, 239, rOuter);
      rad.addColorStop(0, "rgba(26, 158, 159, 0.7)");
      rad.addColorStop(1, "rgba(26, 158, 159, 0)");
      ctx.fillStyle = rad;
      ctx.beginPath();
      ctx.arc(120, 239, rOuter, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#16865B";
      ctx.beginPath();
      ctx.arc(120, 239, 6 * seedScale, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Floor shadow beneath staff
    if (floorShadowOpacity > 0.01) {
      ctx.save();
      ctx.globalAlpha = floorShadowOpacity;
      ctx.fillStyle = "rgba(15, 41, 66, 0.25)";
      ctx.beginPath();
      ctx.ellipse(120, 258, 34 * floorShadowScale, 4.5 * floorShadowScale, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Draw Staff Pillar & Orb (Phase 3)
    const drawStaff = () => {
      if (staffOpacity <= 0.005) return;
      ctx.save();
      ctx.globalAlpha = staffOpacity;
      ctx.translate(0, staffY);

      const pillarGrad = ctx.createLinearGradient(116, 47, 124, 256);
      pillarGrad.addColorStop(0, "#35769F");
      pillarGrad.addColorStop(0.5, "#1E4D78");
      pillarGrad.addColorStop(1, "#0F2942");

      ctx.fillStyle = pillarGrad;
      ctx.beginPath();
      ctx.moveTo(116.2, 47);
      ctx.lineTo(123.8, 47);
      ctx.lineTo(122.0, 241);
      ctx.lineTo(120.7, 256);
      ctx.lineTo(119.3, 256);
      ctx.lineTo(118.0, 241);
      ctx.closePath();
      ctx.fill();

      // Collar
      ctx.fillStyle = "#1E4D78";
      ctx.beginPath();
      ctx.moveTo(111.5, 37.5);
      ctx.quadraticCurveTo(120, 34.2, 128.5, 37.5);
      ctx.lineTo(124.2, 49.5);
      ctx.lineTo(115.8, 49.5);
      ctx.closePath();
      ctx.fill();

      // Crown Orb
      const orbGrad = ctx.createRadialGradient(118, 22, 1, 120, 24, 8);
      orbGrad.addColorStop(0, "#9AE6DF");
      orbGrad.addColorStop(0.45, "#1A9E9F");
      orbGrad.addColorStop(1, "#0F2942");
      ctx.fillStyle = orbGrad;
      ctx.beginPath();
      ctx.arc(120, 24, 6.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    };

    // Draw Left & Right Feathered Wings (Phase 4)
    const wingsLeft = [
      "M 109 40 C 85 19, 46 10, 13 20 C 31 37, 67 40, 106 49 Z",
      "M 106 51 C 79 42, 47 38, 26 45 C 46 56, 76 58, 108 61 Z",
      "M 108 63 C 86 59, 65 59, 46 65 C 65 72, 88 71, 111 70 Z",
    ];
    const wingsRight = [
      "M 131 40 C 155 19, 194 10, 227 20 C 209 37, 173 40, 134 49 Z",
      "M 134 51 C 161 42, 193 38, 214 45 C 194 56, 164 58, 132 61 Z",
      "M 132 63 C 154 59, 175 59, 194 65 C 175 72, 152 71, 129 70 Z",
    ];

    const wingColors = ["#1A5B82", "#137E83", "#16865B"];
    [0, 60, 120].forEach((delay, idx) => {
      const sw = clampf((elapsedMs - (4040 + delay)) / 680, 0, 1);
      if (sw <= 0.005) return;
      const ew = easeOutBackSoft(sw);
      const op = clampf(sw / 0.25, 0, 1);

      ctx.save();
      ctx.globalAlpha = op;
      ctx.fillStyle = wingColors[idx] ?? "#137E83";

      // Left wing unfold
      ctx.save();
      ctx.translate(111, 52);
      ctx.rotate(((24 * (1 - ew)) * Math.PI) / 180);
      ctx.scale(0.35 + 0.65 * ew, 0.72 + 0.28 * ew);
      ctx.translate(-111, -52);
      ctx.fill(new Path2D(wingsLeft[idx]!));
      ctx.restore();

      // Right wing unfold mirrored
      ctx.save();
      ctx.translate(129, 52);
      ctx.rotate(((-24 * (1 - ew)) * Math.PI) / 180);
      ctx.scale(0.35 + 0.65 * ew, 0.72 + 0.28 * ew);
      ctx.translate(-129, -52);
      ctx.fill(new Path2D(wingsRight[idx]!));
      ctx.restore();

      ctx.restore();
    });

    drawStaff();

    // Phase 2: Double-Helix Ribbons (Sethu emerald & Swastha teal) climbing smoothly
    if (snakeOpacity > 0.004) {
      const steps = 110;
      const maxU = climb;
      const yBot = 239;
      const yTop = 82;
      const thetaStart = -1.13097;
      const thetaSpan = 10.99557;

      const drawRibbon = (phaseShift: number, baseColor: string, highlightColor: string, headGlow: string) => {
        ctx.save();
        ctx.globalAlpha = snakeOpacity;
        ctx.lineCap = "round";
        ctx.lineJoin = "round";

        let prevX = 120;
        let prevY = yBot;
        for (let i = 0; i <= Math.floor(steps * maxU); i++) {
          const u = i / steps;
          const y = yBot - (yBot - yTop) * u;
          const amp = 34.5 * (0.48 + 0.52 * Math.sin(u * Math.PI * 0.92));
          const theta = thetaStart + thetaSpan * u + phaseShift;
          const x = 120 + amp * Math.sin(theta);
          const depth = Math.cos(theta);
          const width = 6.2 + 2.8 * ((depth + 1) * 0.5);

          if (i > 0) {
            ctx.strokeStyle = depth >= 0 ? highlightColor : baseColor;
            ctx.lineWidth = width;
            ctx.beginPath();
            ctx.moveTo(prevX, prevY);
            ctx.lineTo(x, y);
            ctx.stroke();
          }
          prevX = x;
          prevY = y;
        }

        // Serpent head crest dot
        ctx.fillStyle = headGlow;
        ctx.beginPath();
        ctx.arc(prevX, prevY, 5.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      };

      drawRibbon(0, "#0E6F49", "#189E6B", "#7BF0BC");
      drawRibbon(Math.PI, "#0D5E64", "#128A8C", "#6EEAE8");
    }

    ctx.restore();
  }, [elapsedMs]);

  const s5 = clampf((elapsedMs - 4800) / 500, 0, 1);
  const auraOpacity = s5 <= 0 || s5 >= 1 ? 0.35 : 0.35 + Math.sin(s5 * Math.PI) * 0.6;
  const sDiv = easeOutCubic(clampf((elapsedMs - 5160) / 480, 0, 1));
  const sWord = easeOutCubic(clampf((elapsedMs - 5280) / 580, 0, 1));
  const sTag = easeOutCubic(clampf((elapsedMs - 5480) / 540, 0, 1));

  return (
    <div
      style={{
        flex: 1,
        background: "#FFFFFF",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        padding: "16px 20px 22px",
        position: "relative",
      }}
    >
      {/* Top Offline-Ready Pill */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <button
          type="button"
          onClick={onComplete}
          style={{
            border: "none",
            background: "transparent",
            color: "#718078",
            fontSize: 11,
            fontWeight: 600,
            cursor: "pointer",
            padding: "4px 6px",
          }}
        >
          Skip Intro →
        </button>

        <div
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 6,
            background: "#E7F6EE",
            color: "#182C25",
            borderRadius: 999,
            padding: "5px 11px",
            fontSize: 11,
            fontWeight: 700,
          }}
        >
          <CloudOff size={14} color="#116746" />
          <span>{strings.offlineReady}</span>
        </div>
      </div>

      {/* Center Animated Stage */}
      <div
        style={{
          flex: 1,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <div
          style={{
            position: "relative",
            width: 220,
            height: 248,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <div
            style={{
              position: "absolute",
              inset: 14,
              borderRadius: "50%",
              opacity: auraOpacity,
              background:
                "radial-gradient(circle, rgba(26,158,159,0.24) 0%, rgba(40,180,124,0.12) 48%, transparent 74%)",
              pointerEvents: "none",
            }}
          />
          <canvas ref={canvasRef} style={{ width: 220, height: 248, position: "relative" }} />
        </div>

        {/* Gradient Divider */}
        <div
          style={{
            width: 140,
            height: 2,
            marginTop: 10,
            opacity: sDiv,
            transform: `scaleX(${Math.max(0.05, sDiv)})`,
            background: "linear-gradient(90deg, transparent, rgba(13,115,119,0.55), transparent)",
          }}
        />

        {/* Wordmark */}
        <div
          style={{
            marginTop: 12,
            opacity: sWord,
            transform: `translateY(${14 * (1 - sWord)}px) scale(${0.96 + 0.04 * sWord})`,
            fontSize: 24,
            fontWeight: 800,
            letterSpacing: "2.4px",
            textAlign: "center",
          }}
        >
          <span style={{ color: "#0F2942" }}>SWASTHYA</span>
          <span style={{ color: "#0D7377" }}>SETU</span>
        </div>

        <div
          style={{
            marginTop: 6,
            opacity: sTag,
            transform: `translateY(${10 * (1 - sTag)}px)`,
            fontSize: 9.5,
            fontWeight: 700,
            letterSpacing: "1.3px",
            color: "#4B666B",
            textAlign: "center",
          }}
        >
          BRIDGING COMMUNITIES THROUGH HEALTHCARE
        </div>

        <div
          style={{
            marginTop: 6,
            opacity: sTag,
            fontSize: 12,
            fontWeight: 700,
            color: "#116746",
            textAlign: "center",
          }}
        >
          {strings.appSubtitle}
        </div>
      </div>

      <div style={{ textAlign: "center", fontSize: 11, color: "#718078", fontWeight: 600 }}>
        Rural Field Companion • Offline-First Screening
      </div>
    </div>
  );
};
