"use client";

import { useEffect, useRef } from "react";
import { useTier } from "@/lib/quality";

/** Lado do canvas fora da tela onde a flor é pintada (depois amostrada em pontos). */
const N = 260;

/** Pétalas: ângulo no plano da flor, comprimento, largura, curvatura e fase. */
const PET = [
  { a: -2.55, l: 1.12, w: 0.62, c: 0.3, ph: 0 },
  { a: -2.05, l: 1.22, w: 0.58, c: 0.22, ph: 1.3 },
  { a: -1.45, l: 1.18, w: 0.56, c: 0.26, ph: 2.1 },
  { a: -0.9, l: 1.2, w: 0.6, c: 0.18, ph: 3.4 },
  { a: -0.4, l: 1.05, w: 0.55, c: 0.2, ph: 4.2 },
  { a: -3.05, l: 0.85, w: 0.48, c: 0.15, ph: 5.0 },
  { a: 0.2, l: 0.7, w: 0.42, c: 0.12, ph: 2.7 },
  { a: 2.7, l: 0.62, w: 0.4, c: 0.12, ph: 3.9 },
];
type Petal = (typeof PET)[number];
/** De trás para a frente (pétalas "para cima" ficam atrás). */
const PET_SORTED = [...PET].sort((a, b) => Math.sin(a.a) - Math.sin(b.a));

type Level = "high" | "medium" | "low";

/**
 * Flor em pontos (canvas 2D, sem WebGL). A cada quadro a flor é pintada num
 * canvas fora da tela de 260 × 260 (pétalas com gradiente, sombras, dobra de
 * brilho, nervuras, miolo, folhas atrás, ruído fixo de textura e
 * escurecimento embaixo) e amostrada numa grade quadrada de pontos coloridos;
 * alguns pontos cintilam em branco, um brilho difuso (composite "lighter")
 * fica por baixo, poeira de luz cai devagar e os pontos se afastam do mouse.
 * Níveis (lib/quality.ts): high como descrito; medium com pontos mais
 * espaçados (8 px) e sem o brilho difuso; low um único quadro estático.
 * prefers-reduced-motion: quadro estático. O laço só roda com a seção na tela
 * e a aba visível. DPR máximo 2.
 */
