import { LEGAL } from "./legal";

export type LegalDocKey = "terms" | "privacy" | "notice";

export interface LegalSection {
  title: string;
  paragraphs: string[];
}

export interface LegalDoc {
  title: string;
  intro: string;
  sections: LegalSection[];
}

const contact = `${LEGAL.email}`;

/** French reference texts (starting point, to be reviewed by a legal professional). */
export const LEGAL_DOCS: Record<LegalDocKey, LegalDoc> = {
  terms: {
    title: "Conditions générales de vente",
    intro: `Les présentes conditions régissent l'achat de formations vidéo et de livres numériques sur ${LEGAL.website}. Tout achat implique leur acceptation.`,
    sections: [
      {
        title: "1. Produits proposés",
        paragraphs: [
          "The Bequer propose des formations en ligne (vidéos, supports et certificat de réussite) et des livres au format numérique (PDF), décrits sur leur page respective.",
          "Les contenus sont réservés à un usage strictement personnel. Toute copie, diffusion, revente ou mise à disposition de tiers est interdite.",
        ],
      },
      {
        title: "2. Prix",
        paragraphs: [
          "Les prix sont indiqués en dinars algériens (DZD), toutes taxes comprises. Le prix affiché sur la page de l'article, réductions et code promo inclus, est le prix payé.",
          "The Bequer peut modifier ses prix à tout moment ; le prix applicable est celui affiché au moment de la commande.",
        ],
      },
      {
        title: "3. Commande et paiement",
        paragraphs: [
          "La commande nécessite un compte. Le paiement est effectué via la plateforme sécurisée Paypart ; The Bequer n'a jamais accès à vos données bancaires.",
          "La commande est confirmée lorsque Paypart confirme le paiement. En cas de vérification manuelle, une référence de paiement vous est communiquée et l'accès est activé après contrôle.",
        ],
      },
      {
        title: "4. Accès aux contenus",
        paragraphs: [
          "L'accès à une formation ou à un livre est activé dans votre espace étudiant dès la confirmation du paiement, pour la durée d'existence du service.",
          "L'accès est personnel et lié à votre compte. Les liens de lecture sont temporaires et ne doivent pas être partagés.",
        ],
      },
      {
        title: "5. Rétractation et remboursement",
        paragraphs: [
          "S'agissant de contenus numériques accessibles immédiatement, l'accès commence dès la confirmation du paiement, dans les limites prévues par la loi applicable.",
          `En cas de problème technique empêchant l'accès à un contenu acheté, contactez-nous à ${contact} : nous rétablirons l'accès ou étudierons un remboursement.`,
        ],
      },
      {
        title: "6. Certificats",
        paragraphs: [
          "Un certificat de réussite peut être téléchargé lorsque toutes les vidéos d'une formation ont été suivies. Il atteste du suivi de la formation et ne constitue pas un diplôme d'État.",
        ],
      },
      {
        title: "7. Responsabilité",
        paragraphs: [
          "Les formations ont une vocation pédagogique. La fabrication et la commercialisation de produits cosmétiques relèvent de la réglementation en vigueur et de la responsabilité de chacun.",
        ],
      },
      {
        title: "8. Réclamations et droit applicable",
        paragraphs: [
          `Pour toute réclamation : ${contact}. Les présentes conditions sont soumises au droit algérien, notamment à la loi n° 18-05 relative au commerce électronique.`,
        ],
      },
    ],
  },
  privacy: {
    title: "Politique de confidentialité",
    intro: "Cette politique explique quelles données personnelles nous traitons, pourquoi, et quels sont vos droits, conformément à la loi n° 18-07 relative à la protection des personnes physiques dans le traitement des données à caractère personnel.",
    sections: [
      {
        title: "1. Données collectées",
        paragraphs: [
          "Compte : nom, nom d'utilisateur, adresse e-mail (via Google), téléphone et nom sur le certificat si vous les renseignez.",
          "Achats : articles achetés, montants, statut des paiements, et adresse de livraison saisie lors du paiement. Les données bancaires sont traitées uniquement par Paypart.",
          "Utilisation : progression dans les formations, commentaires, messages échangés avec les formateurs, réclamations.",
          "Sécurité : adresse IP et journaux techniques (connexion, tentatives échouées, actions d'administration).",
        ],
      },
      {
        title: "2. Finalités",
        paragraphs: [
          "Fournir le service (accès aux contenus, certificats, messagerie), traiter les paiements, assurer la sécurité de la plateforme (prévention de la fraude et des abus) et répondre à vos demandes.",
          "Nous ne vendons pas vos données et n'utilisons pas de traceurs publicitaires.",
        ],
      },
      {
        title: "3. Destinataires",
        paragraphs: [
          "Google (authentification), Paypart (paiement), l'hébergeur du site, et le formateur de la formation achetée (nom et messages).",
        ],
      },
      {
        title: "4. Durée de conservation",
        paragraphs: [
          "Les données de compte sont conservées tant que le compte est actif. Les données de facturation sont conservées pendant la durée imposée par la loi. Les journaux de sécurité sont conservés pour une durée limitée.",
        ],
      },
      {
        title: "5. Sécurité",
        paragraphs: [
          "Connexion chiffrée (HTTPS), sessions de courte durée, liens d'accès temporaires aux contenus, contrôle d'accès strict et journalisation des actions sensibles.",
        ],
      },
      {
        title: "6. Vos droits",
        paragraphs: [
          `Vous pouvez demander l'accès, la rectification ou la suppression de vos données, et vous opposer à leur traitement, en écrivant à ${contact}. Vous pouvez également saisir l'Autorité nationale de protection des données à caractère personnel (ANPDP).`,
        ],
      },
      {
        title: "7. Stockage local",
        paragraphs: [
          "Le site enregistre dans votre navigateur votre session de connexion et vos préférences (langue, affichage). Aucun cookie publicitaire n'est utilisé.",
        ],
      },
    ],
  },
  notice: {
    title: "Mentions légales",
    intro: `Informations relatives à l'éditeur du site ${LEGAL.website}.`,
    sections: [
      {
        title: "Éditeur",
        paragraphs: [
          [LEGAL.companyName || LEGAL.brand, LEGAL.address].filter(Boolean).join(" — "),
          ...(LEGAL.registerNumber ? [`Registre du commerce : ${LEGAL.registerNumber}`] : []),
          ...(LEGAL.taxId ? [`NIF : ${LEGAL.taxId}`] : []),
          `Contact : ${LEGAL.email}${LEGAL.phone ? ` — ${LEGAL.phone}` : ""}`,
        ],
      },
      ...(LEGAL.hosting ? [{ title: "Hébergement", paragraphs: [LEGAL.hosting] }] : []),
      {
        title: "Propriété intellectuelle",
        paragraphs: [
          "L'ensemble des contenus du site (vidéos, textes, livres, visuels, marque) est protégé. Toute reproduction ou diffusion sans autorisation écrite est interdite.",
        ],
      },
      {
        title: "Réalisation",
        paragraphs: ["Site réalisé par HOUARI A. Rayen et Spectra Team."],
      },
    ],
  },
};
