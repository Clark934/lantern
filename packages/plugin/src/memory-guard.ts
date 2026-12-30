/**
 * Memory deletion guard: entry-level net-deletion diff.
 *
 * Memory entries are lines carrying a stable id comment:
 *   - Wife Jingyuan, AOS filed <!-- id:mem_01J... -->
 * Lines without an id fall back to a content hash identity, so the diff
 * degrades to line-level comparison for hand-written legacy content.
 */

export interface MemoryEntry {
  id: string;
  line: string;
  hasExplicitId: boolean;
}

const ID_RE = /<!--\s*id:([A-Za-z0-9_-]+)\s*-->/;

function hashLine(line: string): string {
  // FNV-1a, enough for identity of id-less lines within one file.
  let h = 0x811c9dc5;
  for (let i = 0; i < line.length; i++) {
    h ^= line.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return "line_" + (h >>> 0).toString(16).padStart(8, "0");
}

export function parseEntries(content: string): MemoryEntry[] {
  const entries: MemoryEntry[] = [];
  for (const raw of content.split("\n")) {
    const line = raw.trim();
    if (!line.startsWith("- ")) continue;
    const m = line.match(ID_RE);
    entries.push(
      m
        ? { id: m[1], line, hasExplicitId: true }
        : { id: hashLine(line), line, hasExplicitId: false },
    );
  }
  return entries;
}

export interface NetDeletion {
  /** Entry ids present before and absent after. */
  deletedIds: string[];
  /** Entries whose id survived but whose text changed. Not a deletion. */
  rewrittenIds: string[];
  addedIds: string[];
}

export function netDeletion(before: string, after: string): NetDeletion {
  const beforeMap = new Map(parseEntries(before).map((e) => [e.id, e]));
  const afterMap = new Map(parseEntries(after).map((e) => [e.id, e]));
  const deletedIds: string[] = [];
  const rewrittenIds: string[] = [];
  const addedIds: string[] = [];
  for (const [id, entry] of beforeMap) {
    const next = afterMap.get(id);
    if (!next) deletedIds.push(id);
    else if (next.line !== entry.line) rewrittenIds.push(id);
  }
  for (const id of afterMap.keys()) {
    if (!beforeMap.has(id)) addedIds.push(id);
  }
  return { deletedIds, rewrittenIds, addedIds };
}

export interface RecordOp {
  entryId: string;
  action: "supersede" | "forget" | "tidy";
  reason: string;
  expiresAt: number;
  consumedAt: number | null;
}

export interface DeletionVerdict {
  allowed: boolean;
  /** Deleted ids with no live registration. Non-empty means block. */
  unregisteredIds: string[];
  /** Registrations this write would consume if allowed. */
  consumeEntryIds: string[];
}

/**
 * A deletion is allowed only when every deleted entry has a live
 * (unexpired, unconsumed) record registration. Fail-closed: anything
 * unregistered blocks the whole write.
 */
export function checkDeletion(
  diff: NetDeletion,
  registrations: RecordOp[],
  now: number,
): DeletionVerdict {
  const live = new Set(
    registrations
      .filter((r) => r.consumedAt === null && r.expiresAt > now)
      .map((r) => r.entryId),
  );
  const unregisteredIds = diff.deletedIds.filter((id) => !live.has(id));
  return {
    allowed: unregisteredIds.length === 0,
    unregisteredIds,
    consumeEntryIds: diff.deletedIds.filter((id) => live.has(id)),
  };
}

const PROTECTED_BASENAMES = new Set(["MEMORY.md", "USER.md", "SOUL.md"]);

/** Protected: MEMORY.md / USER.md / SOUL.md and topic files under memory/. */
export function isProtectedMemoryPath(path: string): boolean {
  const normalized = path.replace(/\\/g, "/");
  const base = normalized.split("/").pop() ?? "";
  if (PROTECTED_BASENAMES.has(base)) return true;
  // Daily notes (memory/YYYY-MM-DD.md) are append-only by structure; guard topics only.
  if (/\/memory\/[^/]+\.md$/.test(normalized) && !/\/memory\/\d{4}-\d{2}-\d{2}\.md$/.test(normalized)) {
    return true;
  }
  return false;
}