export default function FlowerDotsCanvas({ label }: { label: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const tier = useTier();
  const level: Level = tier === "high" ? "high" : tier === "medium" ? "medium" : "low";

  useEffect(() => {
    const cv = ref.current;
    const ctx = cv?.getContext("2d");
    const sec = cv?.parentElement;
    if (!cv || !ctx || !sec) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const animated = level !== "low" && !reduce;
    const glowOn = level === "high";

    const off = document.createElement("canvas");
    off.width = off.height = N;
    const o = off.getContext("2d", { willReadFrequently: true })!;
    const glowC = document.createElement("canvas");
    glowC.width = glowC.height = 64;
    const gx = glowC.getContext("2d")!;
    // ruído fixo para dar textura de foto
    const NOISE = new Float32Array(N * N);
    for (let i = 0; i < NOISE.length; i++) NOISE[i] = Math.random() - 0.5;

    const petal = (cx: number, cy: number, R: number, p: Petal, t: number) => {
      const a = p.a + Math.sin(t * 0.45 + p.ph) * 0.05;
      const L = R * p.l * (1 + Math.sin(t * 0.7 + p.ph) * 0.02);
      const Wd = R * p.w;
      o.save();
      o.translate(cx, cy);
      o.scale(1, 0.78);
      o.rotate(a);
      const path = new Path2D();
      path.moveTo(0, 0);
      path.bezierCurveTo(L * 0.2, -Wd * 1.05, L * 0.78, -Wd * 1.2, L * 0.98, -Wd * 0.25);
      path.quadraticCurveTo(L * 1.06, Wd * 0.15, L * 0.9, Wd * 0.4);
      path.bezierCurveTo(L * 0.7, Wd * 1.1, L * 0.2, Wd * 0.85, 0, 0);
      // cor ao longo da pétala: base quente, meio claro, ponta cinza azulado
      const g = o.createLinearGradient(0, 0, L, 0);
      g.addColorStop(0, "#6b4a2a");
      g.addColorStop(0.18, "#c9b08a");
      g.addColorStop(0.45, "#cfdcd8");
      g.addColorStop(0.8, "#8fb0b0");
      g.addColorStop(1, "#4d6e72");
      o.fillStyle = g;
      o.fill(path);
      // sombra nas bordas (volume)
      const s = o.createRadialGradient(L * 0.5, -Wd * 0.1, Wd * 0.15, L * 0.5, 0, Wd * 1.25);
      s.addColorStop(0, "rgba(0,0,0,0)");
      s.addColorStop(0.7, "rgba(10,20,24,.25)");
      s.addColorStop(1, "rgba(5,10,12,.8)");
      o.fillStyle = s;
      o.fill(path);
      // dobra/curvatura: faixa clara de brilho
      o.save();
      o.clip(path);
      o.strokeStyle = "rgba(255,255,250,.35)";
      o.lineWidth = Wd * 0.18;
      o.beginPath();
      o.moveTo(L * 0.15, -Wd * p.c);
      o.quadraticCurveTo(L * 0.55, -Wd * (p.c + 0.25), L * 0.92, -Wd * 0.1);
      o.stroke();
      // nervuras
      o.strokeStyle = "rgba(30,50,55,.35)";
      o.lineWidth = 1;
      for (let k = -2; k <= 2; k++) {
        o.beginPath();
        o.moveTo(L * 0.05, 0);
        o.quadraticCurveTo(L * 0.5, Wd * k * 0.22, L * 0.95, Wd * k * 0.12);
        o.stroke();
      }
      o.restore();
      o.restore();
    };

    const drawFlower = (t: number) => {
      o.fillStyle = "#000";
      o.fillRect(0, 0, N, N);
      const cx = N * 0.5 + Math.sin(t * 0.3) * 2;
      const cy = N * 0.66 + Math.cos(t * 0.27) * 2;
      const R = N * 0.5;
      // folhas escuras atrás
      o.save();
      o.translate(cx, cy);
      o.rotate(0.5 + Math.sin(t * 0.2) * 0.03);
      o.fillStyle = "#16302c";
      o.beginPath();
      o.ellipse(R * 0.55, R * 0.32, R * 0.55, R * 0.16, 0.35, 0, 7);
      o.fill();
      o.fillStyle = "#1d3a36";
      o.beginPath();
      o.ellipse(-R * 0.6, R * 0.4, R * 0.5, R * 0.14, -0.4, 0, 7);
      o.fill();
      o.restore();
      PET_SORTED.forEach((p) => petal(cx, cy, R, p, t));
      // miolo
      const g = o.createRadialGradient(cx, cy, 0, cx, cy, R * 0.2);
      g.addColorStop(0, "#fff0c8");
      g.addColorStop(0.35, "#d79a55");
      g.addColorStop(0.75, "#6a3a20");
      g.addColorStop(1, "rgba(40,20,10,0)");
      o.fillStyle = g;
      o.beginPath();
      o.ellipse(cx, cy, R * 0.2, R * 0.14, 0, 0, 7);
      o.fill();
      for (let i = 0; i < 34; i++) {
        const a = i * 2.399;
        const r = R * 0.03 + R * 0.12 * Math.sqrt(i / 34);
        o.fillStyle = i % 4 ? "#f6cf86" : "#8f3e22";
        o.beginPath();
        o.arc(cx + Math.cos(a) * r, cy + Math.sin(a) * r * 0.7 - R * 0.03, 1.4, 0, 7);
        o.fill();
      }
      const sh = o.createLinearGradient(0, N * 0.55, 0, N);
      sh.addColorStop(0, "rgba(0,0,0,0)");
      sh.addColorStop(1, "rgba(0,0,0,.85)");
      o.fillStyle = sh;
      o.fillRect(0, 0, N, N);
      const img = o.getImageData(0, 0, N, N);
      const d = img.data;
      for (let i = 0, j = 0; i < d.length; i += 4, j++) {
        if (d[i] + d[i + 1] + d[i + 2] < 6) continue;
        const n = NOISE[j] * 34;
        d[i] = Math.max(0, Math.min(255, d[i] + n));
        d[i + 1] = Math.max(0, Math.min(255, d[i + 1] + n));
        d[i + 2] = Math.max(0, Math.min(255, d[i + 2] + n));
      }
      o.putImageData(img, 0, 0);
      return d;
    };

    const DUST = Array.from({ length: 110 }, () => ({
      x: Math.random(),
      y: Math.random(),
      s: 0.6 + Math.random() * 1.6,
      v: 0.006 + Math.random() * 0.02,
      tw: Math.random() * 6,
    }));

    let W = 0;
    let H = 0;
    let dpr = 1;
    let mx = -1e4;
    let my = -1e4;
    let t = 0;
    let last = 0;
    let fade = animated ? 0 : 1;
    let visible = false;
    let hidden = document.hidden;
    let raf = 0;

    const size = () => {
      const r = sec.getBoundingClientRect();
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = r.width;
      H = r.height;
      cv.width = Math.round(W * dpr);
      cv.height = Math.round(H * dpr);
    };

    const draw = (dt: number) => {
      if (animated) {
        t += dt;
        fade = Math.min(1, fade + dt * 0.5);
      }
      const d = drawFlower(t);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);
      const S = Math.min(W * 0.85, H * 1.0);
      const ox = (W - S) / 2;
      const oy = -S * 0.06;
      // brilho difuso por baixo dos pontos
      if (glowOn) {
        gx.clearRect(0, 0, 64, 64);
        gx.drawImage(off, 0, 0, 64, 64);
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        ctx.globalAlpha = 0.3 * fade;
        ctx.filter = "blur(28px)";
        ctx.drawImage(glowC, ox, oy, S, S);
        ctx.restore();
      }
      const gap = level === "high" ? (W < 700 ? 5 : 6.2) : 8;
      const R = S * 0.18;
      for (let y = oy + gap / 2; y < oy + S; y += gap) {
        for (let x = ox + gap / 2; x < ox + S; x += gap) {
          const u = (x - ox) / S;
          const v = (y - oy) / S;
          const i = (((v * N) | 0) * N + ((u * N) | 0)) * 4;
          if (i < 0) continue;
          const r0 = d[i];
          const g0 = d[i + 1];
          const b0 = d[i + 2];
          const l = (r0 * 0.3 + g0 * 0.59 + b0 * 0.11) / 255;
          if (l < 0.05) continue;
          let px = x;
          let py = y;
          const dx = x - mx;
          const dy = y - my;
          const dd = Math.hypot(dx, dy);
          if (dd < R) {
            const k = 1 - dd / R;
            const f = k * k;
            px += (dx / (dd || 1)) * f * 18;
            py += (dy / (dd || 1)) * f * 18;
          }
          const rad = gap * 0.5 * Math.min(1, 0.35 + l * 0.95);
          // brilho pontual cintilando
          const hsh = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453;
          const fr = hsh - Math.floor(hsh);
          if (fr > 0.972 && l > 0.2) {
            const tw = 0.5 + 0.5 * Math.sin(t * 3 + fr * 80);
            ctx.fillStyle = `rgba(255,255,255,${(tw * fade).toFixed(2)})`;
            ctx.beginPath();
            ctx.arc(px, py, rad * 1.15, 0, 6.283);
            ctx.fill();
            continue;
          }
          ctx.fillStyle = `rgba(${r0},${g0},${b0},${(Math.min(1, 0.3 + l * 1.1) * fade).toFixed(2)})`;
          ctx.beginPath();
          ctx.arc(px, py, rad, 0, 6.283);
          ctx.fill();
        }
      }
      // poeira de luz em volta e caindo
      DUST.forEach((q) => {
        if (animated) {
          q.y += q.v * dt;
          if (q.y > 1) {
            q.y = 0;
            q.x = Math.random();
          }
        }
        const x = ox - S * 0.15 + q.x * S * 1.3;
        const y = oy + S * 0.1 + q.y * S * 1.0;
        const a = (0.55 + 0.45 * Math.sin(t * 2 + q.tw)) * (0.6 - Math.abs(q.y - 0.55)) * 1.4 * fade;
        if (a <= 0) return;
        ctx.fillStyle = `rgba(236,240,236,${Math.min(1, a).toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(x, y, q.s, 0, 6.283);
        ctx.fill();
      });
    };

    const frame = (now: number) => {
      raf = 0;
      if (!animated || !visible || hidden) return;
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
      last = now;
      draw(dt);
      raf = requestAnimationFrame(frame);
    };
    const start = () => {
      if (raf || !animated || !visible || hidden) return;
      last = 0;
      raf = requestAnimationFrame(frame);
    };
    const stop = () => {
      cancelAnimationFrame(raf);
      raf = 0;
    };

    const ro = new ResizeObserver(() => {
      size();
      if (!animated) draw(0);
      else if (visible) draw(0); // sem quadro em branco até o próximo frame
    });
    ro.observe(sec);
    const io = new IntersectionObserver(
      ([e]) => {
        visible = e.isIntersecting;
        if (visible) start();
        else stop();
      },
      { threshold: 0 },
    );
    io.observe(sec);
    const onVisibility = () => {
      hidden = document.hidden;
      if (hidden) stop();
      else start();
    };
    document.addEventListener("visibilitychange", onVisibility);
    const onMove = (e: PointerEvent) => {
      const r = sec.getBoundingClientRect();
      mx = e.clientX - r.left;
      my = e.clientY - r.top;
    };
    const onLeave = () => {
      mx = my = -1e4;
    };
    if (animated) {
      sec.addEventListener("pointermove", onMove);
      sec.addEventListener("pointerleave", onLeave);
    }

    return () => {
      stop();
      ro.disconnect();
      io.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
      sec.removeEventListener("pointermove", onMove);
      sec.removeEventListener("pointerleave", onLeave);
    };
  }, [level]);

  return <canvas ref={ref} role="img" aria-label={label} className="absolute inset-0 block h-full w-full" />;
}
