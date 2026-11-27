import { useTranslation } from "react-i18next";
import { BRAND } from "@/config/brand";
import { REVIEW_IMAGES } from "@/content/course";

// Real messages from Raouia's students, as she shared them: phone screenshots,
// not rewritten quotes. A row that scrolls on phones, a grid on desktop.
const SocialProof = () => {
  const { t } = useTranslation();
  return (
    <section className="py-20 md:py-28 bg-muted" aria-labelledby="voices-title">
      <div className="container">
        <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div className="max-w-xl">
            <h2 id="voices-title" className="text-3xl md:text-5xl font-semibold text-foreground">
              {t("home.voices.title")}
            </h2>
            <p className="mt-4 text-lg text-muted-foreground">{t("home.voices.desc")}</p>
          </div>
          <a
            href={BRAND.social.instagram}
            target="_blank"
            rel="noopener noreferrer"
            className="text-primary font-semibold underline underline-offset-4 hover:no-underline"
          >
            {t("home.voices.more")}
          </a>
        </div>

        <ul className="mt-12 -mx-4 px-4 flex gap-4 overflow-x-auto snap-x snap-mandatory pb-4 md:mx-0 md:px-0 md:grid md:grid-cols-3 lg:grid-cols-6 md:overflow-visible">
          {REVIEW_IMAGES.map((src, i) => (
            <li key={src} className="snap-start shrink-0 w-[62%] sm:w-[40%] md:w-auto">
              <img
                src={src}
                alt={t("home.voices.imageAlt", { n: i + 1 })}
                loading="lazy"
                className="w-full aspect-[4/5] object-cover object-top rounded-xl border border-border"
              />
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
};

export default SocialProof;
