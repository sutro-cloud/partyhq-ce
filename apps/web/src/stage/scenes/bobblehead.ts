import type { ReactionMove } from '@playgiving/shared';
import { AnimatedSprite, Container, Graphics, Text } from 'pixi.js';
import { CREAM, INK, darken } from '../../lib/color.ts';
import type { HeadLook, SceneCharacter, SceneTeam } from './types.ts';

/** Rig units: the head is 100 wide and the feet sit at y = 0. */
const HEAD = 100;
const NECK_Y = -66;
/**
 * A cut-out bust includes the scarf, so it is drawn larger than a badge to keep the face big;
 * the bottom of the scarf (just above the canvas's outline margin) overlaps the body's top.
 */
const CUTOUT_SIZE = 125;
const CUTOUT_ANCHOR = 0.95;
const BADGE_ANCHOR = 0.86;
export const BODY_HEIGHT = 1.84;
export const TAG_HEIGHT = 0.36;
/** Below this head size a name tag is an unreadable smudge, so scenes hide it. */
export const MIN_TAG_HEAD_PX = 30;
const TAG_MAX_CHARS = 14;
const TAG_MAX_WIDTH = 104;

export type Pose = {
  /** Height off the ground, in rig units. */
  lift?: number;
  /** 1 is neutral; below squashes, above stretches. */
  squash?: number;
  lean?: number;
  /** Leg swing in radians, mirrored between the two legs. */
  stride?: number;
  /** Arm raise in radians: 0 hangs down, π points straight up. */
  armL?: number;
  armR?: number;
  tilt?: number;
  bob?: number;
};

export type TagPlacement = 'below' | 'above' | 'hidden';

export type Bobblehead = {
  view: Container;
  pose(pose: Pose): void;
  setHeadSize(px: number, tag?: TagPlacement): void;
  /** Acts out a player's reaction on top of whatever the scene is doing, with a speech bubble and, if given, their reaction face. */
  react(move: ReactionMove, words: string, face?: HeadLook): void;
  /** Advances a running reaction; the canvas calls it every frame, even while the scene is paused. */
  tickReaction(now: number): void;
};

const REACTION_MS = 2800;
/** Bubbles stay at least this many screen pixels tall per rig unit, so tiny characters still read. */
const BUBBLE_MIN_HEAD_PX = 70;

function limb(width: number, length: number, fill: string, tipRadius: number, tipFill: string): Graphics {
  return new Graphics()
    .roundRect(-width / 2, -4, width, length, width / 2)
    .fill(fill)
    .stroke({ color: INK, width: 4 })
    .ellipse(0, length - 4, tipRadius * 1.25, tipRadius)
    .fill(tipFill)
    .stroke({ color: INK, width: 3.5 });
}

export function createBobblehead(character: SceneCharacter, team: SceneTeam): Bobblehead {
  const puppet = buildBobblehead(character, team);
  character.puppets.add(puppet);
  return puppet;
}

