import type { PortalCatalog as Catalog } from '../../en/portal/index.ts';

/** The wizard a fresh install opens with: the admin account first, then the AI keys. */
export const setup: Catalog['setup'] = {
  welcome: 'Bienvenue à la fête !',
  intro: 'Personne n’administre encore cette appli. Configure son admin : tu créeras des salles, tu animeras les fêtes et tu garderas les clés IA.',
  step: (n, of) => `Étape ${n} sur ${of}`,
  youTitle: 'Qui es-tu ?',
  youBody:
    'Tu es l’hôte dans chaque salle que tu crées, donc tu joues aussi. Les invités voient ton nom affiché sur la télé. Tu te connectes ici, et au jeu depuis ton téléphone ou la télé, avec ton nom d’utilisateur.',
  usernameHint: 'À toi seul, et il ne pourra plus changer.',
  confirmPassword: 'Mot de passe, encore une fois',
  passwordsDiffer: 'Les deux mots de passe ne correspondent pas.',
  next: 'Suivant',
  back: 'Retour',
  keysTitle: 'Clés IA',
  keysBody: 'Elles activent les fonctions IA. Les deux sont facultatives, et tu peux les ajouter ou les changer quand tu veux sous Clés IA.',
  finishing: 'On met la table…',
  finish: 'Terminer la configuration',
  skipKeys: 'Terminer sans clés',
};
