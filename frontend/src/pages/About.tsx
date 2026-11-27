import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { BRAND } from "@/config/brand";
import lessonStill from "@/assets/brand/lesson-06.jpg";

const About = () => {
  const { t } = useTranslation();
  return (
    <div className="min-h-screen bg-background flex flex-col">
      <Navbar />

      <main id="main-content" tabIndex={-1} className="flex-1 pt-28 md:pt-36">
        <section className="container grid gap-12 lg:grid-cols-2 lg:gap-20 items-center">
          <div>
            <h1 className="text-5xl md:text-7xl font-semibold text-foreground">{t("about.title")}</h1>
            <p className="mt-4 text-lg font-semibold text-primary">{t("about.role")}</p>
            <p className="mt-6 text-lg text-muted-foreground leading-relaxed max-w-[52ch]">{t("about.intro")}</p>
            <div className="mt-8 flex flex-col sm:flex-row gap-3">
              <Button asChild size="lg" className="h-12 px-8 rounded-full bg-primary text-primary-foreground hover:bg-primary/90 font-bold">
                <Link to="/courses">{t("home.hero.ctaLearn")}</Link>
              </Button>
              <Button asChild size="lg" variant="outline" className="h-12 px-6 rounded-full">
                <a href={BRAND.social.instagram} target="_blank" rel="noopener noreferrer">{t("about.followInstagram")}</a>
              </Button>
            </div>
          </div>
          <img
            src={lessonStill}
            alt={t("about.imageAlt")}
            className="w-full aspect-[4/3] object-cover rounded-2xl shadow-hover"
          />
        </section>

        <section className="container py-20 md:py-28 grid gap-12 lg:grid-cols-[1fr_1.4fr] lg:gap-20">
          <h2 className="text-3xl md:text-5xl font-semibold text-foreground">{t("about.storyTitle")}</h2>
          <div className="space-y-6 text-lg text-muted-foreground leading-relaxed max-w-[60ch]">
            <p>{t("about.storyP1")}</p>
            <p>{t("about.storyP2")}</p>
          </div>
        </section>

        <section className="bg-foreground text-primary-foreground">
          <div className="container py-20 grid gap-12 md:grid-cols-2 md:gap-20">
            <div className="border-t border-gold/50 pt-6">
              <h2 className="text-2xl md:text-3xl font-semibold">{t("about.teachingTitle")}</h2>
              <p className="mt-4 text-primary-foreground/75 leading-relaxed">{t("about.teachingDesc")}</p>
            </div>
            <div className="border-t border-gold/50 pt-6">
              <h2 className="text-2xl md:text-3xl font-semibold">{t("about.salonTitle")}</h2>
              <p className="mt-4 text-primary-foreground/75 leading-relaxed">{t("about.salonDesc")}</p>
              <a
                href={`tel:${BRAND.contact.salonPhone}`}
                className="mt-6 inline-block font-semibold text-gold underline underline-offset-4 hover:no-underline"
              >
                {t("about.bookSalon")} <span dir="ltr">{BRAND.contact.salonPhone}</span>
              </a>
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
};

export default About;
