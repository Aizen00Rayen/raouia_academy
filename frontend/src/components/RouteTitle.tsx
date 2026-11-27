import { useEffect } from "react";
import { useLocation } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { BRAND } from "@/config/brand";
import { track } from "@/lib/pixel";

const SITE = BRAND.name;

// Per-page browser titles (better tabs, history, bookmarks and SEO). Detail pages
// (course) refines the title with the item name once it has loaded.
const TITLES: [RegExp, string][] = [
  [/^\/$/, "titles.home"],
  [/^\/courses\/?$/, "titles.courses"],
  [/^\/about/, "titles.about"],
  [/^\/contact/, "titles.contact"],
  [/^\/faq/, "titles.faq"],
  [/^\/orders/, "titles.orders"],
  [/^\/login/, "titles.login"],
  [/^\/register/, "titles.register"],
  [/^\/(forgot|reset)-password/, "titles.password"],
  [/^\/admin-login/, "titles.adminLogin"],
  [/^\/student-dashboard/, "titles.studentDashboard"],
  [/^\/admin-dashboard/, "titles.adminDashboard"],
];

const RouteTitle = () => {
  const { pathname } = useLocation();
  const { t, i18n } = useTranslation();
  useEffect(() => {
    const match = TITLES.find(([re]) => re.test(pathname));
    if (match) document.title = pathname === "/" ? `${SITE} — ${t(match[1])}` : `${t(match[1])} — ${SITE}`;
    document.documentElement.lang = i18n.language === "ar" ? "ar" : "fr";
  }, [pathname, t, i18n.language]);
  // One PageView per page (this SPA never reloads between pages).
  useEffect(() => { track("PageView"); }, [pathname]);
  return null;
};

export default RouteTitle;
