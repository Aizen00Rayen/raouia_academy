import { useEffect } from "react";
import { useLocation } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { BRAND } from "@/config/brand";

const SITE = BRAND.name;

// Per-page browser titles (better tabs, history, bookmarks and SEO). Detail pages
// (course, book) refine the title with the item name once it has loaded.
const TITLES: [RegExp, string][] = [
  [/^\/$/, "titles.home"],
  [/^\/courses\/?$/, "titles.courses"],
  [/^\/books\/?$/, "titles.books"],
  [/^\/brand/, "titles.brand"],
  [/^\/about/, "titles.about"],
  [/^\/login/, "titles.login"],
  [/^\/register/, "titles.register"],
  [/^\/admin-login/, "titles.adminLogin"],
  [/^\/student-dashboard/, "titles.studentDashboard"],
  [/^\/teacher-dashboard/, "titles.teacherDashboard"],
  [/^\/admin-dashboard/, "titles.adminDashboard"],
  [/^\/payment/, "titles.payment"],
];

const RouteTitle = () => {
  const { pathname } = useLocation();
  const { t, i18n } = useTranslation();
  useEffect(() => {
    const match = TITLES.find(([re]) => re.test(pathname));
    if (match) document.title = pathname === "/" ? `${SITE} — ${t(match[1])}` : `${t(match[1])} — ${SITE}`;
    document.documentElement.lang = i18n.language === "ar" ? "ar" : "fr";
  }, [pathname, t, i18n.language]);
  return null;
};

export default RouteTitle;
