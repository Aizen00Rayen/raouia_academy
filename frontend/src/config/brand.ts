// Single source of truth for everything that names the brand.
// Components read from here instead of hard-coding the academy's name,
// contacts or social links, so a future rename is a one-file change.
//
// Facts below come from academy.raouia.makeup and @raouia_makeup (Nov 2026).

export const BRAND = {
  name: "Raouia Academy",
  nameAr: "أكاديمية راوية",
  shortName: "Raouia",
  founder: "Raouia Djendi",
  domain: "academy.raouia.makeup",
  url: "https://academy.raouia.makeup",

  contact: {
    email: "contact@raouia.makeup",
    // Salon bookings (from the Instagram bio). Course support runs on WhatsApp.
    salonPhone: "0666371667",
    whatsapp: "", // TODO: course-support WhatsApp number from Raouia
  },

  social: {
    instagram: "https://www.instagram.com/raouia_makeup",
    tiktok: "https://www.tiktok.com/@raouia_makeup",
    facebook: "https://www.facebook.com/raouiamakeup",
  },

  // Public proof points. Keep these in sync with what Raouia can stand behind.
  proof: {
    followers: "992K",
    students: "+1000",
  },

  defaultLanguage: "ar" as const,

  features: {
    // Student <-> instructor chat. Off until Raouia picks her support channel
    // (in-app or WhatsApp); with no teacher space nobody could answer it.
    inAppMessages: false as boolean,
  },
} as const;

export type Brand = typeof BRAND;