function buildBobblehead(character: SceneCharacter, team: SceneTeam): Bobblehead {
  const view = new Container();
  const shadow = new Graphics().ellipse(0, 0, 40, 11).fill({ color: INK, alpha: 0.26 });
  const rig = new Container();

  const shade = darken(team.color, 0.22);
  const legL = limb(17, 28, shade, 8, INK);
  const legR = limb(17, 28, shade, 8, INK);
  legL.position.set(-14, -26);
  legR.position.set(14, -26);

  const armL = limb(14, 40, team.color, 7, CREAM);
  const armR = limb(14, 40, team.color, 7, CREAM);
  armL.position.set(-28, -60);
  armR.position.set(28, -60);

  const body = new Graphics()
    .roundRect(-31, -76, 62, 56, 21)
    .fill(team.color)
    .stroke({ color: INK, width: 5 })
    .ellipse(-11, -44, 10, 7)
    .fill({ color: 0xffffff, alpha: 0.35 });

  const head = new AnimatedSprite(character.head.frames);
  head.position.set(0, NECK_Y);
  rig.addChild(legL, legR, armL, armR, body, head);

  /** Every head sits in front of the body, so a face is never hidden; a cut-out's scarf covers the body's top edge. */
  function wear(look: HeadLook, startFrame: number) {
    head.textures = look.frames;
    head.anchor.set(0.5, look.cutout ? CUTOUT_ANCHOR : BADGE_ANCHOR);
    head.width = head.height = look.cutout ? CUTOUT_SIZE : HEAD;
    if (look.frames.length > 1) head.gotoAndPlay(startFrame % look.frames.length);
    else head.gotoAndStop(0);
  }
  wear(character.head, Math.floor(Math.random() * character.head.frames.length));

  const tag = new Container();
  const label = new Text({
    text: character.name.length > TAG_MAX_CHARS ? `${character.name.slice(0, TAG_MAX_CHARS - 1)}…` : character.name,
    style: { fontFamily: 'Fredoka Variable', fontWeight: '700', fontSize: 23, fill: INK },
    resolution: 2,
  });
  label.anchor.set(0.5);
  // Long names shrink to stay inside the character's own footprint instead of covering a neighbor.
  label.scale.set(Math.min(1, TAG_MAX_WIDTH / label.width));
  const plate = new Graphics()
    .roundRect(-label.width / 2 - 10, -15, label.width + 20, 30, 15)
    .fill(CREAM)
    .stroke({ color: INK, width: 3.5 });
  tag.addChild(plate, label);

  const bubble = new Container();
  bubble.visible = false;
  bubble.y = -(BODY_HEIGHT * HEAD + 50);

  view.addChild(shadow, rig, tag, bubble);

  let headPx = HEAD;
  let reaction: { move: ReactionMove; startedAt: number } | null = null;
  const base = { y: 0, rotation: 0, scaleX: 1, armL: 0.25, armR: 0.25, tilt: 0 };

  function drawBubble(words: string) {
    bubble.removeChildren().forEach((child) => child.destroy());
    const text = new Text({ text: words, style: { fontFamily: 'Fredoka Variable', fontWeight: '700', fontSize: 30, fill: INK }, resolution: 2 });
    text.anchor.set(0.5);
    const w = text.width + 32;
    const h = text.height + 18;
    const shape = new Graphics()
      .roundRect(-w / 2, -h / 2, w, h, h / 2)
      .fill(CREAM)
      .stroke({ color: INK, width: 4 })
      .poly([-12, h / 2 - 2, 12, h / 2 - 2, 0, h / 2 + 16])
      .fill(CREAM)
      .stroke({ color: INK, width: 4 });
    bubble.addChild(shape, text);
  }

  return {
    view,
    react(move, words, face) {
      drawBubble(words);
      if (face) wear(face, 0);
      // Draw over the neighbors for the length of the reaction, so the bubble is never hidden.
      view.parent?.addChild(view);
      reaction = { move, startedAt: performance.now() };
      bubble.visible = true;
    },
    tickReaction(now) {
      if (!reaction) return;
      const t = (now - reaction.startedAt) / REACTION_MS;
      if (t >= 1) {
        reaction = null;
        bubble.visible = false;
        if (head.textures !== character.head.frames) wear(character.head, 0);
        rig.y = base.y;
        rig.rotation = base.rotation;
        rig.scale.x = base.scaleX;
        armL.rotation = base.armL;
        armR.rotation = -base.armR;
        head.rotation = base.tilt;
        return;
      }
      const ease = Math.sin(Math.min(1, t * 1.15) * Math.PI);
      let { y, rotation, scaleX, armL: left, armR: right, tilt } = base;
      switch (reaction.move) {
        case 'hop':
          y -= Math.abs(Math.sin(t * Math.PI * 4)) * 80 * ease;
          left = right = 2.7;
          break;
        case 'spin':
          scaleX *= Math.cos(t * Math.PI * 6);
          y -= 18 * ease;
          break;
        case 'shake':
          rotation += Math.sin(t * Math.PI * 22) * 0.22 * ease;
          tilt += Math.sin(t * Math.PI * 30) * 0.35 * ease;
          left = right = 1.4 + Math.sin(t * Math.PI * 22) * 0.6;
          break;
        case 'droop':
          y += 8 * ease;
          left = right = -0.12;
          tilt += 0.3 * ease;
          rotation += Math.sin(t * Math.PI * 14) * 0.05 * ease;
          break;
        case 'dance':
          rotation += Math.sin(t * Math.PI * 8) * 0.3 * ease;
          y -= Math.abs(Math.sin(t * Math.PI * 8)) * 26 * ease;
          left = 2.4 + Math.sin(t * Math.PI * 8) * 0.7;
          right = 2.4 - Math.sin(t * Math.PI * 8) * 0.7;
          break;
      }
      rig.y = y;
      rig.rotation = rotation;
      rig.scale.x = scaleX;
      armL.rotation = left;
      armR.rotation = -right;
      head.rotation = tilt;
      const pop = Math.min(1, t * 8);
      bubble.scale.set(Math.max(1, BUBBLE_MIN_HEAD_PX / headPx) * (0.6 + 0.4 * pop));
      bubble.alpha = t > 0.85 ? (1 - t) / 0.15 : 1;
    },
    pose({ lift = 0, squash = 1, lean = 0, stride = 0, armL: raiseL = 0.25, armR: raiseR = 0.25, tilt = 0, bob = 0 }) {
      rig.y = -lift;
      rig.scale.set(1 + (1 - squash) * 0.55, squash);
      rig.rotation = lean;
      legL.rotation = stride;
      legR.rotation = -stride;
      armL.rotation = raiseL;
      armR.rotation = -raiseR;
      head.rotation = tilt;
      Object.assign(base, { y: rig.y, rotation: lean, scaleX: rig.scale.x, armL: raiseL, armR: raiseR, tilt });
      head.y = NECK_Y - bob;
      const air = Math.min(1, lift / 140);
      shadow.scale.set(1 - air * 0.45);
      shadow.alpha = 1 - air * 0.5;
    },
    setHeadSize(px, placement = px >= MIN_TAG_HEAD_PX ? 'below' : 'hidden') {
      headPx = px;
      view.scale.set(px / HEAD);
      tag.visible = placement !== 'hidden';
      tag.y = placement === 'above' ? -(BODY_HEIGHT * HEAD + 20) : 24;
    },
  };
}
