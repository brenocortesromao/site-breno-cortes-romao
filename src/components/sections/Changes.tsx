"use client";

import { useRef, useState } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";

gsap.registerPlugin(useGSAP);

export type ChangesCopy = {
  eyebrow: string;
  title: string;
  before: string;
  after: string;
  /** Rótulo dos botões numerados, com {n} e {total} (ex.: "Item 3 de 6"). */
  itemLabel: string;
  rows: { before: string; after: string }[];
};

/** Tempos do ciclo (s): entrada do "antes", espera, troca e espera no "depois". */
const ENTER = 0.5;
const HOLD_BEFORE = 1.4;
const SWAP = 0.85;
const HOLD_AFTER = 2;
const ITEM = ENTER + HOLD_BEFORE + SWAP + HOLD_AFTER;

const pad = (n: number) => String(n).padStart(2, "0");

/**
 * "O que muda": antes/depois em cerca de uma tela, sem pin. Título à esquerda;
 * à direita, uma linha por vez (data-mode="cycle", sem reduced motion): o
 * "antes" em cinza, a troca para o "depois" em branco (o antes sobe e some, o
 * depois entra por baixo numa máscara, o sublinhado desliza de ANTES para
 * DEPOIS), espera e passa ao próximo. Contador, linha de progresso e números
 * clicáveis (levam ao item e reiniciam o ciclo dali). Hover na frase pausa.
 * O ciclo só corre com a seção na tela e a aba visível.
 * Sem JS / reduced motion: lista compacta com todos os pares, sem animação.
 * Os textos estão sempre no HTML (leitura e indexação). O fundo de montanhas
 * fica fora deste componente (MountainBackdrop, na página).
 */
