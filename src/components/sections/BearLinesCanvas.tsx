"use client";

import { useEffect, useRef } from "react";
import { useTier } from "@/lib/quality";
import { createBearTexture } from "./bearTexture";

/** Mapa de luminância (240 × 360, tons de cinza) e foto colorida do urso. */
const LUM_SRC = "/natureza/urso-perfil-lum.png";
const PHOTO_SRC = "/natureza/urso-perfil-800.webp";
const PHOTO_FALLBACK = "/natureza/urso-perfil-800.jpg";

/** Borda e ticks das barras com foto; barras finas sólidas. */
const BAR_LINE = "rgba(255,255,255,0.7)";
const TICK = "#ffffff";
const BAR_SOLID = "rgba(255,255,255,0.8)";

/** Linhas × pontos por linha, por nível de qualidade. */
const GRID = {
  high: { rows: 190, cols: 200 },
  medium: { rows: 140, cols: 150 },
  low: { rows: 110, cols: 120 },
} as const;
type Level = keyof typeof GRID;

/** Duração da entrada (s): as linhas aparecem de cima para baixo. */
const ENTER_S = 2.6;
/** Fração da entrada a partir da qual as barras aparecem. */
const BARS_FROM = 0.4;

/**
 * Barras (posições relativas ao quadro: x, largura, y0, y1). As três
 * primeiras mostram a foto colorida recortada; as duas últimas são finas e
 * sólidas. `vel` e `phase`: oscilação horizontal lenta.
 */
const BARS = [
  { x: 0.18, w: 0.07, y0: 0.12, y1: 0.55, photo: true, vel: 0.42, phase: 0 },
  { x: 0.52, w: 0.05, y0: 0.3, y1: 0.92, photo: true, vel: 0.33, phase: 2.1 },
  { x: 0.78, w: 0.09, y0: 0.05, y1: 0.4, photo: true, vel: 0.51, phase: 4.2 },
  { x: 0.66, w: 0.012, y0: 0.45, y1: 0.98, photo: false, vel: 0.37, phase: 1.3 },
  { x: 0.08, w: 0.008, y0: 0.6, y1: 0.95, photo: false, vel: 0.46, phase: 3.4 },
];

type Lum = { data: Uint8Array; w: number; h: number };
type Assets = { lum: Lum; photo: HTMLImageElement };

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
/** Pseudoaleatório estável em [0, 1). */
const hash = (a: number, b: number, c: number) => {
  const s = Math.sin(a * 12.9898 + b * 78.233 + c * 37.719) * 43758.5453;
  return s - Math.floor(s);
};

function loadImage(src: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.decoding = "async";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`falha ao carregar ${src}`));
    img.src = src;
  });
}

/** Lê o PNG num canvas fora da tela (mesma origem) e guarda só o canal R. */
function readLum(img: HTMLImageElement): Lum {
  const w = img.naturalWidth;
  const h = img.naturalHeight;
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const cx = c.getContext("2d", { willReadFrequently: true })!;
  cx.drawImage(img, 0, 0);
  const rgba = cx.getImageData(0, 0, w, h).data;
  const data = new Uint8Array(w * h);
  for (let i = 0; i < data.length; i++) data[i] = rgba[i * 4];
  return { data, w, h };
}

/** Carregado uma vez por página (compartilhado entre remontagens). */
let assetsPromise: Promise<Assets> | null = null;
function loadAssets() {
  assetsPromise ??= Promise.all([
    loadImage(LUM_SRC).then(readLum),
    loadImage(PHOTO_SRC).catch(() => loadImage(PHOTO_FALLBACK)),
  ])
    .then(([lum, photo]) => ({ lum, photo }))
    .catch((err) => {
      assetsPromise = null;
      throw err;
    });
  return assetsPromise;
}

/** Luminância (0 a 1) com interpolação bilinear; u, v em [0, 1]. */
function sample(lum: Lum, u: number, v: number) {
  const fx = clamp01(u) * (lum.w - 1);
  const fy = clamp01(v) * (lum.h - 1);
  const x0 = Math.floor(fx);
  const y0 = Math.floor(fy);
  const x1 = Math.min(x0 + 1, lum.w - 1);
  const y1 = Math.min(y0 + 1, lum.h - 1);
  const tx = fx - x0;
  const ty = fy - y0;
  const d = lum.data;
  const top = d[y0 * lum.w + x0] * (1 - tx) + d[y0 * lum.w + x1] * tx;
  const bottom = d[y1 * lum.w + x0] * (1 - tx) + d[y1 * lum.w + x1] * tx;
  return (top * (1 - ty) + bottom * ty) / 255;
}

