import type { Catalog } from '../en/index.ts';

/** The host's Teams page: columns, drag and drop, and the team form. */
export const teams: Catalog['teams'] = {
  searchLabel: 'Buscar equipos',
  searchPlaceholder: 'Busca equipos por nombre',
  noMatch: 'Ningún equipo se llama así.',
  dragOff: 'Borra la búsqueda para arrastrar jugadores entre equipos.',
  needMoreTeams: (players: number, teams: number, max: number) =>
    `Para mezclar a ${players} jugadores hacen falta al menos ${teams} equipos: cada equipo admite hasta ${max}.`,
  shuffleConfirm: {
    title: '¿Mezclar los equipos?',
    body: 'Cada jugador pasa a un equipo al azar, manteniendo los equipos parejos. Los equipos actuales se pierden.',
    confirm: 'Mezclar',
  },
  title: 'Equipos',
  addTeam: 'Equipo',
  shuffle: 'Repartir parejo',
  emptyTitle: 'Aún no hay equipos',
  emptyBody: 'Crea un par de equipos y luego arrastra a los jugadores o reparte al azar.',
  unassigned: 'Sin asignar',
  dropHere: 'Suelta aquí a los jugadores',
  noTeam: 'Sin equipo',
  moveToTeam: (player: string) => `Mover a ${player} a un equipo`,
  editTeam: (team: string) => `Editar ${team}`,
  editSheetTitle: 'Editar equipo',
  newSheetTitle: 'Nuevo equipo',
  /** Shown in the preview banner until a name is typed. */
  nameFallback: 'Nombre del equipo',
  teamName: 'Nombre del equipo',
  teamNamePlaceholder: 'Tren de la salsa',
  color: 'Color',
  /** Screen readers: one color swatch, named by its hex value. */
  colorSwatch: (hex: string) => `Color ${hex}`,
  mascot: 'Mascota',
  customMascot: 'Emoji de mascota personalizado',
  saveTeam: 'Guardar equipo',
  createTeam: 'Crear equipo',
  deleteTeam: 'Eliminar equipo',
};
