import type { Catalog } from '../en/index.ts';

export const home: Catalog['home'] = {
  live: 'लाइव',
  offline: 'ऑफ़लाइन',
  reconnecting: 'दोबारा जुड़ रहा है',
  editCharacter: 'अपना किरदार बदलें',
  characterTitle: 'आपका किरदार',
  makeCharacter: 'अपना किरदार बनाएँ',
  noTeamYet: 'अभी कोई टीम नहीं',
  knockedOut: (game) => `आप ${game} से बाहर हो गए`,
  playingNow: (game) => `${game} में आपकी बारी है!`,
  sittingOut: (game) => `आप ${game} में नहीं खेल रहे`,
  standing: (place, points) => `${place} · ${points}`,
  standings: 'स्थिति',
  noTeamsTitle: 'अभी कोई टीम नहीं',
  noTeamsBody: 'होस्ट अभी टीमें चुन रहा है।',
  happeningNow: 'अभी चल रहा है',
  myTeam: 'मेरी टीम',
  mySettings: 'मेरी सेटिंग्स',
  you: 'आप',
};
