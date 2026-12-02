import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import fr from "./fr.json";
import ar from "./ar.json";
import studentDashboardFr from "./studentDashboard.fr.json";
import studentDashboardAr from "./studentDashboard.ar.json";
import adminDashboardFr from "./adminDashboard.fr.json";
import adminDashboardAr from "./adminDashboard.ar.json";
import adminFr from "./admin.fr.json";
import adminAr from "./admin.ar.json";
import crmFr from "./crm.fr.json";
import crmAr from "./crm.ar.json";
import { BRAND } from "@/config/brand";

const STORAGE_KEY = "raouia_lang";

const savedLang = (typeof window !== "undefined" && localStorage.getItem(STORAGE_KEY)) || BRAND.defaultLanguage;

i18n.use(initReactI18next).init({
  resources: {
    fr: { translation: { ...fr, ...studentDashboardFr, ...adminDashboardFr, ...adminFr, ...crmFr } },
    ar: { translation: { ...ar, ...studentDashboardAr, ...adminDashboardAr, ...adminAr, ...crmAr } },
  },
  lng: savedLang,
  fallbackLng: BRAND.defaultLanguage,
  interpolation: { escapeValue: false },
});

export const applyDocumentDirection = (lang: string) => {
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === "ar" ? "rtl" : "ltr";
};

export const setLanguage = (lang: "fr" | "ar") => {
  localStorage.setItem(STORAGE_KEY, lang);
  i18n.changeLanguage(lang);
  applyDocumentDirection(lang);
};

applyDocumentDirection(savedLang);

export default i18n;
