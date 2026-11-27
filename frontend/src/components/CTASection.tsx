import { motion } from "framer-motion";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { BRAND } from "@/config/brand";

const CTASection = () => {
  const navigate = useNavigate();
  const { t } = useTranslation();
  return (
    <section className="py-20 md:py-28">
      <div className="container">
        <motion.div
          className="gradient-primary rounded-3xl p-12 md:p-20 text-center relative overflow-hidden"
          initial={{ opacity: 0, scale: 0.97 }}
          whileInView={{ opacity: 1, scale: 1 }}
          viewport={{ once: true }}
        >
          {/* Decorative elements */}
          <div className="absolute top-0 right-0 w-64 h-64 bg-primary-foreground/5 rounded-full -translate-y-1/2 translate-x-1/2" />
          <div className="absolute bottom-0 left-0 w-48 h-48 bg-primary-foreground/5 rounded-full translate-y-1/2 -translate-x-1/2" />

          <div className="relative z-10">
            <h2 className="text-3xl md:text-5xl font-bold text-primary-foreground mb-6 leading-tight">
              {t("home.cta.title1")}
              <br />
              {t("home.cta.title2")}
            </h2>
            <p className="text-primary-foreground/70 text-lg max-w-xl mx-auto mb-10">
              {t("home.cta.desc")}
            </p>
            <div className="flex flex-col sm:flex-row gap-4 justify-center">
              <Button
                size="lg"
                onClick={() => navigate("/courses")}
                className="bg-primary-foreground text-primary hover:bg-primary-foreground/90 text-base font-semibold px-10 h-14 rounded-xl"
              >
                {t("home.cta.ctaStart")}
                <ArrowRight className="ms-2 h-5 w-5 rtl:-scale-x-100" />
              </Button>
              <Button
                asChild
                size="lg"
                variant="outline"
                className="border-primary-foreground/30 text-primary-foreground hover:bg-primary-foreground/10 text-base font-semibold px-10 h-14 rounded-xl bg-transparent"
              >
                <a href={BRAND.social.instagram} target="_blank" rel="noopener noreferrer">
                  {t("home.cta.ctaInstagram")}
                </a>
              </Button>
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
};

export default CTASection;
