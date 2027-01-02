import { useState } from "react";
import { TrailerVideo } from "./TrailerVideo";

interface BackdropMediaProps {
  imageUrl?: string;
  trailerKeys?: string[];
  playing: boolean;
  muted: boolean;
  onSoundBlockedChange: (blocked: boolean) => void;
  onImageSettled?: () => void;
}

const ARTWORK_CLASS = "absolute inset-0 h-full w-full object-cover object-[center_25%]";

/** Shows a light version first and sharpens it on screens large enough to tell. */
function Artwork({ url, onSettled }: { url: string; onSettled?: () => void }) {
  const [settled, setSettled] = useState(false);
  const [sharp, setSharp] = useState(false);
  const lightUrl = url.replace("/t/p/original/", "/t/p/w1280/");
  const sharpen = lightUrl !== url && window.innerWidth * window.devicePixelRatio > 1600;
  const settle = () => {
    setSettled(true);
    onSettled?.();
  };

  return (
    <>
      <img
        src={lightUrl}
        alt=""
        fetchPriority="high"
        className={ARTWORK_CLASS}
        onLoad={settle}
        onError={settle}
      />
      {settled && sharpen ? (
        <img
          src={url}
          alt=""
          fetchPriority="low"
          className={`${ARTWORK_CLASS} transition-opacity duration-500 ${sharp ? "opacity-100" : "opacity-0"}`}
          onLoad={() => setSharp(true)}
        />
      ) : null}
    </>
  );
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
      {imageUrl ? <Artwork key={imageUrl} url={imageUrl} onSettled={onImageSettled} /> : null}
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
