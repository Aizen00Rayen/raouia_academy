import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { LESSONS, TOTAL_MINUTES, type Lang } from "@/content/course";

// The programme, shown the way Raouia filmed it: one still per lesson, in order,
// with its real length. Scrolls sideways on phones, a 4×2 grid on desktop.
const LessonsStrip = () => {
  const { t, i18n } = useTranslation();
  const lang: Lang = i18n.language === "fr" ? "fr" : "ar";
  const hours = Math.round(TOTAL_MINUTES / 60);

  return (
    <section className="py-20 md:py-28 bg-foreground text-primary-foreground" aria-labelledby="lessons-title">
      <div className="container">
        <div className="max-w-2xl">
          <h2 id="lessons-title" className="text-3xl md:text-5xl font-semibold">{t("home.lessons.title")}</h2>
          <p className="mt-4 text-lg text-primary-foreground/70">
            {t("home.lessons.desc", { count: LESSONS.length, hours })}
          </p>
        </div>

        <ol
          className="mt-12 -mx-4 px-4 flex gap-4 overflow-x-auto snap-x snap-mandatory pb-4
                     md:mx-0 md:px-0 md:grid md:grid-cols-4 md:gap-x-5 md:gap-y-10 md:overflow-visible md:pb-0"
        >
          {LESSONS.map((lesson) => (
            <li key={lesson.number} className="snap-start shrink-0 w-[72%] sm:w-[45%] md:w-auto">
              <figure>
                <div className="relative aspect-video overflow-hidden rounded-lg bg-primary-foreground/5">
                  <img
                    src={lesson.image}
                    alt=""
                    loading="lazy"
                    className="h-full w-full object-cover"
                  />
                  <span
                    className="absolute bottom-2 end-2 rounded bg-foreground/80 px-1.5 py-0.5 text-xs tabular-nums"
                    dir="ltr"
                    aria-label={`${t("home.lessons.durationLabel")} ${lesson.duration}`}
                  >
                    {lesson.duration}
                  </span>
                </div>
                <figcaption className="mt-3">
                  <span className="font-display text-gold text-lg">
                    {t("home.lessons.lessonLabel", { n: String(lesson.number).padStart(2, "0") })}
                  </span>
                  <p className="mt-1 text-sm leading-relaxed text-primary-foreground/85">{lesson.title[lang]}</p>
                </figcaption>
              </figure>
            </li>
          ))}
        </ol>

        <Button
          asChild
          size="lg"
          className="mt-12 h-12 px-8 rounded-full bg-primary-foreground text-primary hover:bg-primary-foreground/90 font-bold"
        >
          <Link to="/courses">{t("home.lessons.cta")}</Link>
        </Button>
      </div>
    </section>
  );
};

export default LessonsStrip;
