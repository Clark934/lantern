import { test } from "node:test";
import assert from "node:assert/strict";
import { clampDeadline, dueWaits, eventCountsAsArrival, WAIT_MAX_DEADLINE_MS, type WaitRecord } from "../src/wait.ts";
import { isLive, validateRegistration } from "../src/record.ts";

const base: WaitRecord = {
  id: "w1",
  description: "I-907 receipt notice",
  sessionKey: "main",
  deadlineAt: 2000,
  status: "waiting",
  createdAt: 1000,
  firedAt: null,
};

test("deadline expiry is loud and exactly once", () => {
  assert.deepEqual(dueWaits([base], 1999), []);
  assert.deepEqual(dueWaits([base], 2000).map((w) => w.id), ["w1"]);
  assert.deepEqual(dueWaits([{ ...base, status: "expired" }], 3000), []);
  assert.deepEqual(dueWaits([{ ...base, status: "fired" }], 3000), []);
});

test("deadlines clamp to one year", () => {
  const now = 1_000_000;
  assert.equal(clampDeadline(now + WAIT_MAX_DEADLINE_MS * 2, now), now + WAIT_MAX_DEADLINE_MS);
  assert.equal(clampDeadline(now - 5, now), now);
});

test("agent-caused events never count as arrival", () => {
  assert.equal(eventCountsAsArrival("agent"), false);
  assert.equal(eventCountsAsArrival("webhook"), true);
});

test("record registration requires id, action, reason", () => {
  const now = 5000;
  assert.equal(validateRegistration({ action: "forget", reason: "x" }, now).ok, false);
  assert.equal(validateRegistration({ entryId: "mem_a", action: "delete", reason: "x" }, now).ok, false);
  assert.equal(validateRegistration({ entryId: "mem_a", action: "forget", reason: " " }, now).ok, false);
  const ok = validateRegistration({ entryId: "mem_a", action: "supersede", reason: "corrected" }, now);
  assert.equal(ok.ok, true);
  if (ok.ok) {
    assert.equal(isLive(ok.registration, now + 1000), true);
    assert.equal(isLive(ok.registration, ok.registration.expiresAt), false);
  }
});
