import { test } from "node:test";
import assert from "node:assert/strict";
import {
  checkDeletion,
  isProtectedMemoryPath,
  netDeletion,
} from "../src/memory-guard.ts";
import { isPatrolSession, patrolToolDecision } from "../src/patrol.ts";

const BEFORE = [
  "# Memory",
  "- Wife Jingyuan, AOS filed <!-- id:mem_a -->",
  "- Dog Crush, mini Aussie <!-- id:mem_b -->",
  "- Mortgage 5.625% fixed <!-- id:mem_c -->",
].join("\n");

test("pure append deletes nothing", () => {
  const after = BEFORE + "\n- New fact <!-- id:mem_d -->";
  const diff = netDeletion(BEFORE, after);
  assert.deepEqual(diff.deletedIds, []);
  assert.deepEqual(diff.addedIds, ["mem_d"]);
});

test("rewriting the same id is not a deletion", () => {
  const after = BEFORE.replace("AOS filed", "AOS approved");
  const diff = netDeletion(BEFORE, after);
  assert.deepEqual(diff.deletedIds, []);
  assert.deepEqual(diff.rewrittenIds, ["mem_a"]);
});

test("whole-file overwrite that drops an entry is caught", () => {
  const after = BEFORE.split("\n").filter((l) => !l.includes("mem_b")).join("\n");
  const diff = netDeletion(BEFORE, after);
  assert.deepEqual(diff.deletedIds, ["mem_b"]);
  const verdict = checkDeletion(diff, [], Date.now());
  assert.equal(verdict.allowed, false);
  assert.deepEqual(verdict.unregisteredIds, ["mem_b"]);
});

test("registered deletion is allowed and consumed", () => {
  const after = BEFORE.split("\n").filter((l) => !l.includes("mem_b")).join("\n");
  const now = 1_000_000;
  const verdict = checkDeletion(
    netDeletion(BEFORE, after),
    [{ entryId: "mem_b", action: "forget", reason: "owner asked", expiresAt: now + 1000, consumedAt: null }],
    now,
  );
  assert.equal(verdict.allowed, true);
  assert.deepEqual(verdict.consumeEntryIds, ["mem_b"]);
});

test("expired or consumed registrations do not authorize deletion", () => {
  const after = BEFORE.split("\n").filter((l) => !l.includes("mem_b")).join("\n");
  const now = 1_000_000;
  for (const reg of [
    { entryId: "mem_b", action: "forget" as const, reason: "x", expiresAt: now - 1, consumedAt: null },
    { entryId: "mem_b", action: "forget" as const, reason: "x", expiresAt: now + 1000, consumedAt: now - 1 },
  ]) {
    assert.equal(checkDeletion(netDeletion(BEFORE, after), [reg], now).allowed, false);
  }
});

test("id-less lines use content identity", () => {
  const before = "- hand written note\n- another note";
  const after = "- hand written note";
  const diff = netDeletion(before, after);
  assert.equal(diff.deletedIds.length, 1);
  assert.ok(diff.deletedIds[0].startsWith("line_"));
});

test("protected paths", () => {
  assert.equal(isProtectedMemoryPath("/home/u/ws/MEMORY.md"), true);
  assert.equal(isProtectedMemoryPath("/home/u/ws/memory/money.md"), true);
  assert.equal(isProtectedMemoryPath("/home/u/ws/memory/2026-12-30.md"), false);
  assert.equal(isProtectedMemoryPath("/home/u/ws/notes.md"), false);
});

test("patrol allowlist is default-deny", () => {
  assert.equal(patrolToolDecision("read").allowed, true);
  assert.equal(patrolToolDecision("lantern_suggest").allowed, true);
  assert.equal(patrolToolDecision("exec").allowed, false);
  assert.equal(patrolToolDecision("write").allowed, false);
  assert.equal(patrolToolDecision("message").allowed, false);
  assert.equal(patrolToolDecision("some_mcp_tool").allowed, false);
});

test("patrol marking is host-side", () => {
  assert.equal(isPatrolSession("lantern-patrol:2026-12-30"), true);
  assert.equal(isPatrolSession("main"), false);
  assert.equal(isPatrolSession(undefined), false);
});
