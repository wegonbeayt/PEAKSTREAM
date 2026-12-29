import { TrailerVideo } from "./TrailerVideo";

interface BackdropMediaProps {
  imageUrl?: string;
  trailerKeys?: string[];
  playing: boolean;
  muted: boolean;
  onSoundBlockedChange: (blocked: boolean) => void;
  onImageSettled?: () => void;
}

/** Full-bleed artwork that an ambient trailer can play over. */
export function BackdropMedia({
  imageUrl,
  trailerKeys = [],
  playing,
  muted,
  onSoundBlockedChange,
  onImageSettled
}: BackdropMediaProps) {
  return (
    <>
      {imageUrl ? (
        <img
          key={imageUrl}
          src={imageUrl}
          alt=""
          className="absolute inset-0 h-full w-full object-cover object-[center_25%]"
          onLoad={onImageSettled}
          onError={onImageSettled}
        />
      ) : null}
      {playing && trailerKeys.length > 0 ? (
        <TrailerVideo
          key={trailerKeys[0]}
          videoKeys={trailerKeys}
          muted={muted}
          onSoundBlockedChange={onSoundBlockedChange}
        />
      ) : null}
    </>
  );
}
