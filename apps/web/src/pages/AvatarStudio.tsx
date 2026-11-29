import { REACTION_KEYS, REACTIONS, type Player, type Team } from '@playgiving/shared';
import { Camera, ImageUp, Palette, Sparkles } from 'lucide-react';
import { useState } from 'react';
import { useApi, useHealth } from '../api/queries.ts';
import { getI18n, useT } from '../i18n/index.ts';
import { Avatar } from '../ui/Avatar.tsx';
import { Button } from '../ui/Button.tsx';
import { cn } from '../ui/cn.ts';
import { ErrorNote, Field, TextInput } from '../ui/fields.tsx';
import { FileDrop } from '../ui/FileDrop.tsx';

/**
 * Photo in, cartoon out. Players open it for themselves from their phone; the host opens it for anyone
 * and also gets the style controls, which change every avatar at once.
 */
export function AvatarStudio({ player, team, host = false }: { player: Player; team: Team | undefined; host?: boolean }) {
  const t = useT();
  const health = useHealth();
  const uploadPhoto = useApi('uploadPlayerPhoto');
  const uploadAvatar = useApi('uploadPlayerAvatar');
  const generate = useApi('generatePlayerAvatar');
  const setStyle = useApi('setAvatarStyle');
  const [instructions, setInstructions] = useState('');
  const params = { id: player.id };
  const generating = player.avatarJob.status === 'generating' || generate.isPending;
  const aiOff = health.data?.ai.avatars === false;
  const blocked = aiOff
    ? host
      ? t.avatar.aiOffHost
      : t.avatar.aiOffPlayer
    : !player.photoUrl
      ? host
        ? t.avatar.needPhotoHost
        : t.avatar.needPhotoPlayer
      : null;

  return (
    <section className="flex flex-col gap-3">
      <div className="flex items-center justify-center gap-4">
        <figure className="flex flex-col items-center gap-1">
          <div className="flex size-24 items-center justify-center overflow-hidden rounded-2xl border-[3px] border-ink bg-oat">
            {player.photoUrl ? <img src={player.photoUrl} alt="" className="size-full object-cover" /> : <Camera className="size-8 text-ink-soft" />}
          </div>
          <figcaption className="text-sm font-semibold text-ink-soft">{t.avatar.photo}</figcaption>
        </figure>
        <Sparkles className={cn('size-7 text-pumpkin-deep', generating && 'animate-pulse-hot')} strokeWidth={2.75} />
        <figure className="flex flex-col items-center gap-1">
          <div className="relative">
            <Avatar player={{ ...player, photoUrl: null }} color={team?.color} size="6rem" />
            {generating && <span className="absolute inset-0 animate-shimmer rounded-full shimmer" />}
          </div>
          <figcaption className="text-sm font-semibold text-ink-soft">{generating ? t.avatar.drawing : t.avatar.avatar}</figcaption>
        </figure>
      </div>

      <FileDrop
        kind="photo"
        capture="user"
        label={player.photoUrl ? t.avatar.retakePhoto : t.avatar.takePhoto}
        hint={t.avatar.photoHint}
        icon={<Camera className="size-6" strokeWidth={2.75} />}
        busy={uploadPhoto.isPending}
        onFile={(file) => uploadPhoto.mutate({ params, body: file })}
      />
      {blocked === null && (
        <Field label={t.avatar.fixLabel} hint={t.avatar.fixHint}>
          <TextInput
            value={instructions}
            onChange={(e) => setInstructions(e.target.value)}
            placeholder={t.avatar.fixPlaceholder}
            maxLength={300}
            disabled={generating}
          />
        </Field>
      )}
      <Button
        variant="grape"
        block
        disabled={generating || blocked !== null}
        onClick={() => generate.mutate({ params, body: { instructions: instructions.trim() || undefined } })}
      >
        <Sparkles className="size-5" strokeWidth={2.75} />
        {generating ? t.avatar.drawingAvatar : player.avatarUrl ? t.avatar.redraw : t.avatar.generate}
      </Button>
      {blocked && <p className="rounded-2xl border-2 border-dashed border-ink/40 bg-paper px-3 py-2 text-sm font-semibold text-ink-soft">{blocked}</p>}
      {player.avatarJob.status === 'failed' && <ErrorNote error={new Error(t.avatar.failed(getI18n().stored(player.avatarJob.error)))} />}
      {player.avatarUrl && !generating && <ReactionFaces player={player} aiOff={aiOff} />}
      {host && !aiOff && player.avatarUrl && !generating && (
        <Button variant="plain" block disabled={setStyle.isPending} onClick={() => setStyle.mutate({ body: { playerId: player.id } })}>
          <Palette className="size-5" strokeWidth={2.75} />
          {setStyle.isSuccess ? t.avatar.everyoneCopiesStyle : t.avatar.useStyleForEveryone}
        </Button>
      )}
      <FileDrop
        kind="avatar"
        label={t.avatar.uploadFinished}
        hint={t.avatar.uploadFinishedHint}
        icon={<ImageUp className="size-6" strokeWidth={2.75} />}
        busy={uploadAvatar.isPending}
        onFile={(file) => uploadAvatar.mutate({ params, body: file })}
      />
      <ErrorNote error={uploadPhoto.error ?? uploadAvatar.error ?? generate.error ?? setStyle.error} />
    </section>
  );
}

/** The player's own face for every reaction. A new avatar redraws them all; this button fills in any that are missing. */
function ReactionFaces({ player, aiOff }: { player: Player; aiOff: boolean }) {
  const t = useT();
  const draw = useApi('generatePlayerReactions');
  const missing = REACTION_KEYS.filter((kind) => !player.reactionFaces[kind]).length;
  return (
    <div className="flex flex-col gap-2.5 rounded-2xl border-[3px] border-ink bg-paper p-3">
      <div className="flex items-baseline justify-between gap-2">
        <h3 className="text-xl">{t.avatar.reactionFaces}</h3>
        <span className="text-sm font-semibold text-ink-soft">{t.avatar.facesCount(REACTION_KEYS.length - missing, REACTION_KEYS.length)}</span>
      </div>
      <div className="grid grid-cols-5 gap-1.5 sm:grid-cols-9">
        {REACTION_KEYS.map((kind) => (
          <figure key={kind} className="flex flex-col items-center gap-0.5" title={t.reactions[kind].label}>
            {player.reactionFaces[kind] ? (
              <img
                src={player.reactionFaces[kind]}
                alt={t.reactions[kind].label}
                className="aspect-square w-full rounded-full border-2 border-ink object-cover"
              />
            ) : (
              <span className="flex aspect-square w-full items-center justify-center rounded-full border-2 border-dashed border-ink/40 text-2xl">
                {REACTIONS[kind].emoji}
              </span>
            )}
            <figcaption className="text-xs font-semibold text-ink-soft">{t.reactions[kind].label}</figcaption>
          </figure>
        ))}
      </div>
      {missing > 0 && !aiOff && (
        <Button variant="grape" size="sm" block disabled={draw.isPending || draw.isSuccess} onClick={() => draw.mutate({ params: { id: player.id } })}>
          <Sparkles className="size-4" strokeWidth={3} />
          {draw.isSuccess ? t.avatar.drawingFaces : t.avatar.drawMissing(missing)}
        </Button>
      )}
      <ErrorNote error={draw.error} />
    </div>
  );
}
