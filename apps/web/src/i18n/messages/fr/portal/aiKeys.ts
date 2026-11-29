import type { PortalCatalog as Catalog } from '../../en/portal/index.ts';

/** The account's AI keys and models, used by every room it makes. */
export const aiKeys: Catalog['aiKeys'] = {
  title: 'Clés IA',
  intro:
    'Chaque salle que tu crées utilise ces clés. Elles sont stockées chiffrées et personne ne les revoit, pas même toi : seulement leurs 4 derniers caractères.',
  openaiTitle: 'OpenAI',
  openaiBody:
    'Dessine les avatars, les visages de réaction et les thèmes personnalisés, lit l’action au hasard à voix haute sur la télé et traduit tes jeux pour les téléphones dans d’autres langues.',
  geminiTitle: 'Gemini',
  geminiBody: 'Tourne les super célébrations : de courtes vidéos des personnages des invités. Chaque vidéo est facturée sur cette clé.',
  getKey: 'Obtiens-en une sur {link}.',
  keyPlaceholder: 'Colle la clé',
  saved: (last4) => `Enregistrée : se termine par ${last4}`,
  notSet: 'Non définie : ces fonctions sont désactivées.',
  replace: 'Remplacer',
  remove: 'Retirer',
  confirmRemove: 'Retirer cette clé ? Ses fonctions se désactivent dans toutes les salles que tu as créées.',
  cancel: 'Annuler',
  saving: 'Enregistrement…',
  modelsTitle: 'Modèles',
  modelsBody:
    'Les modèles par défaut sont ceux avec lesquels l’appli a été conçue et testée. Pour essayer un modèle plus récent, saisis son nom exact ; vide le champ pour revenir au modèle par défaut.',
  models: {
    image: 'Avatars, visages et thèmes (OpenAI)',
    translation: 'Traduction (OpenAI)',
    speech: 'Voix (OpenAI)',
    video: 'Super célébrations (Gemini)',
  },
  defaultModel: (model) => `Par défaut : ${model}`,
  saveModels: 'Enregistrer les modèles',
  savedNote: 'Enregistré.',
  serverTitle: 'Réglages du serveur',
  serverBody: 'Lecture seule : la personne qui gère le serveur les définit dans son fichier .env, et ils s’appliquent après un redémarrage.',
  server: {
    customDomain: 'Domaine personnalisé (CUSTOM_DOMAIN)',
    trustProxy: 'Proxys de confiance (TRUST_PROXY)',
    allowMultipleAdmins: 'Plus d’un admin (ALLOW_MULTIPLE_ADMINS)',
    secureCookies: 'Cookies sécurisés, https uniquement (SECURE_COOKIES)',
    secretKey: 'Clé de chiffrement',
  },
  notSetValue: 'Non défini',
  none: 'Aucun',
  on: 'Activé',
  off: 'Désactivé',
  secretFromEnv: 'SECRET_KEY dans .env',
  secretFromFile: 'secret.key dans le dossier de données : sauvegarde-le avec les données',
  noKeysTitle: 'Les fonctions IA sont désactivées',
  noKeysBody: 'Ajoute une clé OpenAI, une clé Gemini, ou les deux, pour activer les avatars, traductions, voix et vidéos IA dans tes salles.',
  addKeys: 'Ajouter des clés IA',
};
