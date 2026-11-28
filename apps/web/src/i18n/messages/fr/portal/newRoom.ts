import type { PortalCatalog as Catalog } from '../../en/portal/index.ts';

export const newRoom: Catalog['newRoom'] = {
  title: 'Nouvelle salle',
  nameHint: 'Les invités le tapent pour rejoindre. Lettres, chiffres, points et tirets.',
  checking: 'Vérification…',
  nameFree: (name: string) => `${name} est libre`,
  suggestName: 'Suggérer un nom',
  youTitle: 'Toi, dans la salle',
  youBody: 'Tu es l’hôte. Connecte-toi depuis ton téléphone ou la télé avec le nom de la salle, ton nom d’utilisateur et le PIN de cette salle.',
  usernameHint: 'Le même dans chaque salle',
  pin: 'PIN',
  pinHint: '4 à 6 chiffres',
  makingRoom: 'On met la table…',
  makeRoom: 'Créer la salle',
};
