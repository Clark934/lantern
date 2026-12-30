/**
 * Lantern daemon: runs as its own OS user, owns history and the state DB.
 * The agent has no write path to either; that separation is the product.
 *
 * TODO(kill-test): local socket server for the plugin (record registrations,
 * deletion checks), fs watcher audit, Wait deadline sweeper, nightly tidy.
 */
import { dueWaits, type WaitRecord } from "./wait.ts";

export function sweepExpiredWaits(waits: WaitRecord[], now: number): WaitRecord[] {
  return dueWaits(waits, now);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  console.log("lantern-daemon: skeleton only, kill test first.");
}
