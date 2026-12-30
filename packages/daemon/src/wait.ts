/**
 * Wait: declare what you are waiting for, with a deadline.
 * The waiting primitives come from the host automation layer; Lantern owns
 * the deadline semantics — expiry is always announced, never silent.
 */

export type WaitStatus = "waiting" | "fired" | "expired" | "canceled";

export interface WaitRecord {
  id: string;
  description: string;
  sessionKey: string;
  deadlineAt: number;
  status: WaitStatus;
  createdAt: number;
  firedAt: number | null;
}

export const WAIT_DEFAULT_DEADLINE_MS = 7 * 24 * 60 * 60 * 1000;
export const WAIT_MAX_DEADLINE_MS = 365 * 24 * 60 * 60 * 1000;

export function clampDeadline(requestedAt: number, now: number): number {
  const max = now + WAIT_MAX_DEADLINE_MS;
  return Math.min(Math.max(requestedAt, now), max);
}

export type WaitDueAction = "none" | "expire";

/** A waiting record past its deadline must expire loudly, exactly once. */
export function waitDueAction(wait: WaitRecord, now: number): WaitDueAction {
  if (wait.status !== "waiting") return "none";
  return now >= wait.deadlineAt ? "expire" : "none";
}

export function dueWaits(waits: WaitRecord[], now: number): WaitRecord[] {
  return waits.filter((w) => waitDueAction(w, now) === "expire");
}

/**
 * Self-trigger guard: an event caused by the agent itself never counts as
 * "the thing I was waiting for happened".
 */
export function eventCountsAsArrival(source: string): boolean {
  return source !== "agent" && source !== "lantern";
}
