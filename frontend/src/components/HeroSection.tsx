import { motion } from "framer-motion";
import { Users, BookOpen, GraduationCap, ArrowRight } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import heroBg from "@/assets/brand/hero-lesson.jpg";

const HeroSection = () => {
  const navigate = useNavigate();
  const { t } = useTranslation();

  // Real figures from the platform (no hard-coded marketing numbers).
  const [counts, setCounts] = useState<{ students: number; courses: number; teachers: number } | null>(null);
  useEffect(() => {
    let cancelled = false;
    fetch("/api/public-stats/")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => { if (!cancelled && d) setCounts(d); })
      .catch(() => {});
    return () => { cancelled = true; };
  }, []);

  const fmt = (n: number) => n.toLocaleString("fr-DZ");
  const stats = counts
    ? [
        { icon: Users, label: t("home.hero.statStudents"), value: fmt(counts.students) },
        { icon: BookOpen, label: t("home.hero.statCourses"), value: fmt(counts.courses) },
        { icon: GraduationCap, label: t("home.hero.statTeachers"), value: fmt(counts.teachers) },
      ].filter((s) => s.value !== "0")
    : [];

  return (
    <section className="relative min-h-screen flex items-center overflow-hidden">
      {/* Background image with overlay */}
      <div className="absolute inset-0">
        <img src={heroBg} alt="" className="w-full h-full object-cover" />
        <div className="absolute inset-0 gradient-hero" />
      </div>

      <div className="container relative z-10 pt-24 pb-16">
        <div className="max-w-2xl">
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7 }}
          >
            <span className="inline-block px-4 py-1.5 rounded-full bg-primary-foreground/10 backdrop-blur-sm text-primary-foreground text-sm font-medium mb-6 border border-primary-foreground/20">
              {t("home.hero.badge")}
            </span>

            <h1 className="text-4xl md:text-6xl lg:text-7xl font-extrabold text-primary-foreground leading-[1.1] mb-6">
              {t("home.hero.title1")}
              <br />
              <span className="font-light opacity-90">{t("home.hero.title2")}</span>
            </h1>

            <p className="text-lg md:text-xl text-primary-foreground/80 max-w-lg mb-8 leading-relaxed">
              {t("home.hero.desc")}
            </p>

            <div className="flex flex-col sm:flex-row gap-4 mb-12">
              <Button
                size="lg"
                onClick={() => navigate("/courses")}
                className="bg-primary-foreground text-primary hover:bg-primary-foreground/90 text-base font-semibold px-8 h-12 rounded-xl"
              >
                {t("home.hero.ctaLearn")}
                <ArrowRight className="ms-2 h-5 w-5 rtl:-scale-x-100" />
              </Button>
              <Button
                size="lg"
                variant="outline"
                onClick={() => navigate("/brand")}
                className="border-primary-foreground/30 text-primary-foreground hover:bg-primary-foreground/10 text-base font-semibold px-8 h-12 rounded-xl bg-transparent"
              >
                {t("home.hero.ctaBrand")}
              </Button>
            </div>
          </motion.div>

          {/* Stats */}
          <motion.div
            className="flex flex-wrap gap-6"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.4, duration: 0.6 }}
          >
            {stats.map((s) => (
              <div
                key={s.label}
                className="flex items-center gap-3 bg-primary-foreground/10 backdrop-blur-sm rounded-xl px-5 py-3 border border-primary-foreground/10"
              >
                <s.icon className="h-5 w-5 text-primary-foreground/70" />
                <div>
                  <p className="text-lg font-bold text-primary-foreground">{s.value}</p>
                  <p className="text-xs text-primary-foreground/60">{s.label}</p>
                </div>
              </div>
            ))}
          </motion.div>
        </div>
      </div>
    </section>
  );
};

export default HeroSection;
