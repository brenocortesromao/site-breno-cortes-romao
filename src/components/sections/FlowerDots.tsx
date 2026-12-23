import { Instrument_Serif } from "next/font/google";
import { getTranslations } from "next-intl/server";
import FlowerDotsCanvas from "./FlowerDotsCanvas";

/** Serifada itálica só para a palavra em destaque do título. */
const serif = Instrument_Serif({ weight: "400", style: "italic", subsets: ["latin"], display: "swap", preload: false });

/**
 * Flor em pontos (escura), antes das Perguntas frequentes: uma flor inclinada
 * desenhada com pontos coloridos, brilhos e poeira de luz (FlowerDotsCanvas,
 * canvas 2D), com o título e o subtítulo centralizados embaixo.
 * Altura de uma tela (mínimo 640 px). Tema "dark", integrado ao ThemeScroll.
 */
export default async function FlowerDots() {
  const t = await getTranslations("flowerDots");
  const name = (await getTranslations("site"))("name");

  return (
    <section
      id="flor"
      data-theme="dark"
      aria-labelledby="flor-title"
      className="relative z-10 h-svh min-h-[640px] overflow-hidden"
    >
      <FlowerDotsCanvas label={t("canvasLabel")} />
      <div className="pointer-events-none absolute left-[max(16px,4vw)] right-[max(16px,4vw)] top-28 z-[2] flex justify-end max-md:hidden">
        <span className="font-mono text-[11px] uppercase tracking-[0.2em] text-[#8f9096]">{name}</span>
      </div>
      <div className="pointer-events-none absolute inset-x-0 bottom-[clamp(40px,8vh,90px)] z-[2] px-5 text-center">
        <h2
          id="flor-title"
          className="mx-auto max-w-[10em] text-balance text-[clamp(40px,5.6vw,80px)] font-medium leading-none tracking-[-0.05em] [text-shadow:0_4px_40px_rgba(0,0,0,0.8)]"
        >
          {t.rich("title", {
            em: (chunks) => <em className={`${serif.className} font-normal tracking-[-0.01em]`}>{chunks}</em>,
          })}
        </h2>
        <p className="mx-auto mt-[22px] max-w-[40ch] text-[14px] leading-[1.45] text-[#c4c5ca]">{t("text")}</p>
      </div>
    </section>
  );
}
