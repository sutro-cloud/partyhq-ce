import type { SceneKey } from '@playgiving/shared';

export const scenes: Record<SceneKey, { label: string; blurb: string }> = {
  race: { label: 'Truthahn-Trab', blurb: 'Alle sprinten zur Ziellinie.' },
  hop: { label: 'Hüpfburg', blurb: 'Hüpfen ohne Ende.' },
  toss: { label: 'Kuchenwurf', blurb: 'Kuchen fliegen aufs Ziel.' },
  think: { label: 'Denkknacker', blurb: 'Denkermützen auf für Quiz, Scharade und Rätsel.' },
  relay: { label: 'Staffellauf', blurb: 'Einer nach dem anderen trägt die Ware und schlägt den nächsten ab.' },
  balance: { label: 'Ruhige Hand', blurb: 'Paare lotsen einen wackeligen Ball an einer Schnur zum Becher.' },
  blow: { label: 'Pusten', blurb: 'Dicke Backen, kräftige Böen und Zettel, die davonflattern.' },
  dance: { label: 'Tanzfläche', blurb: 'Discolicht und Gewackel, während Haftnotizen davonfliegen.' },
  flip: { label: 'Flip-Fieber', blurb: 'Becher und Flaschen wirbeln durch die Luft und landen im Stand.' },
  build: { label: 'Turmbau', blurb: 'Becher und Bausteine stapeln sich zu einem wackeligen Turm.' },
  spotlight: { label: 'Scheinwerfer', blurb: 'Einer auf der Bühne, das Team jubelt, buht und gibt Tipps.' },
};
