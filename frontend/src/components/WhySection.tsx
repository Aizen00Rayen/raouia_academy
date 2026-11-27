import { motion } from "framer-motion";
import { FlaskConical, Lightbulb, Rocket, ShieldCheck } from "lucide-react";
import { useTranslation } from "react-i18next";

const featureKeys = [
  { icon: FlaskConical, key: "formulation" },
  { icon: Lightbulb, key: "method" },
  { icon: Rocket, key: "launch" },
  { icon: ShieldCheck, key: "compliance" },
];

const WhySection = () => {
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
            {t("home.why.eyebrow")}
          </span>
          <h2 className="text-3xl md:text-4xl font-bold text-foreground mt-3">
            {t("home.why.titlePrefix")} <span className="text-gradient">{t("home.why.titleHighlight")}</span>
          </h2>
        </motion.div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-8">
          {featureKeys.map((f, i) => (
            <motion.div
              key={f.key}
              className="text-center group"
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: i * 0.1 }}
            >
              <div className="mx-auto h-16 w-16 rounded-2xl gradient-primary flex items-center justify-center mb-5 shadow-elegant group-hover:scale-110 transition-transform">
                <f.icon className="h-7 w-7 text-primary-foreground" />
              </div>
              <h3 className="font-bold text-foreground text-lg mb-2">{t(`home.why.features.${f.key}.title`)}</h3>
              <p className="text-muted-foreground text-sm leading-relaxed">{t(`home.why.features.${f.key}.desc`)}</p>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
};

export default WhySection;
