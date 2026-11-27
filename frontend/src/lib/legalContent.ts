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
          "Raouia Academy propose des formations de maquillage en ligne (leçons vidéo, guide théorique au format PDF et certificat de participation), décrites sur leur page respective.",
          "Les contenus sont réservés à un usage strictement personnel. Toute copie, diffusion, revente ou mise à disposition de tiers est interdite.",
        ],
      },
      {
        title: "2. Prix",
        paragraphs: [
          "Les prix sont indiqués en dinars algériens (DZD), toutes taxes comprises. Le prix affiché sur la page de l'article, réductions et code promo inclus, est le prix payé.",
          "Raouia Academy peut modifier ses prix à tout moment ; le prix applicable est celui affiché au moment de la commande.",
        ],
      },
      {
        title: "3. Commande et paiement",
        paragraphs: [
          "La commande nécessite un compte. Le paiement se fait par virement CCP ou BaridiMob vers le compte indiqué au moment de la commande ; vous joignez le reçu du virement (photo ou PDF) à votre commande.",
          "Chaque commande reçoit une référence. Elle est confirmée après vérification du reçu par notre équipe, qui active alors l'accès à la formation. Si le reçu ne correspond pas (montant, bénéficiaire, document illisible), la commande est refusée avec la raison et vous pouvez en passer une nouvelle.",
        ],
      },
      {
        title: "4. Accès aux contenus",
        paragraphs: [
          "L'accès à une formation est activé dans votre espace élève dès la confirmation du paiement, pour la durée d'existence du service.",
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
          "Les formations ont une vocation pédagogique. Les produits cités le sont à titre d'exemple ; vérifiez leur composition et faites un test de tolérance avant de les utiliser sur une cliente.",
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
          "Achats : formations commandées, montants, statut des commandes et reçus de virement que vous envoyez. Les reçus ne sont visibles que par vous et par les personnes chargées de les vérifier.",
          "Utilisation : progression dans les formations, commentaires, échanges avec la formatrice, réclamations.",
          "Sécurité : adresse IP et journaux techniques (connexion, tentatives échouées, actions d'administration).",
        ],
      },
      {
        title: "2. Finalités",
        paragraphs: [
          "Fournir le service (accès aux contenus, certificats, assistance), traiter les paiements, assurer la sécurité de la plateforme (prévention de la fraude et des abus) et répondre à vos demandes.",
          "Nous ne vendons pas vos données et n'utilisons pas de traceurs publicitaires.",
        ],
      },
      {
        title: "3. Destinataires",
        paragraphs: [
          "Google (authentification), l'hébergeur du site, et la formatrice (nom et questions envoyées).",
          "Mesure d'audience publicitaire : si le Pixel Meta est activé, Meta (Facebook / Instagram) reçoit les pages consultées et les étapes clés (formation consultée, commande commencée, reçu envoyé, compte créé), sans vos données de paiement ni vos reçus, pour mesurer l'efficacité de nos publicités.",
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
          "L'ensemble des contenus du site (vidéos, guide PDF, textes, visuels, marque) est protégé. Toute reproduction ou diffusion sans autorisation écrite est interdite.",
        ],
      },
      {
        title: "Réalisation",
        paragraphs: ["Site réalisé par HOUARI A. Rayen et Spectra Team."],
      },
    ],
  },
};
