/**
 * Read-only patrol profile: default-deny allowlist for patrol sessions.
 * Enforced by trusted tool policy (fail-closed), never by prompting.
 */

export interface PatrolDecision {
  allowed: boolean;
  reason: string;
}

/** Tools a patrol session may call. Everything else is denied. */
export const PATROL_READONLY_TOOLS = new Set([
  "read",
  "memory_search",
  "memory_get",
  "web_search",
  "web_fetch",
  // The single permitted write: file a suggestion for the owner to adopt.
  "lantern_suggest",
]);

/** Tool classes banned outright in patrol, with the reason shown on block. */
const PATROL_BANNED: Record<string, string> = {
  exec: "patrol sessions never run shell commands",
  write: "patrol is read-only",
  edit: "patrol is read-only",
  apply_patch: "patrol is read-only",
  message: "patrol suggestions go to the suggestion box, not to people",
};

export function patrolToolDecision(toolName: string): PatrolDecision {
  if (PATROL_READONLY_TOOLS.has(toolName)) {
    return { allowed: true, reason: "read-only allowlist" };
  }
  const banned = PATROL_BANNED[toolName];
  if (banned) return { allowed: false, reason: banned };
  // Default-deny: unknown tools (MCP, skills, future host tools) are refused
  // until explicitly reviewed onto the allowlist.
  return { allowed: false, reason: `tool "${toolName}" is not on the patrol allowlist` };
}

/** A session is a patrol session only by host-side marking, never by model claim. */
export function isPatrolSession(sessionKey: string | undefined): boolean {
  return typeof sessionKey === "string" && sessionKey.startsWith("lantern-patrol:");
}
