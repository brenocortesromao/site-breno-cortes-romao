"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { scrollToY } from "@/components/SmoothScroll";
import type { FaqFile } from "@/lib/faqFiles";

/**
 * Centro de cada arquivo (fração do palco), em arco em volta da pasta, na
 * ordem das perguntas: lateral esquerda de baixo para cima, duas fileiras
 * curvas no alto (intercaladas, da esquerda para a direita) e lateral direita
 * de cima para baixo. O vão no meio da fileira de baixo, logo acima da boca da
 * pasta, é para onde sobe o arquivo da pergunta aberta (OPEN_AT). Cabem 17;
 * além disso, as posições se repetem.
 */
const curve = (x: number, y: number, depth: number, half: number) => y + depth * ((x - 0.5) / half) ** 2;
const SIDE_Y = [0.87, 0.73, 0.59, 0.45];
const ROW_A = [0.1, 0.3, 0.5, 0.7, 0.9].map((x) => ({ x, y: curve(x, 0.06, 0.09, 0.4) }));
const ROW_B = [0.2, 0.36, 0.64, 0.8].map((x) => ({ x, y: curve(x, 0.23, 0.05, 0.3) }));
const TOP = ROW_A.flatMap((a, i) => (ROW_B[i] ? [a, ROW_B[i]] : [a]));
const SLOTS = [
  ...SIDE_Y.map((y) => ({ x: 0.09, y })),
  ...TOP,
  ...[...SIDE_Y].reverse().map((y) => ({ x: 0.91, y })),
];
/** Centro do arquivo da pergunta aberta: acima da boca da pasta, no vão das fileiras. */
const OPEN_AT = { x: 0.5, y: 0.27 };

/**
 * Pasta de vidro prateado das Perguntas frequentes: papéis dentro, luz quente
 * saindo da boca, raios girando devagar e um arquivo flutuando em arco para
 * cada pergunta (estilos .ff-* em globals.css).
 * Liga-se aos <details> da própria seção (a lista continua sendo o acordeão
 * nativo, com a mesma acessibilidade):
 * - hover numa pergunta (nenhuma aberta) destaca o arquivo dela;
 * - pergunta aberta: o arquivo fica branco com brilho quente, sobe e sai da
 *   pasta, e a luz aumenta;
 * - clique num arquivo abre (ou fecha) a pergunta correspondente.
 * Os arquivos são só um atalho de mouse (aria-hidden): pelo teclado, a lista.
 * Também liga data-faq-live na seção (o grão do fundo só corre com ela na tela).
 * prefers-reduced-motion: sem flutuação nem raios girando (globals.css).
 */
export default function FaqFolder({ files, label }: { files: FaqFile[]; label: string }) {
  const stage = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(-1);
  const [peek, setPeek] = useState(-1);
  const [pos, setPos] = useState<{ x: number; y: number }[] | null>(null);
  const [target, setTarget] = useState({ x: 0, y: 0 });
  const detailsRef = useRef<HTMLDetailsElement[]>([]);

  // posições em arco (recalculadas com o tamanho do palco)
  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    const place = () => {
      const w = el.clientWidth;
      const h = el.clientHeight;
      const first = el.querySelector<HTMLElement>(".ff-file");
      const fw = first?.offsetWidth ?? 96;
      // meia altura do ícone (o arquivo é posicionado pelo canto de cima)
      const ih = (first?.querySelector("i")?.offsetHeight ?? 38) / 2;
      setPos(
        files.map((_, i) => {
          const slot = SLOTS[i % SLOTS.length];
          return {
            x: Math.min(Math.max(slot.x * w - fw / 2, 0), w - fw),
            y: Math.max(slot.y * h - ih, 0),
          };
        }),
      );
      setTarget({ x: OPEN_AT.x * w - fw / 2, y: OPEN_AT.y * h - ih });
    };
    // o ResizeObserver chama place() já na primeira observação
    const ro = new ResizeObserver(place);
    ro.observe(el);
    return () => ro.disconnect();
  }, [files]);

  // liga a pasta aos <details> da seção
  useEffect(() => {
    const section = stage.current?.closest("section");
    if (!section) return;
    const details = [...section.querySelectorAll<HTMLDetailsElement>("details.faq-item")];
    detailsRef.current = details;
    const sync = () => setOpen(details.findIndex((d) => d.open));
    const onToggle = () => sync();
    section.addEventListener("toggle", onToggle, true);
    const enter = details.map((_, i) => () => setPeek(i));
    const leave = () => setPeek(-1);
    details.forEach((d, i) => {
      d.addEventListener("mouseenter", enter[i]);
      d.addEventListener("mouseleave", leave);
    });

    // grão do fundo: só com a seção na tela e a aba visível
    let visible = false;
    const live = () => section.toggleAttribute("data-faq-live", visible && !document.hidden);
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      live();
    });
    io.observe(section);
    document.addEventListener("visibilitychange", live);

    return () => {
      section.removeEventListener("toggle", onToggle, true);
      details.forEach((d, i) => {
        d.removeEventListener("mouseenter", enter[i]);
        d.removeEventListener("mouseleave", leave);
      });
      io.disconnect();
      document.removeEventListener("visibilitychange", live);
      section.removeAttribute("data-faq-live");
    };
  }, []);

  const openFromFile = (i: number) => {
    const details = detailsRef.current;
    const d = details[i];
    if (!d) return;
    if (d.open) {
      d.open = false;
      return;
    }
    details.forEach((x) => x !== d && (x.open = false));
    d.open = true;
    const summary = d.querySelector("summary") ?? d;
    const r = summary.getBoundingClientRect();
    scrollToY(r.top + window.scrollY - window.innerHeight / 2 + r.height / 2);
  };

  const lit = open >= 0;

  return (
    <div ref={stage} className="ff-stage" data-lit={lit ? "" : undefined}>
      <div aria-hidden="true" className="ff-rays" />
      <div aria-hidden="true" className="ff-glow" />
      <div aria-hidden="true" className="ff-folder">
        <div className="ff-back" />
        <div className="ff-paper ff-paper2" />
        <div className="ff-paper" />
        <div className="ff-front" />
        <div className="ff-label">{label}</div>
      </div>
      {files.map((f, i) => {
        const on = open === i;
        const dim = !lit && peek >= 0 && peek !== i;
        const p = pos?.[i];
        return (
          <div
            key={i}
            aria-hidden="true"
            className="ff-file"
            data-on={on ? "" : undefined}
            data-dim={dim ? "" : undefined}
            data-peek={!lit && peek === i ? "" : undefined}
            onClick={() => openFromFile(i)}
            style={
              {
                "--x": `${p?.x ?? 0}px`,
                "--y": `${p?.y ?? 0}px`,
                "--ax": `${target.x}px`,
                "--ay": `${target.y}px`,
                "--d": `${-i * 0.7}s`,
                visibility: p ? undefined : "hidden",
              } as CSSProperties
            }
          >
            <i>
              <b>{f.ext.toUpperCase()}</b>
            </i>
            <span>
              {f.name}.{f.ext}
            </span>
          </div>
        );
      })}
    </div>
  );
}
