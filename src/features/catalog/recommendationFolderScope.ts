import { useCallback, useEffect, useState } from "react";
import { getLocalStorageItem, setLocalStorageItem } from "@/shared/storage/browserStorage";

export type RecommendationFolderScope = {
  folder: string | null;
};

const SCOPE_KEY = "fishystream:catalog:recommendation-folder-scope:guest";
const SCOPE_CHANGED_EVENT = "fishystream:recommendation-folder-scope-changed";

function readScope(): RecommendationFolderScope {
  try {
    const value: unknown = JSON.parse(getLocalStorageItem(SCOPE_KEY) ?? "null");
    const folder =
      typeof value === "object" && value !== null && "folder" in value ? value.folder : null;
    return { folder: typeof folder === "string" && folder.trim() ? folder.trim() : null };
  } catch {
    return { folder: null };
  }
}

/** The Watchlist folder that recommendations are based on, or null for the whole list. */
export function useRecommendationFolderScope() {
  const [scope, setScopeState] = useState(readScope);

  useEffect(() => {
    const refresh = () => setScopeState(readScope());
    window.addEventListener(SCOPE_CHANGED_EVENT, refresh);
    return () => window.removeEventListener(SCOPE_CHANGED_EVENT, refresh);
  }, []);

  const setScope = useCallback((next: RecommendationFolderScope) => {
    setLocalStorageItem(SCOPE_KEY, JSON.stringify(next));
    window.dispatchEvent(new Event(SCOPE_CHANGED_EVENT));
  }, []);

  return { scope, setScope };
}
