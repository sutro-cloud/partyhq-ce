import { REACTIONS, type LiveClock, type SceneKey } from '@playgiving/shared';
import { Application } from 'pixi.js';
import { useEffect, useRef, useState } from 'react';
import { onReaction } from '../api/live.ts';
import { useT } from '../i18n/index.ts';
import { cn } from '../ui/cn.ts';
import { castKey, type CastTeam } from './cast.ts';
import { bakeHead } from './heads.ts';
import { buildCast, toHeadLook } from './scenes/cast.ts';
import { scenes } from './scenes/index.ts';

const MAX_FRAME_MS = 100;

/**
 * Scenes lay out for a screen up to this size; a bigger one (a 4K TV) draws the same picture scaled up.
 * Scenes size their lines, name tags and largest heads in pixels, which would otherwise shrink on it.
 */
const DESIGN_W = 1920;
const DESIGN_H = 1080;

export default function SceneCanvas({
  scene,
  cast,
  getClock,
  className,
}: {
  scene: SceneKey;
  cast: CastTeam[];
  getClock: () => LiveClock;
  className?: string;
}) {
  const hostRef = useRef<HTMLDivElement>(null);
  const clockRef = useRef(getClock);
  const castRef = useRef(cast);
  const t = useT();
  const reactionsRef = useRef(t.reactions);
  const [failed, setFailed] = useState(false);
  const key = castKey(cast);

  useEffect(() => {
    clockRef.current = getClock;
    castRef.current = cast;
    reactionsRef.current = t.reactions;
  });

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    let disposed = false;
    let teardown = () => {};
    const app = new Application();

    Promise.all([
      app.init({
        resizeTo: host,
        backgroundAlpha: 0,
        antialias: true,
        autoDensity: true,
        resolution: window.devicePixelRatio || 1,
        preference: 'webgl',
      }),
      buildCast(castRef.current),
    ]).then(
      ([, built]) => {
        const release = () => {
          built.destroy();
          app.destroy({ removeView: true }, { children: true });
        };
        // StrictMode (and fast phase changes) can unmount before init resolves; the app is only safe to destroy now.
        if (disposed) return release();

        host.appendChild(app.canvas);
        const active = scenes[scene]({ app, stage: app.stage, teams: built.teams, getClock: () => clockRef.current() });
        const characters = new Map(built.teams.flatMap((team) => team.characters.map((c) => [c.id, c] as const)));
        // Reaction faces load on first use: baking every face of every player up front would take seconds and hundreds of MB.
        const faces = new Map<string, Promise<ReturnType<typeof toHeadLook> | undefined>>();
        const faceFor = (playerId: string, url: string) => {
          if (!faces.has(url)) {
            const team = castRef.current.find((t) => t.members.some((m) => m.id === playerId));
            const name = team?.members.find((m) => m.id === playerId)?.name ?? '';
            faces.set(
              url,
              bakeHead(url, name, team?.color ?? '#f3e2c3').then(toHeadLook, () => undefined),
            );
          }
          return faces.get(url)!;
        };
        const stopReactions = onReaction(async (reaction) => {
          const info = REACTIONS[reaction.kind];
          const character = characters.get(reaction.playerId);
          if (!character) return;
          const url = castRef.current.flatMap((t) => t.members).find((m) => m.id === reaction.playerId)?.reactionFaces[reaction.kind];
          const face = url ? await faceFor(reaction.playerId, url) : undefined;
          if (disposed) return;
          character.puppets.forEach((puppet) => puppet.react(info.move, `${info.emoji} ${reaction.text ?? reactionsRef.current[reaction.kind].line}`, face));
        });
        const tick = () => {
          const scale = Math.max(1, Math.min(app.screen.width / DESIGN_W, app.screen.height / DESIGN_H));
          app.stage.scale.set(scale);
          active.update({
            width: app.screen.width / scale,
            height: app.screen.height / scale,
            dt: Math.min(app.ticker.deltaMS, MAX_FRAME_MS) / 1000,
          });
          const now = performance.now();
          for (const character of characters.values()) character.puppets.forEach((puppet) => puppet.tickReaction(now));
        };
        app.ticker.add(tick);
        // Pixi only re-measures on window resize; the stage box also changes size on its own.
        const observer = new ResizeObserver(() => app.queueResize());
        observer.observe(host);
        teardown = () => {
          stopReactions();
          faces.forEach((face) => void face.then((look) => look?.destroy()));
          observer.disconnect();
          app.ticker.remove(tick);
          active.destroy();
          release();
        };
      },
      (error: unknown) => {
        console.error('Could not start the scene renderer', error);
        if (!disposed) setFailed(true);
      },
    );

    return () => {
      disposed = true;
      teardown();
    };
  }, [scene, key]);

  return (
    <div ref={hostRef} className={cn('relative overflow-hidden [&>canvas]:absolute [&>canvas]:inset-0 [&>canvas]:block', className)}>
      {failed && (
        <p className="absolute inset-0 flex items-center justify-center p-6 text-center font-display text-2xl text-cream ink-outline">{t.stage.noAnimation}</p>
      )}
    </div>
  );
}
