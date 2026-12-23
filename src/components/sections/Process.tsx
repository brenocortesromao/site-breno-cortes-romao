"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import BlurRevealTitle from "@/components/BlurRevealTitle";
import GraphicLayer from "@/components/graphics/GraphicLayer";
import LiquidDrop from "@/components/graphics/LiquidDrop";
import ResilientBoundary from "@/components/ResilientBoundary";
import { presetFor, useSceneTier, useWebglSlot } from "@/lib/quality";
import { webglSupport } from "@/lib/webgl";

gsap.registerPlugin(useGSAP);

export type ProcessCopy = {
  eyebrow: string;
  title: string;
  /** title: nome da etapa; text: frase curta. */
  steps: { title: string; text: string }[];
  note: string;
};

/** Etapa final da gota: o anel (ver LiquidDrop). */
const RING_STAGE = 5;
/** Duração do traço da linha (s). */
const LINE_S = 1.8;

/**
 * "Como funciona": seção PRETA com grade técnica (linhas finas claras, baixa
 * opacidade), com cerca de uma tela de altura. Título compacto, nota curta e,
 * à direita do título, a gota de metal líquido (LiquidDrop).
 * As 5 etapas ficam numa linha (grade de 5 colunas no desktop), ligadas por
 * uma linha fina que se desenha da esquerda para a direita quando a seção
 * entra na tela (IntersectionObserver, uma vez); cada etapa acende quando a
 * linha chega nela e a gota acompanha (uma forma por etapa, termina no anel).
 * Celular e tablet: etapas empilhadas, compactas, com a linha vertical fina à
 * esquerda.
 * Sem JS / reduced motion: linha e etapas completas, e a gota mostra o anel estático.
 */
export default function Process({ copy }: { copy: ProcessCopy }) {
  const root = useRef<HTMLElement>(null);
  const list = useRef<HTMLOListElement>(null);
  /** Etapa atual (0 a 5) lida pela gota a cada quadro. */
  const stage = useRef(0);
  const [drop, setDrop] = useState<{ light: boolean; reduce: boolean; webgl: boolean } | null>(null);
  /** A gota só existe com a seção perto da tela e com vaga no orçamento de contextos. */
  const near = useWebglSlot(root);
  const [dropFailed, setDropFailed] = useState(false);
  const handleDropFail = useCallback(() => setDropFailed(true), []);
  const tier = useSceneTier("gota", root, !!drop?.webgl && !dropFailed && near);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- leitura única de capacidades do navegador
    setDrop({
      light: window.matchMedia("(pointer: coarse)").matches,
      reduce: window.matchMedia("(prefers-reduced-motion: reduce)").matches,
      // sem WebGL2 ou renderizador por software: sem gota (o espaço fica reservado)
      webgl: webglSupport().webgl2,
    });
  }, []);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        const ol = list.current!;
        const steps = gsap.utils.toArray<HTMLElement>("[data-step]", ol);
        const n = steps.length;
        const tl = gsap
          .timeline({ paused: true, onComplete: () => void (stage.current = RING_STAGE) })
          .fromTo("[data-process-line='x']", { scaleX: 0 }, { scaleX: 1, duration: LINE_S, ease: "power1.inOut" }, 0)
          .fromTo("[data-process-line='y']", { scaleY: 0 }, { scaleY: 1, duration: LINE_S, ease: "power1.inOut" }, 0);
        steps.forEach((step, i) => {
          const at = (i / Math.max(n - 1, 1)) * LINE_S * 0.92;
          tl.call(() => void (stage.current = i), [], at).fromTo(
            step.querySelectorAll("[data-step-dot], [data-step-body]"),
            { opacity: 0.2, y: 8 },
            { opacity: 1, y: 0, duration: 0.5, ease: "power2.out" },
            at,
          );
        });
        tl.progress(0);
        const io = new IntersectionObserver(
          ([e]) => {
            if (!e.isIntersecting) return;
            io.disconnect();
            tl.play();
          },
          { threshold: 0.35 },
        );
        io.observe(ol);
        return () => {
          io.disconnect();
          tl.kill();
        };
      });
    },
    { scope: root },
  );

  return (
    <section
      ref={root}
      id="como-funciona"
      data-theme="dark"
      aria-labelledby="como-funciona-title"
      className="relative z-10 overflow-clip"
    >
      <GraphicLayer variant="grid" />
      <div className="m-sec relative mx-auto w-full max-w-[1600px] px-6 py-[clamp(5rem,12lvh,9rem)] md:px-12">
        <div className="flex flex-col gap-8 md:flex-row md:items-center md:justify-between md:gap-12">
          <div className="min-w-0">
            <p className="font-mono text-[11px] uppercase tracking-[0.28em] text-silver m-center">{copy.eyebrow}</p>
            <BlurRevealTitle
              id="como-funciona-title"
              className="m-center m-g16 mt-5 text-[clamp(1.6rem,2.3vw,2.5rem)] font-semibold leading-[1.05] tracking-[-0.045em]"
              text={copy.title}
            />
            <p className="m-center-p m-g20 mt-5 max-w-2xl text-sm leading-relaxed text-silver md:text-[15px]">{copy.note}</p>
          </div>
          {/* gota de metal líquido; o espaço fica reservado mesmo sem o canvas montado */}
          <div className="mx-auto aspect-square w-32 shrink-0 md:mx-0 md:w-[min(26svh,13rem)]">
            {drop?.webgl && !dropFailed && (
              <ResilientBoundary name="gota" onGiveUp={handleDropFail}>
                {(onLost) =>
                  near && (
                    <LiquidDrop
                      stageRef={stage}
                      light={drop.light || tier === "low"}
                      maxDpr={presetFor(tier).maxDpr}
                      reduceMotion={drop.reduce}
                      onLost={onLost}
                      className="h-full w-full"
                    />
                  )
                }
              </ResilientBoundary>
            )}
          </div>
        </div>

        <ol ref={list} className="relative m-g40 mt-12 grid gap-7 pl-8 lg:mt-16 lg:grid-cols-5 lg:gap-8 lg:pl-0 lg:pt-8">
          {/* trilho + linha desenhada: horizontal no desktop, vertical à esquerda no celular */}
          <span aria-hidden="true" className="absolute left-0 right-0 top-0 hidden h-px bg-line lg:block" />
          <span
            data-process-line="x"
            aria-hidden="true"
            className="absolute left-0 right-0 top-0 hidden h-px origin-left bg-foreground lg:block"
          />
          <span aria-hidden="true" className="absolute bottom-1 left-[3px] top-1 w-px bg-line lg:hidden" />
          <span
            data-process-line="y"
            aria-hidden="true"
            className="absolute bottom-1 left-[3px] top-1 w-px origin-top bg-foreground lg:hidden"
          />
          {copy.steps.map((step, i) => (
            <li key={step.title} data-step className="relative min-w-0">
              <span
                data-step-dot
                aria-hidden="true"
                className="absolute -left-8 top-1 h-[7px] w-[7px] rounded-full bg-foreground lg:-top-[35px] lg:left-0"
              />
              <div data-step-body>
                <p className="font-mono text-[11px] uppercase tracking-[0.22em] text-silver">{String(i + 1).padStart(2, "0")}</p>
                <h3 className="mt-2 text-[clamp(1.15rem,1.5vw,1.45rem)] font-semibold leading-[1.15] tracking-[-0.03em]">{step.title}</h3>
                <p className="mt-2 max-w-sm text-sm leading-relaxed text-silver md:text-[15px]">{step.text}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
