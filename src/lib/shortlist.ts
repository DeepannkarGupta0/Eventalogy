export interface ShortlistEntry {
  type: "venue" | "vendor" | "package";
  itemId: string;
  name: string;
  city?: string;
  savedAt: string;
}

const KEY = "eventalogy_shortlist_v1";

export function readShortlist(): ShortlistEntry[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeShortlist(items: ShortlistEntry[]) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(KEY, JSON.stringify(items));
  window.dispatchEvent(new Event("eventalogy-shortlist-updated"));
}

export function isShortlisted(type: string, itemId: string): boolean {
  return readShortlist().some((e) => e.type === type && e.itemId === itemId);
}

export function toggleShortlist(entry: Omit<ShortlistEntry, "savedAt">): boolean {
  const items = readShortlist();
  const idx = items.findIndex(
    (e) => e.type === entry.type && e.itemId === entry.itemId
  );
  let added: boolean;
  if (idx >= 0) {
    items.splice(idx, 1);
    added = false;
  } else {
    items.push({ ...entry, savedAt: new Date().toISOString() });
    added = true;
  }
  writeShortlist(items);
  return added;
}

export function removeFromShortlist(type: string, itemId: string) {
  writeShortlist(
    readShortlist().filter((e) => !(e.type === type && e.itemId === itemId))
  );
}
