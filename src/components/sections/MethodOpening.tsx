"use client";

import { useEffect, useRef } from "react";
import { useTier } from "@/lib/quality";

export type MethodOpeningCopy = {
  titleTop: string;
  titleBottom: string;
  pill: string;
  ai: string;
  left: { label: string; items: string[] };
  right: { label: string; items: string[] };
  note: string;
  cycle: string;
};

/**
 * Infinito vertical (lemniscata de Gerono): y = H sen t, x = W sen t cos t,
 * no viewBox -160 -320 320 640. Calculado uma vez (o mesmo no servidor e no
 * navegador); o comprimento é a soma dos segmentos.
 */
const GH = 280;
const GW = 300;
const STEPS = 240;
const { d: INF_PATH, length: INF_LEN } = (() => {
  let d = "";
  let length = 0;
  let px = 0;
  let py = 0;
  for (let i = 0; i <= STEPS; i++) {
    const t = (i / STEPS) * Math.PI * 2;
    const x = GW * Math.sin(t) * Math.cos(t);
    const y = GH * Math.sin(t);
    d += `${i ? "L" : "M"}${x.toFixed(2)} ${y.toFixed(2)}`;
    if (i) length += Math.hypot(x - px, y - py);
    px = x;
    py = y;
  }
  return { d: `${d}Z`, length };
})();
/** Dois traços (20% do contorno cada), em lados opostos. */
const SEG = INF_LEN * 0.2;
const DASH = `${SEG} ${INF_LEN / 2 - SEG} ${SEG} ${INF_LEN / 2 - SEG}`;

const FOREST = "/natureza/floresta";
const MOUNTAIN = "/natureza/montanha";

/**
 * Abertura de "Como funciona", acima das etapas: imagem dividida em duas
 * metades (floresta em cor em cima, montanha em preto e branco embaixo, com
 * escurecimento nas bordas e uma linha fina entre elas), um infinito vertical
 * no centro com dois traços brancos correndo pelo contorno (o scroll acelera)
 * e dois anéis de vidro nos centros dos laços. Títulos nos cantos e rótulos
 * verticais nas laterais. Estilos .mo-* em globals.css.
 * Parallax leve das metades com o scroll e com o mouse.
 * Níveis (lib/quality.ts): no low, anéis sem backdrop-filter (só a borda
 * translúcida) e traços animando sem parallax. prefers-reduced-motion: traços
 * parados e sem parallax. O laço só roda com o bloco na tela e a aba visível.
 * O primeiro título é o h2 da seção (#como-funciona-title).
 */
