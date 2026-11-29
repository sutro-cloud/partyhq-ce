// Copies PartyHQ's mark (apps/web/src/assets/party-hq.svg, the one source) into apps/web/public as the SVG favicon,
// and renders the home screen icons from it. Run `just render-icons` after changing the mark.
import { copyFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

// sharp is the game server's dependency; borrowing it keeps the root free of image tooling.
const sharp = createRequire(new URL('../apps/server/package.json', import.meta.url))('sharp');
const mark = fileURLToPath(new URL('../apps/web/src/assets/party-hq.svg', import.meta.url));
const out = (file) => fileURLToPath(new URL(`../apps/web/public/${file}`, import.meta.url));
// PARTY_HQ_HOME_SCREEN's colour in packages/shared/src/theme.ts: the top of the brand's sky.
const SKY = '#1c6fcf';

const draw = (size) =>
  sharp(mark, { density: Math.ceil((72 * size) / 128) * 2 })
    .resize(size, size)
    .png()
    .toBuffer();
// The mark centred on the sky, taking `share` of the square. A maskable icon keeps it inside the middle 80% safe zone.
const onSky = async (size, share) =>
  sharp({ create: { width: size, height: size, channels: 4, background: SKY } })
    .composite([{ input: await draw(Math.round(size * share)), gravity: 'center' }])
    .png()
    .toBuffer();

copyFileSync(mark, out('party-hq.svg'));
for (const [file, image] of [
  ['icons/party-hq-180.png', onSky(180, 0.84)],
  ['icons/party-hq-512.png', draw(512)],
  ['icons/party-hq-maskable-512.png', onSky(512, 0.66)],
]) {
  await sharp(await image)
    .png({ compressionLevel: 9 })
    .toFile(out(file));
}
console.log('Wrote apps/web/public/party-hq.svg and the party-hq home screen icons');
