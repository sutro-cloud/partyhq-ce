import type { Catalog } from '../en/index.ts';

export const signIn: Catalog['signIn'] = {
  problems: {
    notAllowed: 'Ce compte Google n’est pas sur la liste des invités de ce site. Demande à la personne qui le gère d’ajouter ton e-mail.',
    cancelled: 'La connexion a été annulée. Réessaie.',
    failed: 'La connexion Google ne s’est pas terminée. Réessaie, s’il te plaît.',
    unconfigured: 'La connexion Google n’est pas encore configurée sur ce serveur.',
  },
  nothingSetUp: 'Aucune méthode de connexion n’est encore configurée sur ce serveur. Voir docs/google-oauth.md.',
  heading: 'Organise ta propre fête',
  intro: 'Crée une salle, mets tout le monde sur son téléphone et mène le spectacle depuis la télé.',
  signIn: 'Se connecter',
  createAccount: 'Créer un compte',
  email: 'E-mail',
  password: 'Mot de passe',
  passwordHint: 'Au moins 8 caractères.',
  or: 'ou',
  withGoogle: 'Se connecter avec Google',
};
