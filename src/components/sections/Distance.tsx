"use client";

import { useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import { revealOnce } from "@/lib/reveal";
import type { DistanceCharts } from "@/content/charts";
import { DecodeLetters, decode, hideLetters, shine, showLetters } from "@/components/decode";
import FlowField, { type FlowStage } from "@/components/graphics/FlowField";

/** Fundo em fluxo (FlowField): correntes bem separadas (a distância). */
const FLOW_STAGES: FlowStage[] = [{ separation: 1, turbulence: 1 }];

gsap.registerPlugin(useGSAP, ScrollTrigger);

export type DistanceCopy = {
  eyebrow: string;
  /**
   * As três frases, conforme o CONTEUDO-SITE.md: a primeira é o título (com a
   * palavra-chave que recebe o reflexo prata no fim da decodificação); as
   * outras duas ficam abaixo, em tamanho de parágrafo.
   */
  charts: { text: string; highlight?: string }[];
};

/** Prepara um path para ser "desenhado": dash = comprimento total, escondido. */
function prepDraw(path: Element | null) {
  if (!(path instanceof SVGPathElement)) return 0;
  const len = path.getTotalLength();
  gsap.set(path, { strokeDasharray: len, strokeDashoffset: len, opacity: 1 });
  return len;
}

/**
 * "A distância", com cerca de uma tela de altura e sem pin: texto à esquerda
 * e UM gráfico à direita, que junta os gráficos A e B do dono
 * (public/graficos/, inline com ids ga- e gb-; ver src/content/charts.ts).
 * Os dois SVGs têm o mesmo viewBox e ficam sobrepostos (B por cima). Animação
 * única de ~2,5 s quando o gráfico entra na tela (IntersectionObserver, uma
 * vez, sem scrub): eixos; as curvas "Negócio" e "Marca" (A) se desenham; a
 * área "a distância" acende; o marco "Direção de marca" aparece e a curva da
 * marca acelera até alcançar a do negócio (B), enquanto a área se apaga.
 * Estado final (também sem JS e com prefers-reduced-motion): só o gráfico B,
 * sem a área.
 * Título: decodificação letra por letra (components/decode.tsx) e reflexo
 * prata na palavra-chave. O texto fica inteiro no HTML (aria-label com a frase
 * completa).
 */
export default function Distance({ copy, charts }: { copy: DistanceCopy; charts: DistanceCharts }) {
  const root = useRef<HTMLElement>(null);
  const [title, ...rest] = copy.charts;

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        const section = root.current!;
        const q = (id: string) => section.querySelector(`#${id}`);
        const qs = (...ids: string[]) => ids.map(q).filter((el): el is Element => !!el);
        const figure = section.querySelector<HTMLElement>("[data-chart]")!;
        const layerA = figure.querySelector("[data-layer='a']");

        // estado inicial: A visível e vazio; B todo escondido
        gsap.set(layerA, { visibility: "visible" });
        gsap.set(
          qs("ga-eixos", "ga-rotulos-eixos", "ga-rotulos", "ga-area-distancia", "ga-area-brilho", "ga-rotulo-distancia", "ga-nota"),
          { opacity: 0 },
        );
        prepDraw(q("ga-curva-negocio"));
        prepDraw(q("ga-curva-marca"));
        gsap.set(
          qs(
            "gb-eixos",
            "gb-rotulos-eixos",
            "gb-area-distancia",
            "gb-curva-negocio",
            "gb-curva-marca-antes",
            "gb-curva-marca-fantasma",
            "gb-marco-direcao",
            "gb-rotulos",
            "gb-nota",
          ),
          { opacity: 0 },
        );
        prepDraw(q("gb-curva-marca-depois"));

        const tl = gsap
          .timeline({ paused: true })
          // A: eixos, curvas, rótulos e a área da distância acendendo
          .to(qs("ga-eixos", "ga-rotulos-eixos"), { opacity: 1, duration: 0.4, ease: "power1.out" }, 0)
          .to(qs("ga-curva-negocio", "ga-curva-marca"), { strokeDashoffset: 0, duration: 1, ease: "power1.inOut" }, 0.1)
          .to(qs("ga-rotulos"), { opacity: 1, duration: 0.3 }, 0.85)
          .to(qs("ga-area-distancia", "ga-area-brilho"), { opacity: 1, duration: 0.4, ease: "power1.out" }, 0.9)
          .to(qs("ga-rotulo-distancia", "ga-nota"), { opacity: 1, duration: 0.3 }, 1.05)
          // B: marco da direção de marca; a curva da marca troca para a de B
          // (o trecho até o marco é idêntico) e o resto vira o fantasma
          .to(qs("gb-marco-direcao"), { opacity: 1, duration: 0.3 }, 1.35)
          .set(qs("gb-curva-marca-antes"), { opacity: 1 }, 1.45)
          .to(qs("ga-curva-marca"), { opacity: 0, duration: 0.3 }, 1.45)
          .to(qs("gb-curva-marca-fantasma"), { opacity: 1, duration: 0.3 }, 1.45)
          .to(qs("ga-rotulos"), { opacity: 0, duration: 0.3 }, 1.45)
          .to(qs("gb-rotulos"), { opacity: 1, duration: 0.3 }, 1.6)
          // a marca acelera e alcança o negócio; a distância se apaga
          .to(q("gb-curva-marca-depois"), { strokeDashoffset: 0, duration: 0.85, ease: "power2.in" }, 1.55)
          .to(qs("ga-area-distancia", "ga-area-brilho", "ga-rotulo-distancia"), { opacity: 0, duration: 0.8 }, 1.6);

        const io = new IntersectionObserver(
          ([e]) => {
            if (!e.isIntersecting) return;
            io.disconnect();
            tl.play();
          },
          { threshold: 0.35 },
        );
        io.observe(figure);

        // título: decodificação ao entrar na tela, uma vez
        const cleanups: (() => void)[] = [() => io.disconnect(), () => tl.kill()];
        section.querySelectorAll<HTMLElement>("[data-decode]").forEach((phrase) => {
          hideLetters(phrase);
          cleanups.push(
            revealOnce({
              trigger: phrase,
              start: "top 85%",
              play: () => cleanups.push(decode(phrase, () => shine(phrase))),
              finish: () => showLetters(phrase),
            }),
          );
        });
        return () => cleanups.forEach((fn) => fn());
      });
    },
    { scope: root },
  );

  return (
    <section
      ref={root}
      id="distancia"
      data-theme="gradient"
      aria-labelledby="distancia-title"
      className="relative z-10 flex min-h-screen items-center overflow-x-clip"
    >
      <FlowField stagesSelector="[data-step]" stages={FLOW_STAGES} dimSelector="[data-step] h3, [data-chart]" />
      <div className="m-sec relative z-10 mx-auto w-full max-w-[1600px] px-6 py-[clamp(5rem,12lvh,9rem)] md:px-12">
        <h2 id="distancia-title" className="font-mono text-[11px] font-normal uppercase tracking-[0.28em] text-silver m-center">
          {copy.eyebrow}
        </h2>

        <div data-step="a" className="m-g16 mt-10 grid items-center gap-10 md:mt-12 md:grid-cols-12">
          <div className="md:col-span-5">
            {/* aria-label: a frase inteira para leitores de tela; translate="no":
                letras em <span> isolados viram lixo no tradutor automático */}
            <h3
              aria-label={title.text}
              translate="no"
              data-decode
              className="text-[clamp(1.7rem,3.4vw,3.5rem)] font-semibold leading-[1.05] tracking-[-0.05em] m-center"
            >
              <DecodeLetters text={title.text} highlight={title.highlight} />
            </h3>
            <div className="m-g20 mt-8 space-y-4">
              {rest.map((p) => (
                <p key={p.text} className="m-center-p max-w-md text-base leading-relaxed text-silver md:text-lg">
                  {p.text}
                </p>
              ))}
            </div>
          </div>
          {/* SVGs do dono, lidos do disco no build (conteúdo próprio, não de usuário).
              A fica invisível sem JS / reduced motion: o estado final é o de B. */}
          <figure data-chart className="m-g40 relative w-full md:col-span-7 [&_#gb-area-distancia]:opacity-0 [&_svg]:max-h-[70svh]">
            <div data-layer="a" aria-hidden="true" className="invisible" dangerouslySetInnerHTML={{ __html: charts.a }} />
            <div data-layer="b" className="absolute inset-0" dangerouslySetInnerHTML={{ __html: charts.b }} />
          </figure>
        </div>
      </div>
    </section>
  );
}
