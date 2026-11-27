import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { ShieldCheck } from "lucide-react";
import logo from "@/assets/new_logo.png";

const Footer = () => {
  const { t } = useTranslation();

  return (
    <footer className="bg-foreground text-primary-foreground py-16">
      <div className="container">
        <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-10 mb-12">
          <div>
            <Link to="/" className="flex items-center gap-2 mb-4">
              <img src={logo} alt="The Bequer" className="h-10 w-10 rounded-lg object-cover" />
              <span className="text-xl font-bold">
                <span className="font-light">The</span> Bequer
              </span>
            </Link>
            <p className="text-primary-foreground/60 text-sm leading-relaxed">
              {t("footer.tagline")}
            </p>
          </div>

          <div>
            <h4 className="font-semibold mb-4 text-sm uppercase tracking-wider">{t("footer.trainingsHeading")}</h4>
            <ul className="space-y-2 text-sm text-primary-foreground/70">
              <li><Link to="/courses" className="hover:text-primary-foreground transition-colors">{t("footer.trainingFace")}</Link></li>
              <li><Link to="/courses" className="hover:text-primary-foreground transition-colors">{t("footer.trainingHair")}</Link></li>
              <li><Link to="/courses" className="hover:text-primary-foreground transition-colors">{t("footer.trainingBrand")}</Link></li>
            </ul>
          </div>

          <div>
            <h4 className="font-semibold mb-4 text-sm uppercase tracking-wider">{t("footer.servicesHeading")}</h4>
            <ul className="space-y-2 text-sm text-primary-foreground/70">
              <li><Link to="/brand" className="hover:text-primary-foreground transition-colors">{t("footer.serviceBrandBuilder")}</Link></li>
              <li><Link to="/brand" className="hover:text-primary-foreground transition-colors">{t("footer.serviceConsultation")}</Link></li>
              <li><Link to="/brand" className="hover:text-primary-foreground transition-colors">{t("footer.serviceSupport")}</Link></li>
            </ul>
          </div>

          <nav aria-label={t("footer.legalHeading")}>
            <h4 className="font-semibold mb-4 text-sm uppercase tracking-wider">{t("footer.legalHeading")}</h4>
            <ul className="space-y-2 text-sm text-primary-foreground/70">
              <li><Link to="/cgv" className="hover:text-primary-foreground transition-colors">{t("footer.terms")}</Link></li>
              <li><Link to="/confidentialite" className="hover:text-primary-foreground transition-colors">{t("footer.privacy")}</Link></li>
              <li><Link to="/mentions-legales" className="hover:text-primary-foreground transition-colors">{t("footer.notice")}</Link></li>
            </ul>
          </nav>

          <div>
            <h4 className="font-semibold mb-4 text-sm uppercase tracking-wider">{t("footer.contactHeading")}</h4>
            <ul className="space-y-2 text-sm text-primary-foreground/70">
              <li>
                <a href="mailto:contact@thebequer.tech" className="hover:text-primary-foreground transition-colors">
                  contact@thebequer.tech
                </a>
              </li>
              <li>
                <a
                  href="https://www.instagram.com/the_bequer?igsh=MXNkMHg3OWczanI2Mg=="
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-primary-foreground transition-colors"
                >
                  {t("footer.instagram")}
                </a>
              </li>
            </ul>
          </div>
        </div>

        <div className="border-t border-primary-foreground/10 pt-8 text-center text-sm text-primary-foreground/70">
          <p className="mb-3 inline-flex items-center gap-1.5 text-primary-foreground/70">
            <ShieldCheck className="h-4 w-4" aria-hidden="true" /> {t("footer.securePayment")}
          </p>
          <p>© {new Date().getFullYear()} The Bequer. {t("footer.rights")}</p>
          <p className="mt-3 text-primary-foreground/60">
            Done by <span className="font-semibold text-primary-foreground/80">HOUARI A. Rayen</span> and{" "}
            <span className="font-semibold text-primary-foreground/80">Spectra Team</span>
          </p>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