export default function MethodOpening({ copy }: { copy: MethodOpeningCopy }) {
  const root = useRef<HTMLDivElement>(null);
  const tier = useTier();
  const lite = tier === "low" || tier === "none";

  useEffect(() => {
    const ban = root.current;
    if (!ban) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce) return; // traços parados, sem parallax (estado do HTML)
    const parallax = !lite;
    const top = ban.querySelector<HTMLElement>(".mo-top .mo-img");
    const bot = ban.querySelector<HTMLElement>(".mo-bot .mo-img");
    const r1 = ban.querySelector<HTMLElement>(".mo-ring.r1");
    const r2 = ban.querySelector<HTMLElement>(".mo-ring.r2");
    const inf = ban.querySelector<SVGSVGElement>(".mo-inf");
    const bars = ban.querySelector<SVGPathElement>(".mo-bars");
    if (!bars) return;

    let tx = 0;
    let ty = 0;
    let cx = 0;
    let cy = 0;
    let off = 0;
    let last = 0;
    let lastP = -1;
    let boost = 0;
    let raf = 0;
    let visible = false;

    const onMove = (e: PointerEvent) => {
      if (e.pointerType === "touch") return;
      const r = ban.getBoundingClientRect();
      tx = (e.clientX - r.left) / r.width - 0.5;
      ty = (e.clientY - r.top) / r.height - 0.5;
    };
    const onLeave = () => {
      tx = ty = 0;
    };
    if (parallax) {
      ban.addEventListener("pointermove", onMove);
      ban.addEventListener("pointerleave", onLeave);
    }

    const tick = (now: number) => {
      raf = 0;
      if (!visible || document.hidden) return;
      raf = requestAnimationFrame(tick);
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
      last = now;
      const vh = window.innerHeight;
      const r = ban.getBoundingClientRect();
      const p = Math.max(0, Math.min(1, (vh - r.top) / (vh + r.height)));
      // rolar a página acelera os traços
      if (lastP >= 0) boost += Math.abs(p - lastP) * 900;
      lastP = p;
      boost *= 0.92;
      off -= (INF_LEN * 0.09 + boost * INF_LEN * 0.01) * dt;
      bars.style.strokeDashoffset = String(off);
      if (!parallax) return;
      cx += (tx - cx) * 0.06;
      cy += (ty - cy) * 0.06;
      const k = p - 0.5;
      if (r1) r1.style.transform = `translate3d(${cx * 24}px,0,0)`;
      if (r2) r2.style.transform = `translate3d(${cx * -24}px,0,0)`;
      if (top) top.style.transform = `translate3d(${cx * -18}px,${k * -60}px,0) scale(1.06)`;
      if (bot) bot.style.transform = `translate3d(${cx * 18}px,${k * 60}px,0) scale(1.06)`;
      if (inf) inf.style.transform = `translate3d(${cx * 10}px,${cy * 10}px,0) rotate(${cx * 6}deg)`;
    };
    const start = () => {
      if (raf || !visible || document.hidden) return;
      last = 0;
      raf = requestAnimationFrame(tick);
    };
    const stop = () => {
      cancelAnimationFrame(raf);
      raf = 0;
    };
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      if (visible) start();
      else stop();
    });
    io.observe(ban);
    const onVisibility = () => (document.hidden ? stop() : start());
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      stop();
      io.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
      ban.removeEventListener("pointermove", onMove);
      ban.removeEventListener("pointerleave", onLeave);
      [top, bot, r1, r2, inf].forEach((el) => el?.style.removeProperty("transform"));
    };
  }, [lite]);

  return (
    <div ref={root} className={`mo${lite ? " mo-lite" : ""}`}>
      <div aria-hidden="true" className="mo-half mo-top">
        <div className="mo-img">
          <picture>
            <source type="image/webp" srcSet={`${FOREST}-800.webp 800w, ${FOREST}-1600.webp 1600w`} sizes="100vw" />
            <img src={`${FOREST}-1600.jpg`} srcSet={`${FOREST}-800.jpg 800w, ${FOREST}-1600.jpg 1600w`} sizes="100vw" alt="" loading="lazy" decoding="async" />
          </picture>
        </div>
      </div>
      <div aria-hidden="true" className="mo-half mo-bot">
        <div className="mo-img">
          <picture>
            <source type="image/webp" srcSet={`${MOUNTAIN}-1200.webp 1200w, ${MOUNTAIN}-2400.webp 2400w`} sizes="100vw" />
            <img src={`${MOUNTAIN}-2400.jpg`} srcSet={`${MOUNTAIN}-1200.jpg 1200w, ${MOUNTAIN}-2400.jpg 2400w`} sizes="100vw" alt="" loading="lazy" decoding="async" />
          </picture>
        </div>
      </div>
      <div aria-hidden="true" className="mo-seam" />

      <h2 id="como-funciona-title" className="mo-h mo-tl">
        {copy.titleTop}
      </h2>
      <div aria-hidden="true" className="mo-tag mo-tr">
        <i />
        <b>{copy.pill}</b>
      </div>
      <p className="mo-small mo-str">{copy.ai}</p>

      <div aria-hidden="true" className="mo-ring r1" />
      <svg aria-hidden="true" className="mo-inf" viewBox="-160 -320 320 640">
        <path d={INF_PATH} fill="none" stroke="rgba(255,255,255,.14)" strokeWidth="3" />
        <path className="mo-bars" d={INF_PATH} fill="none" stroke="#fff" strokeWidth="24" strokeLinecap="round" strokeDasharray={DASH} />
      </svg>
      <div aria-hidden="true" className="mo-ring r2" />

      <div className="mo-side mo-sl">
        <span className="mo-v">{copy.left.label}</span>
        <span className="mo-l">
          {copy.left.items.map((item, i) => (
            <span key={item} className="block">
              {item}
              {i < copy.left.items.length - 1 ? <span className="sr-only">, </span> : null}
            </span>
          ))}
        </span>
      </div>
      <div className="mo-side mo-sr">
        <span className="mo-v">{copy.right.label}</span>
        <span className="mo-l">
          {copy.right.items.map((item, i) => (
            <span key={item} className="block">
              {item}
              {i < copy.right.items.length - 1 ? <span className="sr-only">, </span> : null}
            </span>
          ))}
        </span>
      </div>

      <div aria-hidden="true" className="mo-tag mo-bl">
        <i />
        <b>{copy.cycle}</b>
      </div>
      <p className="mo-small mo-sbl">{copy.note}</p>
      <p className="mo-h mo-br">{copy.titleBottom}</p>
    </div>
  );
}
