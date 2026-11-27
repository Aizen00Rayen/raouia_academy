import { useEffect } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { LEGAL } from "@/lib/legal";
import { BRAND } from "@/config/brand";
import { LEGAL_DOCS, type LegalDocKey } from "@/lib/legalContent";

const LINKS: { key: LegalDocKey; to: string }[] = [
  { key: "terms", to: "/cgv" },
  { key: "privacy", to: "/confidentialite" },
  { key: "notice", to: "/mentions-legales" },
];

const Legal = ({ doc }: { doc: LegalDocKey }) => {
  const { t, i18n } = useTranslation();
  const content = LEGAL_DOCS[doc];

  useEffect(() => {
    document.title = `${content.title} — ${BRAND.name}`;
    window.scrollTo(0, 0);
  }, [content.title]);

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <Navbar />
      <main id="main-content" tabIndex={-1} className="flex-1 pt-28 pb-20">
        <div className="container max-w-3xl">
          <nav aria-label={t("footer.legalHeading")} className="mb-8 flex flex-wrap gap-2">
            {LINKS.map((l) => (
              <Link
                key={l.key}
                to={l.to}
                className={`rounded-full border px-4 py-1.5 text-sm transition-colors ${
                  l.key === doc ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card text-muted-foreground hover:text-foreground"
                }`}
                aria-current={l.key === doc ? "page" : undefined}
              >
                {LEGAL_DOCS[l.key].title}
              </Link>
            ))}
          </nav>

          {i18n.language === "ar" && (
            <p className="mb-6 rounded-lg border border-border bg-secondary/50 px-4 py-3 text-sm" dir="rtl">
              {t("footer.legalFrenchOnly")}
            </p>
          )}

          <article dir="ltr" lang="fr" className="rounded-2xl border border-border bg-card p-6 md:p-10 shadow-card">
            <h1 className="text-3xl font-bold text-foreground mb-3">{content.title}</h1>
            <p className="text-sm text-muted-foreground mb-6">Dernière mise à jour : {LEGAL.lastUpdated}</p>
            <p className="text-foreground/90 leading-relaxed mb-8">{content.intro}</p>
            {content.sections.map((section) => (
              <section key={section.title} className="mb-7 last:mb-0">
                <h2 className="text-lg font-semibold text-foreground mb-2">{section.title}</h2>
                {section.paragraphs.filter(Boolean).map((p, i) => (
                  <p key={i} className="text-muted-foreground leading-relaxed mb-2">{p}</p>
                ))}
              </section>
            ))}
          </article>
        </div>
      </main>
      <Footer />
    </div>
  );
};

export default Legal;
