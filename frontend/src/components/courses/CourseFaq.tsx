import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";

/** Every question, in the order the FAQ page shows them. */
export const FAQ_ALL = ["content", "beginners", "access", "payment", "duration", "certificate", "teacher", "products", "refund"] as const;
// The course page keeps the ones buyers ask right before paying.
const KEYS = ["beginners", "access", "payment", "certificate", "teacher", "refund"] as const;

/** Answers to the questions buyers ask before paying. */
const CourseFaq = () => {
  const { t } = useTranslation();
  return (
    <section className="py-16 border-t border-border" aria-labelledby="faq-title">
      <div className="container max-w-3xl">
        <h2 id="faq-title" className="text-2xl md:text-3xl font-bold text-foreground mb-6">{t("faq.title")}</h2>
        <Accordion type="single" collapsible className="rounded-2xl border border-border bg-card px-5">
          {KEYS.map((k) => (
            <AccordionItem key={k} value={k} className="last:border-b-0">
              <AccordionTrigger className="text-start font-semibold">{t(`faq.${k}.q`)}</AccordionTrigger>
              <AccordionContent className="text-muted-foreground leading-relaxed">
                {t(`faq.${k}.a`)}
                {k === "refund" && (
                  <> <Link to="/cgv" className="text-primary underline underline-offset-2">{t("faq.termsLink")}</Link></>
                )}
              </AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      </div>
    </section>
  );
};

export default CourseFaq;
