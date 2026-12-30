import { test } from "node:test";
import assert from "node:assert/strict";
import { applyTidyPlan, isProtectedEntry, validateTidyPlan, type TidyEntry } from "../src/tidy.ts";

function entries(n: number): TidyEntry[] {
  return Array.from({ length: n }, (_, i) => ({
    id: `mem_${i}`,
    line: `- fact ${i} <!-- id:mem_${i} -->`,
    protected: false,
  }));
}

test("retire within the 25% cap is allowed, keep stays verbatim", () => {
  const es = entries(8);
  const ops = [{ op: "retire" as const, entryId: "mem_1", reason: "stale" }];
  const verdict = validateTidyPlan(es, ops);
  assert.equal(verdict.ok, true);
  const kept = applyTidyPlan(es, ops);
  assert.equal(kept.length, 7);
  assert.deepEqual(kept.map((e) => e.line), es.filter((e) => e.id !== "mem_1").map((e) => e.line));
});

test("removal cap blocks a plan that moves out too much", () => {
  const es = entries(8);
  const ops = [0, 1, 2].map((i) => ({ op: "retire" as const, entryId: `mem_${i}`, reason: "x" }));
  const verdict = validateTidyPlan(es, ops);
  assert.equal(verdict.ok, false);
  assert.ok(verdict.errors.some((e) => e.includes("removal cap")));
});

test("merge must keep the surviving line verbatim, no reword, no new entry", () => {
  const es = entries(8);
  const reword = validateTidyPlan(es, [
    { op: "merge", entryIds: ["mem_0", "mem_1"], intoId: "mem_0", mergedLine: "- rewritten fact" },
  ]);
  assert.equal(reword.ok, false);
  const fresh = validateTidyPlan(es, [
    { op: "merge", entryIds: ["mem_0", "mem_1"], intoId: "mem_new", mergedLine: es[0].line },
  ]);
  assert.equal(fresh.ok, false);
  const good = validateTidyPlan(es, [
    { op: "merge", entryIds: ["mem_0", "mem_1"], intoId: "mem_0", mergedLine: es[0].line },
  ]);
  assert.equal(good.ok, true);
  assert.deepEqual(good.removedIds, ["mem_1"]);
});

test("protected entries never participate", () => {
  const es = entries(8);
  es[2] = { id: "mem_2", line: "- api_key lives in the vault <!-- id:mem_2 -->", protected: false };
  assert.equal(isProtectedEntry(es[2].line), true);
  const verdict = validateTidyPlan(es, [{ op: "retire", entryId: "mem_2", reason: "x" }]);
  assert.equal(verdict.ok, false);
  es[3] = { ...es[3], protected: true };
  assert.equal(validateTidyPlan(es, [{ op: "demote", entryId: "mem_3", toTopic: "money" }]).ok, false);
});

test("unknown operations and double-touch are rejected", () => {
  const es = entries(8);
  const add = validateTidyPlan(es, [{ op: "add", entryId: "mem_x" } as never]);
  assert.equal(add.ok, false);
  const twice = validateTidyPlan(es, [
    { op: "retire", entryId: "mem_1", reason: "x" },
    { op: "demote", entryId: "mem_1", toTopic: "money" },
  ]);
  assert.equal(twice.ok, false);
});
