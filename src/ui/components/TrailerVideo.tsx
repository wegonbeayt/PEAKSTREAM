import { useEffect, useRef, useState } from "react";

const PLAYER_ORIGIN = "https://www.youtube.com";
const PLAYING = 1;
const PAUSED = 2;
/** YouTube shows a pause icon in the centre for almost this long after every start. */
const PAUSE_ICON_MS = 4200;
/** A pause this soon after turning the sound on means the browser refused it. */
const SOUND_REFUSED_MS = 2000;
const MAX_SOUND_ATTEMPTS = 4;
const LOOP_BEFORE_END_SECONDS = 1.5;
const VIDEO_RATIO = 16 / 9;
/** Cinema trailers have black bars above and below a 2.39:1 picture inside the 16:9 video. */
const PICTURE_HEIGHT = VIDEO_RATIO / 2.4;

interface PlayerMessage {
  event?: string;
  info?: { playerState?: number; currentTime?: number; duration?: number } | number | null;
}

function readMessage(data: unknown): PlayerMessage | null {
  if (typeof data !== "string") return null;
  try {
    const value: unknown = JSON.parse(data);
    return typeof value === "object" ? (value as PlayerMessage | null) : null;
  } catch {
    return null;
  }
}

/**
 * Ambient YouTube trailer without visible player controls. The sound starts first and the picture
 * appears once YouTube's pause icon is gone. It moves on to the next key when a video cannot be
 * embedded. Browsers refuse sound before the visitor has clicked or typed, so a refused trailer
 * plays silently and turns its sound on at the next one.
 */
export function TrailerVideo({
  videoKeys,
  muted,
  onSoundBlockedChange
}: {
  videoKeys: string[];
  muted: boolean;
  onSoundBlockedChange: (blocked: boolean) => void;
}) {
  const areaRef = useRef<HTMLDivElement>(null);
  const frameRef = useRef<HTMLIFrameElement>(null);
  const [attempt, setAttempt] = useState(0);
  const [visible, setVisible] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [soundBlocked, setSoundBlocked] = useState(false);
  const soundRef = useRef({ requestedAt: -SOUND_REFUSED_MS, attempts: 0 });
  const [area, setArea] = useState({ width: 0, height: 0 });
  const videoKey = videoKeys[attempt];

  const send = (message: Record<string, unknown>) =>
    frameRef.current?.contentWindow?.postMessage(
      JSON.stringify({ id: "trailer", channel: "widget", ...message }),
      PLAYER_ORIGIN
    );
  const command = (func: string, args: unknown[] = []) => send({ event: "command", func, args });

  useEffect(() => {
    const element = areaRef.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => {
      if (entry) setArea({ width: entry.contentRect.width, height: entry.contentRect.height });
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    let connected = false;
    let duration = 0;
    let revealTimer: number | undefined;

    const hide = () => {
      window.clearTimeout(revealTimer);
      setVisible(false);
    };

    const handleMessage = (event: MessageEvent) => {
      if (event.origin !== PLAYER_ORIGIN || event.source !== frameRef.current?.contentWindow)
        return;
      const message = readMessage(event.data);
      if (!message) return;
      if (!connected) {
        connected = true;
        command("addEventListener", ["onError"]);
      }
      if (message.event === "onError") {
        hide();
        setPlaying(false);
        setAttempt((value) => value + 1);
        return;
      }
      if (typeof message.info !== "object" || !message.info) return;
      const { playerState, currentTime } = message.info;
      duration = message.info.duration ?? duration;
      if (
        playerState === PAUSED &&
        performance.now() - soundRef.current.requestedAt < SOUND_REFUSED_MS
      ) {
        hide();
        command("mute");
        command("playVideo");
        setSoundBlocked(true);
        return;
      }
      if (playerState !== undefined) hide();
      if (playerState === PLAYING) {
        setPlaying(true);
        revealTimer = window.setTimeout(() => setVisible(true), PAUSE_ICON_MS);
      }
      if (duration > 0 && currentTime && duration - currentTime < LOOP_BEFORE_END_SECONDS) {
        hide();
        command("seekTo", [0, true]);
      }
    };

    window.addEventListener("message", handleMessage);
    const connectTimer = window.setInterval(() => {
      if (connected) window.clearInterval(connectTimer);
      else send({ event: "listening" });
    }, 250);
    return () => {
      window.removeEventListener("message", handleMessage);
      window.clearInterval(connectTimer);
      window.clearTimeout(revealTimer);
    };
  }, [videoKey]);

  useEffect(() => {
    if (!playing) return;
    if (muted) {
      command("mute");
      return;
    }
    const turnSoundOn = () => {
      soundRef.current.requestedAt = performance.now();
      soundRef.current.attempts += 1;
      command("unMute");
    };
    if (!soundBlocked) {
      turnSoundOn();
      return;
    }
    if (soundRef.current.attempts >= MAX_SOUND_ATTEMPTS) return;
    const retry = () => setSoundBlocked(false);
    window.addEventListener("click", retry);
    window.addEventListener("keydown", retry);
    return () => {
      window.removeEventListener("click", retry);
      window.removeEventListener("keydown", retry);
    };
  }, [muted, playing, soundBlocked]);

  useEffect(() => {
    onSoundBlockedChange(soundBlocked);
  }, [onSoundBlockedChange, soundBlocked]);

  // YouTube picks the stream quality from the player size, so the player is laid out at full HD
  // (HD on phones) and scaled to cover the area.
  const width = area.width < 768 ? 1280 : 1920;
  const height = width / VIDEO_RATIO;
  // Covering the area with the picture alone crops the black bars. YouTube's title and control bar
  // sit in the same strips, so they are never seen.
  const scale = Math.max(area.width / width, area.height / (height * PICTURE_HEIGHT));

  return (
    <div ref={areaRef} className="pointer-events-none absolute inset-0 overflow-hidden">
      {videoKey && area.width > 0 ? (
        <iframe
          key={videoKey}
          ref={frameRef}
          className={`absolute top-1/2 left-1/2 max-w-none border-0 ${visible ? "opacity-100 transition-opacity duration-700" : "opacity-0"}`}
          style={{
            width,
            height,
            transform: `translate(-50%, -50%) scale(${scale})`
          }}
          src={`${PLAYER_ORIGIN}/embed/${videoKey}?${new URLSearchParams({
            autoplay: "1",
            mute: "1",
            controls: "1",
            disablekb: "1",
            fs: "0",
            iv_load_policy: "3",
            rel: "0",
            playsinline: "1",
            enablejsapi: "1",
            origin: window.location.origin
          })}`}
          allow="autoplay"
          tabIndex={-1}
          title="Trailer"
        />
      ) : null}
    </div>
  );
}
