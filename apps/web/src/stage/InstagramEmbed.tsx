import { useT } from '../i18n/index.ts';
import { cn } from '../ui/cn.ts';

/**
 * Instagram's own embed player for a post or reel. Reels are portrait, so the frame is too, and it
 * centres itself in whatever box it is given. Instagram offers no way to drive this player from
 * outside, so it plays when someone clicks it on the screen showing it.
 */
export function InstagramEmbed({ instagramId, className }: { instagramId: string; className?: string }) {
  const t = useT();
  return (
    <div className={cn('flex items-center justify-center', className)}>
      <iframe
        className="aspect-[9/16] h-full max-h-full max-w-full rounded-[inherit] bg-white"
        src={`https://www.instagram.com/p/${encodeURIComponent(instagramId)}/embed/`}
        title={t.stage.howToPlay}
        allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
        allowFullScreen
        scrolling="no"
      />
    </div>
  );
}
