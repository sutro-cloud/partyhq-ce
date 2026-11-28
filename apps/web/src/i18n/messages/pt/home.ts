import type { Catalog } from '../en/index.ts';

export const home: Catalog['home'] = {
  live: 'Ao vivo',
  offline: 'Sem conexão',
  reconnecting: 'Reconectando',
  editCharacter: 'Editar seu personagem',
  characterTitle: 'Seu personagem',
  makeCharacter: 'Crie seu personagem',
  noTeamYet: 'Ainda sem equipe',
  knockedOut: (game) => `Você saiu de ${game}`,
  playingNow: (game) => `Sua vez em ${game}!`,
  sittingOut: (game) => `Fora de ${game}`,
  standing: (place, points) => `${place} lugar · ${points}`,
  standings: 'Classificação',
  noTeamsTitle: 'Ainda sem equipes',
  noTeamsBody: 'O anfitrião ainda está escolhendo as equipes.',
  happeningNow: 'Rolando agora',
  myTeam: 'Minha equipe',
  mySettings: 'Minhas configurações',
  you: 'Você',
};
