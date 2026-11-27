import { motion } from "framer-motion";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { BRAND } from "@/config/brand";
import heroImage from "@/assets/brand/hero-lesson.jpg";

// Opens on the real thing: Raouia at work in her salon, with the promise in
// her own words and the two facts people check first (students, audience).
const HeroSection = () => {
  const { t } = useTranslation();

  return (
    <section className="relative isolate overflow-hidden bg-foreground pt-16 md:pt-0 md:min-h-[92svh] md:flex md:items-end">
      <img
        src={heroImage}
        alt={t("home.hero.imageAlt")}
        className="w-full aspect-[4/3] object-cover object-[55%_30%] md:absolute md:inset-0 md:-z-10 md:h-full md:aspect-auto md:object-[60%_35%]"
        {...{ fetchpriority: "high" }}
      />
      <div className="hidden md:block absolute inset-0 -z-10 gradient-hero" aria-hidden="true" />

      <div className="container pt-8 pb-14 md:pt-28 md:pb-20">
        <motion.div
          className="max-w-xl"
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
        >
          <h1 className="text-[2.6rem] leading-[1.15] sm:text-6xl lg:text-7xl font-semibold text-primary-foreground">
            {t("home.hero.title1")}
            <span className="block text-primary-foreground/80">{t("home.hero.title2")}</span>
          </h1>

          <p className="mt-6 text-base sm:text-lg text-primary-foreground/85 leading-relaxed max-w-[38ch]">
            {t("home.hero.desc")}
          </p>

          <div className="mt-8 flex flex-col sm:flex-row gap-3">
            <Button
              asChild
              size="lg"
              className="h-12 px-8 rounded-full bg-primary-foreground text-primary hover:bg-primary-foreground/90 text-base font-bold"
            >
              <Link to="/courses">{t("home.hero.ctaLearn")}</Link>
            </Button>
            <Button
              asChild
              size="lg"
              variant="ghost"
              className="h-12 px-6 rounded-full text-primary-foreground hover:bg-primary-foreground/10 hover:text-primary-foreground text-base"
            >
              <Link to="/about">{t("home.hero.ctaAbout")}</Link>
            </Button>
          </div>

          <dl className="mt-10 flex gap-8 border-t border-gold/40 pt-5 text-primary-foreground">
            <div>
              <dt className="sr-only">{t("home.hero.proofStudents")}</dt>
              <dd className="font-display text-2xl" dir="ltr">{BRAND.proof.students}</dd>
              <dd className="text-sm text-primary-foreground/70">{t("home.hero.proofStudents")}</dd>
            </div>
            <div>
              <dt className="sr-only">{t("home.hero.proofFollowers")}</dt>
              <dd className="font-display text-2xl" dir="ltr">{BRAND.proof.followers}</dd>
              <dd className="text-sm text-primary-foreground/70">{t("home.hero.proofFollowers")}</dd>
            </div>
          </dl>
        </motion.div>
      </div>
    </section>
  );
};

export default HeroSection;
