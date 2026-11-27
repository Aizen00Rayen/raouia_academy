import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { FAQ_ALL } from "@/components/courses/CourseFaq";

const Faq = () => {
  const { t } = useTranslation();

  // FAQPage structured data, so search engines can show the answers directly.
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: FAQ_ALL.map((k) => ({
      "@type": "Question",
      name: t(`faq.${k}.q`),
      acceptedAnswer: { "@type": "Answer", text: t(`faq.${k}.a`) },
    })),
  };

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <Navbar />
      <main id="main-content" tabIndex={-1} className="flex-1 pt-28 md:pt-36 pb-20">
        <div className="container max-w-3xl">
          <h1 className="text-4xl md:text-6xl font-semibold text-foreground">{t("faqPage.title")}</h1>
          <p className="mt-4 text-lg text-muted-foreground">{t("faqPage.desc")}</p>

          <Accordion type="single" collapsible className="mt-10 border-t border-border">
            {FAQ_ALL.map((k) => (
              <AccordionItem key={k} value={k}>
                <AccordionTrigger className="text-start text-lg font-semibold py-5">{t(`faq.${k}.q`)}</AccordionTrigger>
                <AccordionContent className="text-base text-muted-foreground leading-relaxed pb-6">
                  {t(`faq.${k}.a`)}
                  {k === "refund" && (
                    <> <Link to="/cgv" className="text-primary underline underline-offset-2">{t("faq.termsLink")}</Link></>
                  )}
                </AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>

          <p className="mt-12 text-lg text-foreground">
            {t("faqPage.stillQuestion")}{" "}
            <Link to="/contact" className="text-primary font-semibold underline underline-offset-4">{t("faqPage.contactLink")}</Link>
          </p>
        </div>
        <script type="application/ld+json">{JSON.stringify(jsonLd)}</script>
      </main>
      <Footer />
    </div>
  );
};

export default Faq;
