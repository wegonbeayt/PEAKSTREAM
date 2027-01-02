import type { AppSettings } from "@/shared/config/appSettings";
import { parseAppSettings } from "@/shared/storage/appSettingsStorage";
import { parseProgressStore, type ProgressStore } from "@/shared/storage/viewerStateStorage";

const WATCH_PROGRESS_KEY = "fishystream:library:watch-progress";
export const LIBRARY_KEY_PREFIX = "fishystream:library:";

export type BackupFile = {
  format: "fishystream-backup";
  version: 1;
  exportedAt: string;
  settings: AppSettings;
  progress: ProgressStore | null;
  libraryStorage: Record<string, string>;
};

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Watch progress has its own place in a backup. */
export function isLibraryKey(key: string): boolean {
  return key.startsWith(LIBRARY_KEY_PREFIX) && key !== WATCH_PROGRESS_KEY;
}

/** Combines a stored value with an imported one. The import wins where both have an answer. */
export function mergeStoredValue(existing: string | null, imported: string): string {
  if (!existing) return imported;
  try {
    const currentValue: unknown = JSON.parse(existing);
    const importedValue: unknown = JSON.parse(imported);
    if (Array.isArray(currentValue) && Array.isArray(importedValue)) {
      const unique = new Map<string, unknown>();
      [...currentValue, ...importedValue].forEach((value) =>
        unique.set(JSON.stringify(value), value)
      );
      return JSON.stringify([...unique.values()]);
    }
    if (isObject(currentValue) && isObject(importedValue)) {
      return JSON.stringify({ ...currentValue, ...importedValue });
    }
  } catch {
    return imported;
  }
  return imported;
}

/**
 * Reads a backup file, which could have been written by anyone. A complete backup also holds lists
 * for AniList and MyAnimeList. Those are for other services: the library inside has the same titles.
 */
export function readBackup(file: unknown): BackupFile | null {
  const value =
    isObject(file) && file.format === "fishystream-complete-backup" && file.version === 1
      ? file.backup
      : file;
  if (
    !isObject(value) ||
    value.format !== "fishystream-backup" ||
    value.version !== 1 ||
    !isObject(value.libraryStorage) ||
    !isObject(value.settings)
  )
    return null;

  const progress = value.progress === null ? null : parseProgressStore(value.progress);
  if (value.progress !== null && !progress) return null;

  return {
    format: "fishystream-backup",
    version: 1,
    exportedAt: typeof value.exportedAt === "string" ? value.exportedAt : "",
    settings: parseAppSettings(value.settings),
    progress,
    libraryStorage: Object.fromEntries(
      Object.entries(value.libraryStorage).filter(
        (entry): entry is [string, string] => isLibraryKey(entry[0]) && typeof entry[1] === "string"
      )
    )
  };
}
