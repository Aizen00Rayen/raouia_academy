import { useTranslation } from "react-i18next";
import guideCover from "@/assets/brand/guide-cover.jpg";

const ITEMS = ["lessons", "guide", "certificate", "support", "access"] as const;

// What a buyer gets, as a plain list next to the one object they can picture:
// the printed-looking guide Raouia gives with the course.
const WhySection = () => {
  const { t } = useTranslation();
  return (
    <section className="py-20 md:py-28 bg-background" aria-labelledby="included-title">
      <div className="container grid gap-12 lg:grid-cols-[1.1fr_0.9fr] lg:gap-20 items-center">
        <div>
          <h2 id="included-title" className="text-3xl md:text-5xl font-semibold text-foreground">
            {t("home.included.title")}
          </h2>
          <p className="mt-4 text-lg text-muted-foreground max-w-[46ch]">{t("home.included.desc")}</p>

          <ul className="mt-10 divide-y divide-gold/30 border-y border-gold/30">
            {ITEMS.map((key) => (
              <li key={key} className="py-5 grid gap-1 sm:grid-cols-[14rem_1fr] sm:gap-6">
                <h3 className="font-bold text-foreground">{t(`home.included.items.${key}.title`)}</h3>
                <p className="text-muted-foreground leading-relaxed">{t(`home.included.items.${key}.desc`)}</p>
              </li>
            ))}
          </ul>
        </div>

        <div className="relative mx-auto w-full max-w-sm">
          <div className="absolute -inset-6 rounded-[2rem] bg-muted" aria-hidden="true" />
          <img
            src={guideCover}
            alt={t("home.included.guideAlt")}
            loading="lazy"
            className="relative w-full rounded-xl shadow-hover"
          />
        </div>
      </div>
    </section>
  );
};

export default WhySection;