/**
 * Perfil do urso em linhas (canvas 2D, sem WebGL). Cada linha horizontal sobe
 * conforme a luminância da foto e ondula de leve; o cursor afasta as linhas;
 * cinco barras oscilam devagar e mostram a foto em cor natural.
 * Desempenho: a luminância de cada ponto é calculada só no redimensionamento;
 * por quadro, os trechos são agrupados por opacidade (arredondada a 0,1) num
 * único traço por grupo. O laço só roda com a seção na tela e a aba visível;
 * as imagens só carregam com a seção a ~400 px da tela.
 * Níveis (lib/quality.ts): high 190 × 200 e medium 140 × 150, animados; low
 * 110 × 120, um único desenho estático. prefers-reduced-motion: desenho
 * completo estático (sem onda, entrada nem oscilação).
 * O mesmo laço desenha o fundo em movimento da seção (bearTexture.ts, no
 * canvas [data-bear-bg]) e liga data-bear-live na seção enquanto ela está na
 * tela (a grade de pontos do fundo só desliza assim; ver globals.css).
 */
export default function BearLinesCanvas({ label }: { label: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const tier = useTier();
  const level: Level = tier === "high" ? "high" : tier === "medium" ? "medium" : "low";

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const box = canvas.parentElement ?? canvas;
    const section = canvas.closest("section") ?? box;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const animated = level !== "low" && !reduced;
    const { rows, cols } = GRID[level];
    const bgCanvas = section.querySelector<HTMLCanvasElement>("canvas[data-bear-bg]");
    const texture = bgCanvas && section instanceof HTMLElement ? createBearTexture(bgCanvas, section, level, reduced) : null;
    section.toggleAttribute("data-bear-static", !animated);

    let assets: Assets | null = null;
    let W = 0;
    let H = 0;
    let dpr = 1;
    let gap = 0;
    const L = new Float32Array(rows * cols);
    const base = new Float32Array(rows);
    let cover = { x: 0, y: 0, w: 0, h: 0 };

    let disposed = false;
    let visible = false;
    let entered = false;
    let hidden = document.hidden;
    let raf = 0;
    let last = 0;
    let clock = 0;
    let enterAt = -1;
    const pointer = { x: 0, y: 0, on: false, s: 0 };

    const ready = () => !!assets && W > 0 && H > 0;

    /** Luminância de cada ponto e posição base de cada linha (muda só com o tamanho). */
    const prepare = () => {
      if (!assets || !W || !H) return;
      gap = H / rows;
      for (let i = 0; i < rows; i++) {
        base[i] = (i + 0.8) * gap;
        const v = base[i] / H;
        for (let j = 0; j < cols; j++) {
          const raw = sample(assets.lum, j / (cols - 1), v);
          L[i * cols + j] = Math.pow(clamp01((raw - 0.22) / 0.55), 1.15);
        }
      }
      const { naturalWidth: iw, naturalHeight: ih } = assets.photo;
      const s = Math.max(W / iw, H / ih);
      cover = { w: iw * s, h: ih * s, x: (W - iw * s) / 2, y: (H - ih * s) / 2 };
    };

    const drawLines = (t: number, progress: number, wave: boolean) => {
      const paths = Array.from({ length: 11 }, () => new Path2D());
      const amp = gap * 2.2;
      const R = 0.16 * Math.min(W, H);
      const R2 = R * R;
      const push = pointer.s;
      for (let i = 0; i < rows; i++) {
        const v = i / (rows - 1);
        const reveal = clamp01((progress * 1.2 - v) / 0.2);
        if (reveal <= 0) break; // as de baixo ainda não apareceram
        let bucket = -1;
        let px = 0;
        let py = 0;
        let pl = 0;
        for (let j = 0; j < cols; j++) {
          const u = j / (cols - 1);
          const l = L[i * cols + j];
          let x = u * W;
          let y = base[i] - l * amp;
          if (wave) y += Math.sin(t * 1.3 + u * 9 + v * 15) * 1.6 * l;
          if (push > 0.001) {
            const dx = x - pointer.x;
            const dy = y - pointer.y;
            const d2 = dx * dx + dy * dy;
            if (d2 < R2 && d2 > 0.0001) {
              const d = Math.sqrt(d2);
              const k = 1 - d / R;
              const off = (k * k * 20 * push) / d;
              x += dx * off;
              y += dy * off;
            }
          }
          if (j > 0) {
            const a = (0.04 + 0.94 * (pl + l) * 0.5) * reveal;
            if (a < 0.02) bucket = -1;
            else {
              const k = Math.round(a * 10);
              if (k !== bucket) {
                paths[k].moveTo(px, py);
                bucket = k;
              }
              paths[k].lineTo(x, y);
            }
          }
          px = x;
          py = y;
          pl = l;
        }
      }
      ctx.lineWidth = 1;
      ctx.lineJoin = "round";
      for (let k = 0; k <= 10; k++) {
        ctx.strokeStyle = `rgba(236,238,242,${k === 0 ? 0.04 : k / 10})`;
        ctx.stroke(paths[k]);
      }
    };

    const drawBars = (t: number, alpha: number, moving: boolean) => {
      if (alpha <= 0 || !assets) return;
      ctx.save();
      ctx.globalAlpha = alpha;
      const frame = moving ? Math.floor((t * 1000) / 180) : 0;
      BARS.forEach((b, bi) => {
        const off = moving ? Math.sin(t * b.vel + b.phase) * 0.03 * W : 0;
        const x = b.x * W + off;
        const w = Math.max(1, b.w * W);
        const y0 = b.y0 * H;
        const h = b.y1 * H - y0;
        if (!b.photo) {
          ctx.fillStyle = BAR_SOLID;
          ctx.fillRect(x, y0, w, h);
          return;
        }
        ctx.save();
        ctx.beginPath();
        ctx.rect(x, y0, w, h);
        ctx.clip();
        ctx.drawImage(assets!.photo, cover.x, cover.y, cover.w, cover.h);
        ctx.restore();
        ctx.strokeStyle = BAR_LINE;
        ctx.lineWidth = 1;
        ctx.strokeRect(Math.round(x) + 0.5, Math.round(y0) + 0.5, Math.round(w) - 1, Math.round(h) - 1);
        // "ticks" à direita, piscando a cada ~180 ms
        ctx.fillStyle = TICK;
        const step = 6;
        for (let n = 0; n * step < h - 2; n++) {
          if (hash(bi, n, frame) < 0.45) continue;
          ctx.fillRect(Math.round(x + w) + 3, Math.round(y0 + n * step) + 2, 3 + Math.round(hash(n, bi, frame + 7) * 6), 1);
        }
      });
      ctx.restore();
    };

    const render = () => {
      if (!ready()) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);
      if (!animated) {
        drawLines(0, 1, false);
        drawBars(0, 1, false);
        return;
      }
      if (!entered) return; // a entrada só começa com a seção 25% na tela
      if (enterAt < 0) enterAt = clock;
      const p = clamp01((clock - enterAt) / ENTER_S);
      drawLines(clock, p, true);
      drawBars(clock, clamp01((p - BARS_FROM) / 0.35), true);
    };

    const bearRuns = () => animated && entered && ready();
    const shouldRun = () => visible && !hidden && !disposed && (bearRuns() || !!texture?.animated);
    const frame = (now: number) => {
      raf = 0;
      if (!shouldRun()) return;
      const dt = last ? Math.min((now - last) / 1000, 0.05) : 0;
      last = now;
      if (bearRuns()) {
        clock += dt;
        pointer.s += ((pointer.on ? 1 : 0) - pointer.s) * Math.min(1, dt * 8);
        render();
      }
      texture?.frame(dt);
      raf = requestAnimationFrame(frame);
    };
    const syncLive = () => section.toggleAttribute("data-bear-live", visible && !hidden);
    const start = () => {
      if (raf || !shouldRun()) return;
      last = 0;
      raf = requestAnimationFrame(frame);
    };
    const stop = () => {
      cancelAnimationFrame(raf);
      raf = 0;
    };
    /** Estático: um desenho quando há imagens e tamanho. Animado: tenta (re)iniciar o laço. */
    const refresh = () => (animated ? start() : render());

    const resize = () => {
      const r = box.getBoundingClientRect();
      W = r.width;
      H = r.height;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      prepare();
      if (animated) render(); // não deixa o quadro em branco até o próximo frame
      refresh();
    };
    const ro = new ResizeObserver(resize);
    ro.observe(box);
    const bgRo = texture ? new ResizeObserver(() => texture.resize()) : null;
    bgRo?.observe(section);

    // imagens só com a seção perto da tela
    const nearIo = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return;
        nearIo.disconnect();
        loadAssets()
          .then((a) => {
            if (disposed) return;
            assets = a;
            prepare();
            refresh();
          })
          .catch((err) => console.warn("[urso em linhas]", err));
      },
      { rootMargin: "400px 0px" },
    );
    nearIo.observe(section);

    // na tela: roda o laço; 25% visível: começa a entrada
    const viewIo = new IntersectionObserver(
      ([e]) => {
        visible = e.isIntersecting;
        if (e.intersectionRatio >= 0.25) entered = true;
        syncLive();
        if (visible) start();
        else stop();
      },
      { threshold: [0, 0.25] },
    );
    viewIo.observe(section);

    const onVisibility = () => {
      hidden = document.hidden;
      syncLive();
      if (hidden) stop();
      else start();
    };
    document.addEventListener("visibilitychange", onVisibility);

    const onMove = (e: PointerEvent) => {
      if (e.pointerType === "touch") return;
      const r = canvas.getBoundingClientRect();
      pointer.x = e.clientX - r.left;
      pointer.y = e.clientY - r.top;
      pointer.on = true;
    };
    const onLeave = () => (pointer.on = false);
    if (animated) {
      canvas.addEventListener("pointermove", onMove);
      canvas.addEventListener("pointerleave", onLeave);
    }

    return () => {
      disposed = true;
      stop();
      ro.disconnect();
      bgRo?.disconnect();
      texture?.dispose();
      section.removeAttribute("data-bear-live");
      section.removeAttribute("data-bear-static");
      nearIo.disconnect();
      viewIo.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
      canvas.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("pointerleave", onLeave);
    };
  }, [level]);

  return <canvas ref={ref} role="img" aria-label={label} className="absolute inset-0 block h-full w-full" />;
}
