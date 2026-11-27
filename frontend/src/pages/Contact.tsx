import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Mail, Instagram, Phone } from "lucide-react";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { BRAND } from "@/config/brand";

const Contact = () => {
  const { t } = useTranslation();

  const channels = [
    {
      icon: Mail,
      title: t("contact.emailTitle"),
      desc: t("contact.emailDesc"),
      href: `mailto:${BRAND.contact.email}`,
      value: BRAND.contact.email,
    },
    {
      icon: Instagram,
      title: t("contact.instagramTitle"),
      desc: t("contact.instagramDesc"),
      href: BRAND.social.instagram,
      value: "@raouia_makeup",
      external: true,
    },
    {
      icon: Phone,
      title: t("contact.salonTitle"),
      desc: t("contact.salonDesc"),
      href: `tel:${BRAND.contact.salonPhone}`,
      value: BRAND.contact.salonPhone,
    },
  ];

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <Navbar />
      <main id="main-content" tabIndex={-1} className="flex-1 pt-28 md:pt-36 pb-20">
        <div className="container max-w-4xl">
          <h1 className="text-4xl md:text-6xl font-semibold text-foreground">{t("contact.title")}</h1>
          <p className="mt-4 text-lg text-muted-foreground max-w-[52ch]">{t("contact.desc")}</p>

          <ul className="mt-12 divide-y divide-border border-y border-border">
            {channels.map((c) => (
              <li key={c.title}>
                <a
                  href={c.href}
                  {...(c.external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
                  className="group grid grid-cols-[auto_1fr] gap-x-5 gap-y-1 py-7 sm:grid-cols-[auto_1fr_auto] sm:items-center focus-visible:outline-offset-4"
                >
                  <c.icon className="h-6 w-6 text-primary row-span-2 sm:row-span-1 mt-1 sm:mt-0" aria-hidden="true" />
                  <span>
                    <span className="block text-lg font-bold text-foreground">{c.title}</span>
                    <span className="block text-muted-foreground">{c.desc}</span>
                  </span>
                  <span className="text-primary font-semibold group-hover:underline underline-offset-4" dir="ltr">
                    {c.value}
                  </span>
                </a>
              </li>
            ))}
          </ul>

          <div className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-muted-foreground">
            <a href={BRAND.social.tiktok} target="_blank" rel="noopener noreferrer" className="hover:text-foreground underline underline-offset-4">
              {t("contact.tiktokTitle")}
            </a>
            <a href={BRAND.social.facebook} target="_blank" rel="noopener noreferrer" className="hover:text-foreground underline underline-offset-4">
              {t("contact.facebookTitle")}
            </a>
          </div>

          <p className="mt-12 text-muted-foreground">
            {t("contact.faqHint")}{" "}
            <Link to="/faq" className="text-primary font-semibold underline underline-offset-4">{t("contact.faqLink")}</Link>
          </p>
        </div>
      </main>
      <Footer />
    </div>
  );
};

export default Contact;
