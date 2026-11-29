import type { Catalog } from '../en/index.ts';
import { pluralizer } from '../../plural.ts';

const plural = pluralizer('fr');

export const settings: Catalog['settings'] = {
  themeClear: 'Effacer le thème personnalisé',
  themeClearTitle: 'Effacer le thème personnalisé ?',
  themeClearBody: 'Son image, ses couleurs et sa description sont supprimées. Vous pourrez en décrire un nouveau à tout moment.',
  themeClearBodyActive:
    'Son image, ses couleurs et sa description sont supprimées, et tous les écrans repassent à Thanksgiving. Vous pourrez en décrire un nouveau à tout moment.',
  partyTitle: 'La fête',
  songsTitle: 'Chansons',
  title: 'Réglages',
  saveSettings: 'Enregistrer les réglages',

  aiOffTitle: 'Certaines fonctions IA sont désactivées',
  aiOffBody: 'L’admin de cette salle n’a pas ajouté les clés IA dont ces fonctions ont besoin, elles restent donc désactivées :',
  aiOffFeatures: {
    avatars: 'Avatars IA, visages de réaction et thèmes personnalisés (clé OpenAI)',
    translations: 'Traduction de tes jeux pour les téléphones dans d’autres langues (clé OpenAI)',
    voices: 'Lecture à voix haute des actions d’Action au hasard (clé OpenAI ; d’ici là, la télé utilise sa propre voix)',
    videos: 'Vidéos de super célébration (clé Gemini)',
  },
  aiOffHowTo:
    'Pour les activer, ouvre le portail d’administration, connecte-toi en tant qu’admin qui a créé cette salle et ajoute les clés sous Clés IA. Elles fonctionnent tout de suite.',
  openAdminPortal: 'Ouvrir le portail d’administration',
  languageTitle: 'Langue',
  roomLanguage: 'Langue de la salle',
  roomLanguageHint: 'La télé la parle, les téléphones démarrent dedans, et les jeux sont écrits dedans.',
  translateInto: 'Traduire le contenu des jeux en',
  translationsReady: 'Toutes les traductions sont à jour.',
  translating: (left: number) => plural(left, { one: 'Traduction en cours… # morceau restant.', other: 'Traduction en cours… # morceaux restants.' }),
  translationsWaiting: (left: number) => plural(left, { one: '# morceau attend d’être traduit.', other: '# morceaux attendent d’être traduits.' }),
  translationFailed: (reason: string) => `La traduction s’est arrêtée : ${reason}`,
  translationUnavailable:
    'La traduction demande une clé OpenAI dans le portail d’administration. D’ici là, les téléphones dans d’autres langues affichent tes propres mots.',
  translateNow: 'Traduire maintenant',
  translateIntoHint:
    'Les noms et les consignes des jeux, ainsi que le titre de la fête, le prix et le message d’accueil, sont traduits par l’IA dans ces langues pour les téléphones qui y sont réglés. Les mots et les actions des jeux ne sont jamais traduits.',

  eventTitle: 'Titre de l’événement',
  eventTitleHint: 'Le gros titre tout rigolo sur la télé.',
  prize: 'Le prix',
  prizeHint: 'Affiché sur le podium des gagnants.',
  prizePlaceholder: 'Première part de tarte',
  reactionCooldown: 'Délai entre réactions',
  reactionCooldownHint: 'Secondes qu’un téléphone attend entre deux réactions sur la télé. 0 veut dire aucune attente.',
  secondsUnit: 's',
  superCelebrations: 'Super célébrations',
  superCelebrationsHint:
    'Les joueurs peuvent créer une courte vidéo IA de leur personnage en train de célébrer, et l’envoyer sur la télé, où elle passe en plein écran.',
  superCelebrationsOff: 'Cette salle n’a pas de clé Gemini dans le portail d’administration, donc personne ne peut en créer pour l’instant.',

  pointsTitle: 'Points par place',
  pointsBlurb:
    'Chaque jeu distribue les points de la même façon : chaque équipe reçoit les points de la place où elle a fini ce jeu. Fixe ici ce que vaut chaque place, et les points s’additionnent au classement.',
  points: (n: number) => plural(n, { one: '# point', other: '# points' }),
  exampleOnePlace: 'À chaque jeu, l’équipe classée {first} reçoit {firstPoints}.',
  exampleTwoPlaces: 'À chaque jeu, l’équipe classée {first} reçoit {firstPoints} et l’équipe classée {second} reçoit {secondPoints}.',
  exampleTies:
    'Les équipes à égalité partagent la place et reçoivent toutes deux ses points. L’équipe suivante saute une place (deux équipes ex aequo à la 1re place, puis la 3e).',
  exampleBelow: 'Les places en dessous de la dernière listée valent 0 point.',
  exampleRecalculates: 'Modifier ces valeurs met à jour les scores des jeux déjà joués.',
  pointsForPlace: (place: string) => `Points pour la place ${place}`,
  pointsUnit: 'pts',
  removePlace: 'Retirer la place',
  addPlace: 'Ajouter une place',

  joiningTitle: 'Rejoindre la fête',
  joiningBlurb: 'Pour une fête sur ton propre Wi-Fi : les invités scannent la télé pour se connecter, puis se connectent au jeu.',
  wifiName: 'Nom du Wi-Fi',
  wifiNameHint: 'Affiché dans le salon de la télé avec un QR code pour s’y connecter. Laisse vide pour ne rien afficher.',
  wifiNamePlaceholder: 'Maison Dupont',
  wifiPassword: 'Mot de passe du Wi-Fi',
  wifiPasswordHint: 'Tout le monde dans la salle le voit sur la télé. Laisse vide pour un réseau ouvert.',
  joinMessage: 'Message sur la télé',
  joinMessageHint: (length: number, max: number) => `Affiché sous l’adresse du jeu, après le Wi-Fi. ${length}/${max}`,
  joinMessagePlaceholder: 'Prends une assiette, puis choisis ton nom !',
  pickNameAtLogin: 'Choisir son nom à la connexion',
  pickNameAtLoginHint:
    'Après le nom de la salle, les invités se choisissent dans une liste de tous les noms, donc ils n’ont besoin que de la salle et de leur PIN. Quiconque connaît le nom de la salle peut voir la liste.',

  songs: {
    defaultMusic: {
      title: 'Chanson par défaut',
      blurb: 'Joue dans chaque jeu qui n’a pas sa propre chanson. Un jeu peut toujours choisir la sienne, ou couper la musique.',
      remove: 'Retirer la chanson par défaut',
    },
    podiumMusic: {
      title: 'Chanson du podium',
      blurb: 'Joue sur la télé pendant que le podium montre les gagnants. Sans chanson ici, le podium n’a pas de musique.',
      remove: 'Retirer la chanson du podium',
    },
    lobbyMusic: {
      title: 'Chanson du salon',
      blurb:
        'Joue sur la télé dans le salon et continue sur la présentation d’un jeu, en pause pendant la vidéo du jeu. Sans chanson ici, le salon est silencieux.',
      remove: 'Retirer la chanson du salon',
    },
    tourMusic: {
      title: 'Chanson de la visite',
      blurb: 'Joue sur la télé pendant qu’elle montre comment utiliser l’appli. Sans chanson ici, la visite est silencieuse.',
      remove: 'Retirer la chanson de la visite',
    },
  },

  themeTitle: 'Thème',
  themeBlurb: 'Change le fond, les couleurs et la mascotte sur tous les écrans, tout de suite.',
  themeThanksgiving: 'Thanksgiving',
  themeChristmas: 'Noël',
  themeCustom: 'Personnalisé',
  themeDescribe: 'Décris un thème personnalisé',
  themeDescribeHint: 'L’IA dessine une mascotte à partir de ça, et les couleurs viennent de la mascotte. Il s’active quand il est prêt.',
  themePlaceholder: 'Une nuit d’Halloween glaçante avec une citrouille vampire grincheuse',
  themeNeedsAi: 'Les thèmes personnalisés demandent une clé OpenAI dans le portail d’administration.',
  themeFailed: (reason: string) => `Le thème n’a pas fonctionné : ${reason}`,
  themeDrawing: 'Dessin de ton thème… environ une minute',
  themeRegenerate: 'Générer un nouveau thème personnalisé',
  themeGenerate: 'Générer un thème personnalisé',

  photosTitle: 'Photos de la fête',
  photosBlurb:
    'Des photos de la fête pour la télé. Le serveur garde une copie plus petite de chacune, à la taille de la télé, et supprime l’original en pleine taille.',
  photosFloat: 'Les faire flotter derrière le podium',
  photosFloatHint: 'Le podium sur la télé fait dériver ces photos en arrière-plan pendant qu’il montre les gagnants.',
  photosAddSome: 'Ajoute quelques photos pour les voir là.',
  photosFull: (max: number) => `C’est le maximum d’une salle (${max}). Supprime-en pour en ajouter d’autres.`,
  photosAdd: 'Ajouter des photos',
  photosUploading: (current: number, total: number) => `Envoi de ${current} sur ${total}…`,
  photosKeepAdding: 'Tu peux continuer à en ajouter pendant l’envoi.',
  photosPickMany: 'Choisis-en autant que tu veux, ou dépose-les ici.',
  photosSkipped: (max: number, skipped: number) =>
    plural(skipped, {
      one: `Une salle contient jusqu’à ${max} photos, donc # photo a été laissée de côté.`,
      other: `Une salle contient jusqu’à ${max} photos, donc # photos ont été laissées de côté.`,
    }),
  photosCount: (count: number, max: number) => `${count} photos sur ${max}`,
  photoFailure: (file: string, reason: string) => `${file} : ${reason}`,
  photoUploadFailed: 'échec de l’envoi',
  photoDelete: 'Supprimer la photo',
  photoDeleteTitle: 'Supprimer cette photo ?',

  resetTitle: 'Réinitialiser les scores',
  resetBlurb: 'Effacer les résultats d’un jeu retire ses points et le marque comme non terminé, pour que tu puisses le rejouer.',
  resetNone: 'Aucun jeu n’a encore de scores.',
  resetGameLabel: (game: string) => `Réinitialiser les scores de ${game}`,
  resetGameTitle: (game: string) => `Réinitialiser ${game} ?`,
  resetGameBody: 'Ses résultats et ses points sont retirés du classement, et il est marqué comme non terminé.',
  reset: 'Réinitialiser',
  resetScores: 'Réinitialiser les scores',
  resetAll: 'Réinitialiser tous les scores',
  resetAllTitle: 'Réinitialiser tous les scores ?',
  resetAllBody:
    'Les résultats et les points de tous les jeux sont effacés, et chaque jeu est marqué comme non terminé. Le classement repart de zéro. Cette action est irréversible.',
  typeToConfirm: (word: string) => `Tape ${word} pour confirmer`,
  resetEverything: 'Tout réinitialiser',
};
