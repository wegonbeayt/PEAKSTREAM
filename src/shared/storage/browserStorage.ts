export function getLocalStorageItem(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function setLocalStorageItem(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {}
}

export function listLocalStorageKeys(prefix: string): string[] {
  try {
    return Object.keys(localStorage).filter((key) => key.startsWith(prefix));
  } catch {
    return [];
  }
}

export function removeLocalStorageItemsByPrefix(prefixes: readonly string[]): void {
  try {
    for (let index = localStorage.length - 1; index >= 0; index -= 1) {
      const key = localStorage.key(index);
      if (key && prefixes.some((prefix) => key.startsWith(prefix))) localStorage.removeItem(key);
    }
  } catch {}
}

export function getSessionStorageItem(key: string): string | null {
  try {
    return sessionStorage.getItem(key);
  } catch {
    return null;
  }
}

export function setSessionStorageItem(key: string, value: string): void {
  try {
    sessionStorage.setItem(key, value);
  } catch {}
}

/** Deletes what the former sign-in service left behind in returning visitors' browsers. */
export function clearSignInLeftovers(): void {
  removeLocalStorageItemsByPrefix(["__clerk", "clerk_"]);
  for (const cookie of document.cookie.split(";")) {
    const name = cookie.split("=", 1)[0]!.trim();
    if (!/^__(?:clerk|client|session)/.test(name)) continue;
    const expired = `${name}=; Path=/; Max-Age=0; Secure`;
    document.cookie = expired;
    document.cookie = `${expired}; Domain=${window.location.hostname}`;
  }
}
