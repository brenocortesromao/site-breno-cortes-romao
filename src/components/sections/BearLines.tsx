import { getTranslations } from "next-intl/server";
import BlurRevealTitle from "@/components/BlurRevealTitle";
import BearLinesCanvas from "./BearLinesCanvas";

/** Proporção do quadro (a mesma da foto original). */
const RATIO = "1717 / 2576";

/**
 * Urso em linhas (escura), entre Tecnologia e A distância.
 * Texto à esquerda e, à direita, o perfil do urso desenhado em canvas 2D
 * (BearLinesCanvas): linhas horizontais deslocadas pela luminância da foto e
 * barras que mostram a foto em cor natural. Empilhados no celular.
 * Tema "dark", como a Tecnologia: a troca para o "gradient" de A distância
 * continua sendo a do ThemeScroll.
 * Fundo (atrás de tudo): a grade de pontos deslizando na diagonal e linhas
 * finas ondulando como vento em pelo (canvas [data-bear-bg], desenhado no
 * mesmo laço do urso; ver bearTexture.ts), com fade em cima e embaixo e mais
 * apagado atrás do texto (.bear-bg em globals.css).
 */
export default async function BearLines() {
  const t = await getTranslations("bearLines");
  const name = (await getTranslations("site"))("name");

  return (
    <section id="natureza" data-theme="dark" aria-labelledby="natureza-title" className="relative z-10">
      <div aria-hidden="true" className="bear-bg pointer-events-none absolute inset-0 z-0 overflow-hidden">
        <div className="bear-bg-grid" />
        <canvas data-bear-bg className="absolute inset-0 block h-full w-full" />
      </div>
      <div className="m-sec relative z-[1] mx-auto w-full max-w-[1600px] px-6 py-[clamp(6rem,16lvh,12rem)] md:px-12">
        <div className="grid items-center gap-14 lg:grid-cols-[1fr_1.05fr]">
          <div className="min-w-0">
            <BlurRevealTitle
              id="natureza-title"
              className="m-center max-w-[18ch] text-[clamp(2.3rem,4.2vw,4.75rem)] font-light leading-[1.02] tracking-[-0.055em] max-md:mx-auto"
              text={t("title")}
              muted={t("titleMuted")}
              mutedClassName="text-silver"
            />
            <p className="m-center-p m-g20 mt-8 max-w-xl text-base leading-relaxed text-silver md:text-lg">{t("text")}</p>
          </div>

          <div className="m-g40 min-w-0 max-lg:mx-auto max-lg:w-full max-lg:max-w-[400px]">
            <figure className="mx-auto" style={{ width: `min(100%, calc(86vh * ${RATIO}))` }}>
              <div className="flex justify-between gap-4 pb-3 font-mono text-[10px] uppercase tracking-[0.22em] text-silver">
                <span className="italic normal-case tracking-[0.08em]">{t("species")}</span>
              </div>
              <div className="relative w-full" style={{ aspectRatio: RATIO }}>
                <BearLinesCanvas label={t("canvasLabel")} />
              </div>
              <figcaption className="flex justify-between gap-4 pt-3 font-mono text-[10px] uppercase tracking-[0.22em] text-silver">
                <span>{t("lines")}</span>
                <span>{name}</span>
              </figcaption>
            </figure>
          </div>
        </div>
      </div>
    </section>
  );
}
