import { useCallback, useEffect, useRef } from "react";
import type { StreamSource } from "@fishy/providers/streaming";
import { recordServerFailure, recordServerPlay } from "@/shared/storage/serverHistoryStorage";

const CONFIRMED_PLAY_SECONDS = 5;
const SILENT_PLAY_MS = 3 * 60 * 1000;
const GIVE_UP_MS = 10 * 1000;

/** Remembers which servers play for this viewer, so they can be offered first. */
export function useServerHistory(source: StreamSource | undefined) {
  const attemptRef = useRef<{ openedAt: number; firstTime?: number; played: boolean }>({
    openedAt: 0,
    played: false
  });
  const key = source?.key;

  const markPlayed = useCallback(() => {
    if (!key || attemptRef.current.played) return;
    attemptRef.current.played = true;
    recordServerPlay(key);
  }, [key]);

  useEffect(() => {
    attemptRef.current = { openedAt: Date.now(), played: false };
    // Some servers never report playback. Staying on one this long counts as watching.
    const timeout = window.setTimeout(markPlayed, SILENT_PLAY_MS);
    return () => window.clearTimeout(timeout);
  }, [markPlayed, source?.url]);

  const reportTime = useCallback(
    (currentTime: number) => {
      const attempt = attemptRef.current;
      attempt.firstTime ??= currentTime;
      if (currentTime - attempt.firstTime >= CONFIRMED_PLAY_SECONDS) markPlayed();
    },
    [markPlayed]
  );

  const reportFailure = useCallback(() => {
    if (key && !attemptRef.current.played) recordServerFailure(key);
  }, [key]);

  /** The viewer picked another server. Quick browsing between servers is not a failure. */
  const reportSwitch = useCallback(() => {
    if (Date.now() - attemptRef.current.openedAt >= GIVE_UP_MS) reportFailure();
  }, [reportFailure]);

  return { reportTime, reportFailure, reportSwitch };
}
