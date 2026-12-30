/**
 * Lantern plugin entry for OpenClaw.
 *
 * Host API status: the OpenClaw plugin SDK is experimental with no
 * independent semver. Lantern pins a host version range and refuses to
 * enable on an incompatible host rather than running degraded.
 * Verified against OpenClaw 2026.12.23 source:
 *   - api.registerTrustedToolPolicy({ id, description, matcher, evaluate })
 *     (src/plugins/host-hooks.ts, PluginTrustedToolPolicyRegistration)
 *   - trusted policies are fail-closed: a policy that throws blocks the call
 *     (src/plugins/trusted-tool-policy.ts)
 *   - ordinary before_tool_call hooks are fail-open, so they never carry a
 *     safety guarantee here.
 */
import { checkDeletion, isProtectedMemoryPath, netDeletion } from "./memory-guard.ts";
import { isPatrolSession, patrolToolDecision } from "./patrol.ts";

export const SUPPORTED_HOST_RANGE = ">=2026.12.23 <2027.2.0";

interface ToolCallEvent {
  toolName: string;
  params: Record<string, unknown>;
}

interface ToolContext {
  sessionKey?: string;
}

// TODO(kill-test): read the current file and the record registrations from
// the daemon over its local socket. Until then the policy fails closed on
// protected writes it cannot verify.
async function evaluateMemoryWrite(
  _event: ToolCallEvent,
): Promise<{ block: true; blockReason: string } | void> {
  return {
    block: true,
    blockReason:
      "Lantern: protected memory write blocked until daemon wiring lands (fail-closed).",
  };
}

export default {
  id: "lantern",
  name: "Lantern",
  description: "Trust layer: memory deletion guard, read-only patrol, Wait deadlines.",
  register(api: {
    registerTrustedToolPolicy: (policy: {
      id: string;
      description: string;
      matcher?: string[];
      evaluate: (
        event: ToolCallEvent,
        ctx: ToolContext,
      ) => Promise<{ block: true; blockReason: string } | void> | { block: true; blockReason: string } | void;
    }) => void;
  }) {
    api.registerTrustedToolPolicy({
      id: "lantern-patrol-readonly",
      description: "Patrol sessions are physically read-only (default-deny allowlist).",
      evaluate(event, ctx) {
        if (!isPatrolSession(ctx.sessionKey)) return;
        const decision = patrolToolDecision(event.toolName);
        if (!decision.allowed) {
          return { block: true, blockReason: `Lantern patrol: ${decision.reason}` };
        }
      },
    });

    api.registerTrustedToolPolicy({
      id: "lantern-memory-guard",
      description: "Block unregistered net deletions from protected memory files.",
      matcher: ["write", "edit", "apply_patch"],
      async evaluate(event) {
        const path = typeof event.params.path === "string" ? event.params.path : "";
        if (!path || !isProtectedMemoryPath(path)) return;
        return evaluateMemoryWrite(event);
      },
    });
  },
};

// Re-exported for tests and the daemon's audit path.
export { checkDeletion, netDeletion };
