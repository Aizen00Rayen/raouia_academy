import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { BRAND } from "@/config/brand";
import mark from "@/assets/brand/raouia-mark-gold.png";

const CTASection = () => {
  const { t } = useTranslation();
  return (
    <section className="py-20 md:py-28 bg-primary text-primary-foreground" aria-labelledby="cta-title">
      <div className="container grid gap-10 md:grid-cols-[1fr_auto] md:items-center">
        <div className="max-w-2xl">
          <h2 id="cta-title" className="text-3xl md:text-5xl font-semibold leading-tight">
            {t("home.cta.title1")}
            <span className="block text-primary-foreground/75">{t("home.cta.title2")}</span>
          </h2>
          <p className="mt-5 text-lg text-primary-foreground/80">{t("home.cta.desc")}</p>
          <div className="mt-8 flex flex-col sm:flex-row gap-3">
            <Button
              asChild
              size="lg"
              className="h-12 px-8 rounded-full bg-primary-foreground text-primary hover:bg-primary-foreground/90 font-bold"
            >
              <Link to="/courses">{t("home.cta.ctaStart")}</Link>
            </Button>
            <Button
              asChild
              size="lg"
              variant="ghost"
              className="h-12 px-6 rounded-full text-primary-foreground hover:bg-primary-foreground/10 hover:text-primary-foreground"
            >
              <a href={BRAND.social.instagram} target="_blank" rel="noopener noreferrer">
                {t("home.cta.ctaInstagram")}
              </a>
            </Button>
          </div>
        </div>
        <img src={mark} alt="" className="hidden md:block w-40 lg:w-52 opacity-90" loading="lazy" />
      </div>
    </section>
  );
};

export default CTASection;