export default function Changes({ copy }: { copy: ChangesCopy }) {
  const root = useRef<HTMLElement>(null);
  const [active, setActive] = useState(0);
  const goRef = useRef<((i: number) => void) | null>(null);
  const total = copy.rows.length;

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        const section = root.current!;
        section.dataset.mode = "cycle";
        const q = <T extends Element = HTMLElement>(sel: string) => section.querySelector<T>(sel)!;
        const rows = gsap.utils.toArray<HTMLElement>("[data-change-row]", section);
        const phrases = (row: HTMLElement) => row.querySelectorAll<HTMLElement>("[data-before],[data-after]");
        const stage = q("[data-stage]");
        const fill = q("[data-progress]");
        const line = q("[data-tab-line]");
        const tabBefore = q("[data-tab-before]");
        const tabAfter = q("[data-tab-after]");
        const beforeOn = q("[data-tab-before-on]");
        const afterOn = q("[data-tab-after-on]");
        const arrow = q("[data-tab-arrow]");
        const under = (el: HTMLElement) => ({ x: el.offsetLeft, width: el.offsetWidth });

        rows.forEach((row) => gsap.set(phrases(row), { autoAlpha: 0 }));
        gsap.set(line, under(tabBefore));
        gsap.set(fill, { scaleX: 0 });

        let index = -1;
        let tl: gsap.core.Timeline | null = null;
        let visible = false;
        let hovered = false;

        const sync = () => {
          if (!tl) return;
          if (visible && !document.hidden && !hovered) tl.play();
          else tl.pause();
        };

        const go = (i: number) => {
          const prev = index;
          index = i;
          setActive(i);
          tl?.kill();
          const row = rows[i];
          const before = row.querySelector<HTMLElement>("[data-before]")!;
          const after = row.querySelector<HTMLElement>("[data-after]")!;
          rows.forEach((r, k) => {
            if (k !== i && k !== prev) gsap.set(phrases(r), { autoAlpha: 0 });
          });
          gsap.set(after, { autoAlpha: 0, yPercent: 110 });
          tl = gsap.timeline({ paused: true, defaults: { ease: "power2.inOut" }, onComplete: () => go((i + 1) % rows.length) });
          tl.fromTo(fill, { scaleX: 0 }, { scaleX: 1, duration: ITEM, ease: "none" }, 0);
          // saída do item anterior e entrada do "antes" por baixo
          if (prev >= 0 && prev !== i) tl.to(phrases(rows[prev]), { autoAlpha: 0, yPercent: -110, duration: 0.4, ease: "power2.in" }, 0);
          tl.fromTo(before, { autoAlpha: 0, yPercent: 110 }, { autoAlpha: 1, yPercent: 0, duration: ENTER, ease: "power2.out" }, prev >= 0 ? 0.15 : 0)
            // aba volta para ANTES
            .to(line, { x: () => under(tabBefore).x, width: () => under(tabBefore).width, duration: 0.4 }, 0)
            .to(beforeOn, { opacity: 1, duration: 0.3 }, 0)
            .to(afterOn, { opacity: 0, duration: 0.3 }, 0);
          // troca: "antes" sai por cima; "depois" (branco + brilho) entra por baixo
          const s = ENTER + HOLD_BEFORE;
          tl.to(before, { yPercent: -110, autoAlpha: 0, ease: "power2.in", duration: 0.5 }, s)
            .to(after, { yPercent: 0, autoAlpha: 1, ease: "power2.out", duration: 0.55 }, s + 0.3)
            .to(line, { x: () => under(tabAfter).x, width: () => under(tabAfter).width, duration: 0.4 }, s + 0.3)
            .to(beforeOn, { opacity: 0, duration: 0.3 }, s + 0.3)
            .to(afterOn, { opacity: 1, duration: 0.3 }, s + 0.4)
            .to(arrow, { keyframes: [{ x: 7, duration: 0.18, ease: "power2.out" }, { x: 2, duration: 0.25, ease: "power2.inOut" }] }, s + 0.32)
            // espera no "depois" até o fim do item
            .set({}, {}, ITEM);
          sync();
        };
        goRef.current = (i: number) => go(i);

        const io = new IntersectionObserver(
          ([e]) => {
            visible = e.isIntersecting;
            if (visible && index < 0) go(0);
            else sync();
          },
          { threshold: 0.35 },
        );
        io.observe(section);
        const onVisibility = () => sync();
        document.addEventListener("visibilitychange", onVisibility);
        const onEnter = (e: PointerEvent) => {
          if (e.pointerType === "touch") return;
          hovered = true;
          sync();
        };
        const onLeave = () => {
          hovered = false;
          sync();
        };
        stage.addEventListener("pointerenter", onEnter);
        stage.addEventListener("pointerleave", onLeave);

        return () => {
          tl?.kill();
          io.disconnect();
          document.removeEventListener("visibilitychange", onVisibility);
          stage.removeEventListener("pointerenter", onEnter);
          stage.removeEventListener("pointerleave", onLeave);
          goRef.current = null;
          rows.forEach((row) => gsap.set(phrases(row), { clearProps: "all" }));
          gsap.set([fill, line, beforeOn, afterOn, arrow], { clearProps: "all" });
          delete section.dataset.mode;
        };
      });
    },
    { scope: root },
  );

  const current = copy.rows[active];

  return (
    <section ref={root} id="o-que-muda" data-theme="gradient" aria-labelledby="o-que-muda-title" className="group relative z-10 flex min-h-svh items-center">
      <div className="m-sec mx-auto grid w-full max-w-[1600px] gap-12 px-6 py-[clamp(5rem,12lvh,8rem)] md:px-12 lg:grid-cols-12 lg:items-center lg:gap-8">
        <div className="lg:col-span-5">
          <p className="font-mono text-[11px] uppercase tracking-[0.28em] text-silver m-center">{copy.eyebrow}</p>
          <h2
            id="o-que-muda-title"
            className="m-center m-g16 mt-6 max-w-[12em] text-[clamp(1.6rem,3.5vw,3.85rem)] font-semibold leading-[0.98] tracking-[-0.055em]"
          >
            {copy.title}
          </h2>
        </div>

        <div className="min-w-0 lg:col-span-7">
          {/* Indicador de aba antes → depois (só no ciclo). Cada rótulo tem duas
              camadas sobrepostas (apagada / acesa) para trocar cor e peso sem
              mudar a largura; o sublinhado único desliza entre eles. */}
          <span
            aria-hidden="true"
            className="relative hidden h-fit items-center gap-2 pb-2 font-mono text-[10px] uppercase tracking-[0.22em] group-data-[mode=cycle]:inline-flex"
          >
            <span data-tab-before className="grid">
              <span className="[grid-area:1/1] font-semibold text-silver opacity-45">{copy.before}</span>
              <span data-tab-before-on className="[grid-area:1/1] font-semibold text-foreground">{copy.before}</span>
            </span>
            <span data-tab-arrow className="inline-block text-silver">→</span>
            <span data-tab-after className="grid">
              <span className="[grid-area:1/1] font-semibold text-silver opacity-45">{copy.after}</span>
              <span data-tab-after-on className="[grid-area:1/1] font-bold text-foreground opacity-0 [text-shadow:0_0_12px_rgba(225,228,233,0.45)]">
                {copy.after}
              </span>
            </span>
            <span data-tab-line className="absolute bottom-0 left-0 h-px w-8 bg-foreground" />
          </span>

          {/* Frase do ciclo. No ciclo, as linhas ficam empilhadas na mesma célula
              (a altura é a da maior frase, sem saltos); o leitor de tela ouve o
              par ativo pela região viva. Fora do ciclo, é a lista compacta. */}
          <div data-stage className="group-data-[mode=cycle]:mt-6">
            <p aria-live="polite" aria-atomic="true" className="sr-only">
              <span className="hidden group-data-[mode=cycle]:inline">
                {copy.before}: {current.before} {copy.after}: {current.after}
              </span>
            </p>
            <ol className="grid gap-5 group-data-[mode=cycle]:gap-0 group-data-[mode=cycle]:overflow-hidden group-data-[mode=cycle]:[&>li]:[grid-area:1/1]">
              {copy.rows.map((row, i) => (
                <li
                  key={i}
                  data-change-row
                  className="grid gap-1 text-[18px] leading-[1.35] tracking-[-0.01em] group-data-[mode=cycle]:gap-0 group-data-[mode=cycle]:[&>*]:[grid-area:1/1]"
                >
                  <p
                    data-before
                    className="text-silver group-data-[mode=cycle]:text-[clamp(1.35rem,2.4vw,2.3rem)] group-data-[mode=cycle]:font-light group-data-[mode=cycle]:leading-[1.2] group-data-[mode=cycle]:tracking-[-0.03em]"
                  >
                    <span className="sr-only">{copy.before}: </span>
                    {row.before}
                    <span aria-hidden="true" className="ml-2 text-silver group-data-[mode=cycle]:hidden">→</span>
                  </p>
                  <p
                    data-after
                    className="font-semibold group-data-[mode=cycle]:text-[clamp(1.35rem,2.4vw,2.3rem)] group-data-[mode=cycle]:leading-[1.2] group-data-[mode=cycle]:tracking-[-0.03em]"
                  >
                    <span className="text-silver-gradient">
                      <span className="sr-only">{copy.after}: </span>
                      {row.after}
                    </span>
                  </p>
                </li>
              ))}
            </ol>
          </div>

          {/* contador, progresso e números (só no ciclo) */}
          <div className="mt-10 hidden flex-col gap-4 group-data-[mode=cycle]:flex">
            <div className="flex items-center gap-4">
              <span aria-hidden="true" className="shrink-0 font-mono text-[11px] tracking-[0.2em] text-foreground">
                {pad(active + 1)} <span className="text-silver">/ {pad(total)}</span>
              </span>
              <span aria-hidden="true" className="relative h-px flex-1 overflow-hidden bg-line">
                <span data-progress className="absolute inset-0 origin-left bg-foreground" />
              </span>
            </div>
            <div className="-mx-2 flex overflow-x-auto [scrollbar-width:none]">
              {copy.rows.map((_, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => goRef.current?.(i)}
                  aria-label={copy.itemLabel.replace("{n}", String(i + 1)).replace("{total}", String(total))}
                  aria-current={i === active ? "true" : undefined}
                  className={`shrink-0 px-2 py-2 font-mono text-[11px] tracking-[0.16em] transition-colors hover:text-foreground focus-visible:text-foreground ${
                    i === active ? "text-foreground" : "text-silver opacity-60"
                  }`}
                >
                  {pad(i + 1)}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
