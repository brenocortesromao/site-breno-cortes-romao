import { getTranslations } from "next-intl/server";
import BlurRevealTitle from "@/components/BlurRevealTitle";
import BearLinesCanvas from "./BearLinesCanvas";

/** Proporção do quadro (a mesma da foto original). */
const RATIO = "1717 / 2576";

/**
 * Urso em linhas (escura), entre Tecnologia e A distância.
 * Texto à esquerda e, à direita, o perfil do urso desenhado em canvas 2D
 * (BearLinesCanvas): linhas horizontais deslocadas pela luminância da foto e
 * barras verdes que mostram a foto colorida. Empilhados no celular.
 * Tema "dark", como a Tecnologia: a troca para o "gradient" de A distância
 * continua sendo a do ThemeScroll.
 */
export default async function BearLines() {
  const t = await getTranslations("bearLines");
  const name = (await getTranslations("site"))("name");

  return (
    <section id="natureza" data-theme="dark" aria-labelledby="natureza-title" className="relative z-10">
      <div className="m-sec mx-auto w-full max-w-[1600px] px-6 py-[clamp(6rem,16lvh,12rem)] md:px-12">
        <div className="grid items-center gap-14 lg:grid-cols-[1fr_1.05fr]">
          <div className="min-w-0">
            <p className="m-center font-mono text-[11px] uppercase tracking-[0.28em] text-silver">{t("eyebrow")}</p>
            <BlurRevealTitle
              id="natureza-title"
              className="m-center m-g16 mt-6 max-w-[18ch] text-[clamp(2.3rem,4.2vw,4.75rem)] font-light leading-[1.02] tracking-[-0.055em] max-md:mx-auto"
              text={t("title")}
              muted={t("titleMuted")}
              mutedClassName="text-silver"
            />
            <p className="m-center-p m-g20 mt-8 max-w-xl text-base leading-relaxed text-silver md:text-lg">{t("text")}</p>
            <div className="m-g40 mt-10 flex items-center gap-4 max-md:justify-center">
              <span className="rounded-full bg-[#A6D93B] px-3.5 py-1.5 font-mono text-[11px] uppercase tracking-[0.2em] text-[#0b0b0c]">
                {t("pill")}
              </span>
              <span aria-hidden="true" className="h-px w-[90px] bg-[#A6D93B]" />
            </div>
          </div>

          <div className="m-g40 min-w-0 max-lg:mx-auto max-lg:w-full max-lg:max-w-[400px]">
            <figure className="mx-auto" style={{ width: `min(100%, calc(86vh * ${RATIO}))` }}>
              <div className="flex justify-between gap-4 pb-3 font-mono text-[10px] uppercase tracking-[0.22em] text-silver">
                <span className="italic normal-case tracking-[0.08em]">{t("species")}</span>
                <span>{t("number")}</span>
              </div>
              <div
                className="relative w-full"
                style={{
                  aspectRatio: RATIO,
                  backgroundImage: "radial-gradient(circle, rgba(255,255,255,0.07) 1px, transparent 1.5px)",
                  backgroundSize: "9px 9px",
                }}
              >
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
