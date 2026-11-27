/**
 * Legal identity of the publisher, shown on the legal pages.
 * Fill in the empty fields (required by Algerian e-commerce law 18-05 for
 * online sellers); empty fields are simply not displayed.
 * The texts in legalContent.ts are a starting point: have them reviewed
 * by a legal professional before relying on them.
 */
import { BRAND } from "@/config/brand";

export const LEGAL = {
  brand: BRAND.name,
  companyName: "",          // Raison sociale, e.g. "SARL ..."
  registerNumber: "",       // N° du registre du commerce (RC)
  taxId: "",                // NIF
  address: "",              // Siège social
  phone: "",
  email: BRAND.contact.email,
  website: BRAND.url,
  hosting: "",              // Hébergeur (nom et adresse)
  lastUpdated: "27/11/2026",
};
