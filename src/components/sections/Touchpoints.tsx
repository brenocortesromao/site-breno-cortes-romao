"use client";

import { useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import SprayTitle from "@/components/SprayTitle";

gsap.registerPlugin(useGSAP, ScrollTrigger);

export type TouchpointsCopy = { eyebrow: string; title: string; items: string[] };

/**
 * "Onde o trabalho aparece", com no máximo cerca de uma tela: título à
 * esquerda e os 7 itens à direita, em duas colunas (uma no celular), cada um
 * com número mono e linha fina embaixo. A lista entra inteira, com fade e uma
 * leve subida, quando chega na tela (uma vez); no hover, o item avança e os
 * demais recuam em contraste. O título entra "pintado com spray" (SprayTitle).
 * Sem JS / reduced motion: título e lista estáticos e completos.
 */
export default function Touchpoints({ copy }: { copy: TouchpointsCopy }) {
  const root = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        const list = root.current!.querySelector("ul")!;
        gsap.set(list, { opacity: 0, y: 24 });
        const io = new IntersectionObserver(
          ([e]) => {
            if (!e.isIntersecting) return;
            io.disconnect();
            gsap.to(list, { opacity: 1, y: 0, duration: 0.9, ease: "power2.out", clearProps: "transform" });
          },
          { threshold: 0.2 },
        );
        io.observe(list);
        return () => io.disconnect();
      });
      // toque (sem hover): o item que passa pelo meio da tela acende, como no
      // hover do desktop (avança e os demais recuam em contraste)
      mm.add("(hover: none)", () => {
        const list = root.current?.querySelector("ul");
        const items = gsap.utils.toArray<HTMLElement>("[data-tp-item]");
        const set = (on: HTMLElement | null) => {
          items.forEach((it) => (it === on ? (it.dataset.active = "") : delete it.dataset.active));
          if (!list) return;
          if (on) list.dataset.active = "";
          else delete list.dataset.active;
        };
        items.forEach((item) =>
          ScrollTrigger.create({
            trigger: item,
            start: "top 55%",
            end: "bottom 45%",
            onToggle: (self) => {
              if (self.isActive) set(item);
              else if (item.dataset.active !== undefined) set(null);
            },
          }),
        );
        return () => set(null);
      });
    },
    { scope: root },
  );

  return (
    <section ref={root} id="onde-aparece" data-theme="dark" aria-labelledby="onde-aparece-title" className="relative z-10">
      <div className="m-sec mx-auto grid w-full max-w-[1600px] gap-12 px-6 py-[clamp(5rem,12lvh,9rem)] md:grid-cols-12 md:items-start md:gap-10 md:px-12">
        <div className="min-w-0 md:col-span-4">
          <p className="font-mono text-[11px] uppercase tracking-[0.28em] text-silver m-center">{copy.eyebrow}</p>
          <SprayTitle
            id="onde-aparece-title"
            wrapClassName="m-g16 mt-6 max-w-md"
            className="m-center text-[clamp(1.6rem,3vw,3.3rem)] font-semibold leading-[1] tracking-[-0.05em]"
          >
            {copy.title}
          </SprayTitle>
        </div>

        <ul className="group/list m-g40 gap-x-10 md:col-span-8 md:columns-2">
          {copy.items.map((item, i) => (
            <li key={item} data-tp-item className="group/item break-inside-avoid border-b border-line">
              <div className="grid grid-cols-[2.25rem_1fr] items-baseline gap-3 py-4 md:py-5">
                <span className="font-mono text-[11px] text-silver">{String(i + 1).padStart(2, "0")}</span>
                <span className="block transition-transform duration-700 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover/item:translate-x-2 group-data-[active]/item:translate-x-2">
                  <span className="block text-[18px] font-semibold leading-[1.2] tracking-[-0.03em] transition-colors duration-500 group-hover/list:text-silver group-hover/item:!text-foreground group-data-[active]/list:text-silver group-data-[active]/item:!text-foreground md:text-[clamp(1.375rem,1.7vw,1.625rem)]">
                    {item}
                  </span>
                </span>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
