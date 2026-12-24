import type { Progress } from "./types";

export const PROGRESS_KEY = "words-worth-knowing:progress";

export const emptyProgress = (): Progress => ({
  version: 1,
  known: {},
  starred: [],
});

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function normalizeProgress(raw: unknown, validIds: Set<string>): Progress {
  const next = emptyProgress();
  if (!isRecord(raw)) return next;

  const knownSource = raw.known;
  if (Array.isArray(knownSource)) {
    for (const id of knownSource) {
      if (typeof id === "string" && validIds.has(id)) {
        next.known[id] = new Date().toISOString();
      }
    }
  } else if (isRecord(knownSource)) {
    for (const [id, stamp] of Object.entries(knownSource)) {
      if (!validIds.has(id)) continue;
      next.known[id] = typeof stamp === "string" && stamp ? stamp : new Date().toISOString();
    }
  }

  const starredSource = raw.starred;
  if (Array.isArray(starredSource)) {
    const seen = new Set<string>();
    for (const id of starredSource) {
      if (typeof id === "string" && validIds.has(id) && !seen.has(id)) {
        seen.add(id);
        next.starred.push(id);
      }
    }
  }

  return next;
}

export function loadProgress(validIds: Set<string>): Progress {
  try {
    const raw = localStorage.getItem(PROGRESS_KEY);
    if (!raw) return emptyProgress();
    return normalizeProgress(JSON.parse(raw), validIds);
  } catch {
    return emptyProgress();
  }
}

export function saveProgress(progress: Progress) {
  localStorage.setItem(PROGRESS_KEY, JSON.stringify(progress));
}

export function exportProgress(progress: Progress) {
  return {
    app: "words-worth-knowing",
    version: 1 as const,
    exportedAt: new Date().toISOString(),
    known: progress.known,
    starred: progress.starred,
  };
}
