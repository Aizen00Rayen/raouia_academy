import { motion } from "framer-motion";
import { Star, Quote } from "lucide-react";
import { useTranslation } from "react-i18next";

const testimonialMeta = [
  { key: "t1", name: "Amina K.", rating: 5 },
  { key: "t2", name: "Sophie M.", rating: 5 },
  { key: "t3", name: "Fatou D.", rating: 5 },
];

const SocialProof = () => {
  const { t } = useTranslation();
  return (
    <section className="py-20 md:py-28 bg-card">
      <div className="container">
        <motion.div
          className="text-center mb-16"
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
        >
          <span className="text-sm font-semibold text-accent uppercase tracking-widest">
            {t("home.socialProof.eyebrow")}
          </span>
          <h2 className="text-3xl md:text-4xl font-bold text-foreground mt-3">
            {t("home.socialProof.titlePrefix")} <span className="text-gradient">{t("home.socialProof.titleHighlight")}</span>
          </h2>
        </motion.div>

        <div className="grid md:grid-cols-3 gap-8">
          {testimonialMeta.map((item, i) => (
            <motion.div
              key={item.key}
              className="bg-background rounded-2xl p-8 shadow-card hover:shadow-hover transition-shadow duration-300 border border-border relative"
              initial={{ opacity: 0, y: 24 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: i * 0.15 }}
            >
              <Quote className="h-8 w-8 text-accent/20 mb-4" />
              <div className="flex gap-1 mb-4">
                {Array.from({ length: item.rating }).map((_, j) => (
                  <Star key={j} className="h-4 w-4 fill-accent text-accent" />
                ))}
              </div>
              <p className="text-muted-foreground leading-relaxed mb-6">{t(`home.socialProof.testimonials.${item.key}.text`)}</p>
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-full gradient-primary flex items-center justify-center text-primary-foreground font-bold text-sm">
                  {item.name.charAt(0)}
                </div>
                <div>
                  <p className="font-semibold text-foreground text-sm">{item.name}</p>
                  <p className="text-xs text-muted-foreground">{t(`home.socialProof.testimonials.${item.key}.role`)}</p>
                </div>
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
};

export default SocialProof;
