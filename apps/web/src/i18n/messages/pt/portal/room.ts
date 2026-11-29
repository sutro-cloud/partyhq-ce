import type { PortalCatalog as Catalog } from '../../en/portal/index.ts';

export const room: Catalog['room'] = {
  startParty: 'Começar a festa',
  openWithHost:
    'Cada botão abre uma nova aba conectada como {host}. Em outro aparelho, abra {url} e entre com a sala {room}, o usuário {username} e o seu PIN.',
  openWithoutHost: 'Cada botão abre uma nova aba conectada como anfitrião. Em outro aparelho, abra {url} e entre com a sala {room} e o seu PIN.',
  guestsOpen: 'Os convidados abrem {url} e digitam a sala {room}.',
  copyInvite: 'Copiar convite',
  copied: 'Copiado!',
  invite: (url, room) => `Entre na festa em ${url}: sala ${room}`,
  renameHint: 'Os convidados digitam isto para entrar. Renomear não desconecta ninguém, mas avise o novo nome.',
  newPin: 'Novo PIN do anfitrião',
  newPinHint: 'Trocar o PIN desconecta o anfitrião em todos os celulares e TVs.',
  pinPlaceholder: 'De 4 a 6 dígitos',
  pinChanged: 'PIN trocado.',
  deleteTitle: 'Excluir esta sala',
  deleteBody: 'Os jogadores, equipes, jogos, placar, fotos e avatares dela somem para sempre, e todo mundo nela é desconectado.',
  deleteRoom: 'Excluir sala',
  confirmDelete: (name) => `Excluir ${name}?`,
  cannotUndo: 'Não dá para desfazer.',
};
