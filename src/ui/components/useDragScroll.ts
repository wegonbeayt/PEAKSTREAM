import { useRef, type DragEvent, type MouseEvent, type PointerEvent } from "react";

const DRAG_THRESHOLD_PX = 6;
/** Holding still this long before letting go means the rail should stay put. */
const REST_MS = 80;
/** Time for a glide to lose about two thirds of its speed. */
const GLIDE_MS = 325;
const GLIDE_END_SPEED = 0.02;

/** Carries the rail on at the speed it was let go, slowing down until it rests. */
function startGlide(rail: HTMLElement, releaseSpeed: number, onEnd: () => void) {
  const interrupt = new AbortController();
  const options = { signal: interrupt.signal, passive: true };
  let speed = releaseSpeed;
  let position = rail.scrollLeft;
  let last = performance.now();

  const stop = () => {
    interrupt.abort();
    onEnd();
  };
  const step = (now: number) => {
    if (interrupt.signal.aborted) return;
    const elapsed = Math.max(0, now - last);
    last = now;
    position += speed * elapsed;
    speed *= Math.exp(-elapsed / GLIDE_MS);
    rail.scrollLeft = position;
    const blocked = Math.abs(rail.scrollLeft - position) > 1;
    if (blocked || Math.abs(speed) < GLIDE_END_SPEED) stop();
    else requestAnimationFrame(step);
  };

  window.addEventListener("pointerdown", stop, options);
  window.addEventListener("wheel", stop, options);
  window.addEventListener("keydown", stop, options);
  requestAnimationFrame(step);
}

/**
 * Lets a mouse pull a horizontal rail sideways. Touch and trackpads already scroll natively.
 * With `glide`, the rail keeps moving after it is let go.
 */
export function useDragScroll({ glide = false } = {}) {
  const drag = useRef<{
    startX: number;
    startLeft: number;
    moved: boolean;
    /** The press stopped a glide, so it must not open the card under it. */
    caughtGlide: boolean;
    lastX: number;
    lastTime: number;
    speed: number;
  } | null>(null);
  const gliding = useRef(false);
  const suppressClick = useRef(false);

  const endDrag = (event: PointerEvent<HTMLDivElement>) => {
    if (!drag.current) return;
    const { moved, caughtGlide, lastTime, speed } = drag.current;
    suppressClick.current = moved || caughtGlide;
    drag.current = null;
    event.currentTarget.style.scrollSnapType = "";
    // The click that follows a drag fires before this timer.
    setTimeout(() => {
      suppressClick.current = false;
    });
    if (
      glide &&
      moved &&
      event.timeStamp - lastTime < REST_MS &&
      !window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      gliding.current = true;
      startGlide(event.currentTarget, speed, () => {
        gliding.current = false;
      });
    }
  };

  return {
    onPointerDown: (event: PointerEvent<HTMLDivElement>) => {
      const rail = event.currentTarget;
      // Dialogs opened from a card bubble their events here through React.
      if (event.pointerType !== "mouse" || event.button !== 0) return;
      if (!rail.contains(event.target as Node)) return;
      drag.current = {
        startX: event.clientX,
        startLeft: rail.scrollLeft,
        moved: false,
        caughtGlide: gliding.current,
        lastX: event.clientX,
        lastTime: event.timeStamp,
        speed: 0
      };
    },
    onPointerMove: (event: PointerEvent<HTMLDivElement>) => {
      if (!drag.current) return;
      const rail = event.currentTarget;
      const distance = event.clientX - drag.current.startX;
      const elapsed = event.timeStamp - drag.current.lastTime;
      if (elapsed > 0) {
        const speed = (drag.current.lastX - event.clientX) / elapsed;
        drag.current.speed = drag.current.speed * 0.3 + speed * 0.7;
        drag.current.lastX = event.clientX;
        drag.current.lastTime = event.timeStamp;
      }
      if (!drag.current.moved) {
        if (Math.abs(distance) < DRAG_THRESHOLD_PX) return;
        drag.current.moved = true;
        rail.setPointerCapture(event.pointerId);
        rail.style.scrollSnapType = "none";
      }
      rail.scrollLeft = drag.current.startLeft - distance;
    },
    onPointerUp: endDrag,
    onPointerCancel: endDrag,
    onPointerLeave: endDrag,
    onClickCapture: (event: MouseEvent<HTMLDivElement>) => {
      if (!suppressClick.current) return;
      event.preventDefault();
      event.stopPropagation();
    },
    onDragStart: (event: DragEvent<HTMLDivElement>) => {
      if (event.currentTarget.contains(event.target as Node)) event.preventDefault();
    }
  };
}
