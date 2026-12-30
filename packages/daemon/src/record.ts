/**
 * Record protocol: legitimate memory deletions are registered out-of-band
 * before they happen. Registrations are single-use and short-lived, so a
 * registration never becomes a standing permission to delete.
 */

export type RecordAction = "supersede" | "forget" | "tidy";

export interface RecordRegistration {
  entryId: string;
  action: RecordAction;
  reason: string;
  replacementId: string | null;
  createdAt: number;
  expiresAt: number;
  consumedAt: number | null;
}

export const RECORD_TTL_MS = 10 * 60 * 1000;

export function validateRegistration(
  input: { entryId?: unknown; action?: unknown; reason?: unknown },
  now: number,
): { ok: true; registration: RecordRegistration } | { ok: false; error: string } {
  if (typeof input.entryId !== "string" || !input.entryId.trim()) {
    return { ok: false, error: "entryId is required" };
  }
  if (input.action !== "supersede" && input.action !== "forget" && input.action !== "tidy") {
    return { ok: false, error: "action must be supersede, forget, or tidy" };
  }
  if (typeof input.reason !== "string" || !input.reason.trim()) {
    return { ok: false, error: "a reason is required; silent deletion is the thing we prevent" };
  }
  return {
    ok: true,
    registration: {
      entryId: input.entryId.trim(),
      action: input.action,
      reason: input.reason.trim(),
      replacementId: null,
      createdAt: now,
      expiresAt: now + RECORD_TTL_MS,
      consumedAt: null,
    },
  };
}

export function isLive(reg: RecordRegistration, now: number): boolean {
  return reg.consumedAt === null && reg.expiresAt > now;
}
