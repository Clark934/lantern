/**
 * Nightly tidy-up ("Dream"): the model proposes an atomic operation list,
 * daemon code validates and applies it. The model never writes files.
 *
 * Rules, enforced here in code — never by asking the model:
 *   - only merge / retire / demote; no add, no reword
 *   - keep entries survive verbatim
 *   - at most 25% of entries leave the index in one run
 *   - protected entries (owner rules, likely secrets) never participate
 */

export type TidyOp =
  | { op: "merge"; entryIds: string[]; intoId: string; mergedLine: string }
  | { op: "retire"; entryId: string; reason: string }
  | { op: "demote"; entryId: string; toTopic: string };

export interface TidyEntry {
  id: string;
  line: string;
  protected: boolean;
}

export const TIDY_MAX_REMOVAL_RATIO = 0.25;

const SECRET_LIKE = /(api[_-]?key|secret|token|password|passwd|sk-[A-Za-z0-9]|ghp_[A-Za-z0-9])/i;

/** Owner rules and likely secrets are protected from tidy-up. */
export function isProtectedEntry(line: string): boolean {
  return SECRET_LIKE.test(line) || line.includes("<!-- protected -->");
}

export interface TidyVerdict {
  ok: boolean;
  errors: string[];
  /** Entry ids leaving the index if the plan is applied. */
  removedIds: string[];
  /** Entry ids kept verbatim. */
  keptIds: string[];
}

export function validateTidyPlan(entries: TidyEntry[], ops: TidyOp[]): TidyVerdict {
  const errors: string[] = [];
  const byId = new Map(entries.map((e) => [e.id, e]));
  const removed = new Set<string>();
  const touched = new Set<string>();

  const touch = (id: string, what: string) => {
    const entry = byId.get(id);
    if (!entry) {
      errors.push(`${what}: unknown entry ${id}`);
      return;
    }
    if (entry.protected || isProtectedEntry(entry.line)) {
      errors.push(`${what}: entry ${id} is protected and cannot be tidied`);
    }
    if (touched.has(id)) errors.push(`${what}: entry ${id} is in more than one operation`);
    touched.add(id);
  };

  for (const op of ops) {
    if (op.op === "merge") {
      if (op.entryIds.length < 2) errors.push("merge: needs at least two entries");
      if (!op.entryIds.includes(op.intoId)) {
        errors.push("merge: intoId must be one of entryIds (no new entries)");
      }
      // Merged text must reuse an existing line verbatim: no rewording.
      const into = byId.get(op.intoId);
      if (into && op.mergedLine.trim() !== into.line.trim()) {
        errors.push("merge: mergedLine must keep the surviving entry verbatim (no reword)");
      }
      for (const id of op.entryIds) {
        touch(id, "merge");
        if (id !== op.intoId) removed.add(id);
      }
    } else if (op.op === "retire") {
      if (!op.reason.trim()) errors.push("retire: a reason is required");
      touch(op.entryId, "retire");
      removed.add(op.entryId);
    } else if (op.op === "demote") {
      if (!op.toTopic.trim()) errors.push("demote: a target topic is required");
      touch(op.entryId, "demote");
      removed.add(op.entryId);
    } else {
      errors.push(`unknown operation: ${(op as { op: string }).op} (only merge/retire/demote)`);
    }
  }

  const maxRemovable = Math.floor(entries.length * TIDY_MAX_REMOVAL_RATIO);
  if (removed.size > maxRemovable) {
    errors.push(
      `removal cap: ${removed.size} of ${entries.length} entries would leave, cap is 25% (${maxRemovable})`,
    );
  }

  return {
    ok: errors.length === 0,
    errors,
    removedIds: [...removed],
    keptIds: entries.filter((e) => !removed.has(e.id)).map((e) => e.id),
  };
}

/**
 * Apply a validated plan. Kept entries are returned verbatim, in order.
 * Callers snapshot history first so one Undo restores everything.
 */
export function applyTidyPlan(entries: TidyEntry[], ops: TidyOp[]): TidyEntry[] {
  const verdict = validateTidyPlan(entries, ops);
  if (!verdict.ok) throw new Error(`invalid tidy plan: ${verdict.errors.join("; ")}`);
  const removed = new Set(verdict.removedIds);
  return entries.filter((e) => !removed.has(e.id));
}
