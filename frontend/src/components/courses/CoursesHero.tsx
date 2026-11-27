import { useTranslation } from "react-i18next";

const CoursesHero = () => {
  const { t } = useTranslation();
  return (
    <section className="bg-foreground text-primary-foreground pt-32 pb-16 md:pt-40 md:pb-20">
      <div className="container max-w-4xl">
        <h1 className="text-4xl md:text-6xl font-semibold">{t("coursesPage.hero.title")}</h1>
        <p className="mt-5 text-lg md:text-xl text-primary-foreground/75 leading-relaxed max-w-[52ch]">
          {t("coursesPage.hero.desc")}
        </p>
      </div>
    </section>
  );
};

export default CoursesHero;
