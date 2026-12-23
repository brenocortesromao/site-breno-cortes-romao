import { getTranslations } from "next-intl/server";
import { bearCredit } from "@/content/bear";
import { sharkCredit, turtleCredit } from "@/content/oceanCredits";
import BerryInvite from "@/components/berry/BerryInvite";
import CreditsPopover from "./CreditsPopover";
import { protectTerms } from "@/components/Term";

/** Rodapé de todas as páginas (montado no layout do idioma). */
export default async function Footer() {
  const t = await getTranslations();
  const name = t("site.name");
  // créditos dos modelos 3D (CC BY 4.0 exige atribuição): urso, tubarão, tartaruga
  const credits = [
    ["footer.bearCredit", bearCredit],
    ["footer.sharkCredit", sharkCredit],
    ["footer.turtleCredit", turtleCredit],
  ] as const;

  return (
    <>
    {/* convite do Berry (easter egg), logo acima da linha do copyright */}
    <BerryInvite text={t("berry.teaser")} cta={t("berry.help")} ctaLabel={t("berry.helpLabel")} />
    <footer className="relative z-10 border-t border-line">
      {/* função (site.role) e, logo abaixo, menor e em cinza, a segunda função */}
      <div className="mx-auto max-w-[1600px] px-6 pt-6 font-mono uppercase md:px-12">
        <p className="text-[10px] tracking-[0.25em] text-foreground">{protectTerms(t("site.role"))}</p>
        <p className="mt-1.5 text-[9px] tracking-[0.25em] text-silver">{protectTerms(t("footer.secondRole"))}</p>
      </div>
      <div className="mx-auto flex max-w-[1600px] flex-col gap-2 px-6 pb-6 pt-4 font-mono text-[10px] uppercase tracking-[0.25em] text-silver md:flex-row md:justify-between md:px-12">
        <span className="flex flex-wrap items-baseline gap-x-5 gap-y-2">
          <span>{t("footer.rights", { year: 2026, name })}</span>
          {/* créditos dos modelos 3D (CC BY 4.0 exige atribuição), um por linha no popover */}
          <CreditsPopover label={t("footer.credits3d")}>
            {credits.map(([key, links]) => (
              <span key={key} className="block">
                {t.rich(key, {
                  model: (chunks) => (
                    <a href={links.model} target="_blank" rel="noopener noreferrer">
                      {chunks}
                    </a>
                  ),
                  license: (chunks) => (
                    <a href={links.license} target="_blank" rel="noopener noreferrer">
                      {chunks}
                    </a>
                  ),
                })}
              </span>
            ))}
            <span className="block">{t("footer.bearPhotoCredit")}</span>
          </CreditsPopover>
        </span>
        <span>{t("footer.tagline")}</span>
      </div>
    </footer>
    </>
  );
}
