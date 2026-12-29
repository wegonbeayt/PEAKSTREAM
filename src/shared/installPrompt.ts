import { useSyncExternalStore } from "react";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<unknown>;
}

let promptEvent: BeforeInstallPromptEvent | null = null;
const listeners = new Set<() => void>();

function setPromptEvent(event: BeforeInstallPromptEvent | null) {
  promptEvent = event;
  listeners.forEach((listener) => listener());
}

window.addEventListener("beforeinstallprompt", (event) => {
  event.preventDefault();
  setPromptEvent(event as BeforeInstallPromptEvent);
});
window.addEventListener("appinstalled", () => setPromptEvent(null));

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Returns an install action only while the browser is offering to install the app. */
export function useInstallPrompt(): (() => void) | undefined {
  const event = useSyncExternalStore(subscribe, () => promptEvent);
  if (!event) return undefined;
  return () => {
    setPromptEvent(null);
    void event.prompt();
  };
}
