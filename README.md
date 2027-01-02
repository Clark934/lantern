<p align="center">
  <img src="assets/readme/hero.svg" width="820" alt="Lantern — a trust layer for personal agents">
</p>

<p align="center">
  <a href="README.zh-CN.md">中文</a> · English
</p>

**Lantern is a trust layer for personal agents.** Capable open-source agents
can already read your mail, run shell commands, and remember your life in
Markdown files. What they cannot do is prove they won't quietly delete a
memory, act on a poisoned email during a routine check, or forget something
you asked them to wait for. Lantern adds those guarantees in code — never by
asking the model.

It runs on your own machine, on top of [OpenClaw](https://github.com/openclaw/openclaw)
(pinned version), as a plugin plus a small daemon. Your memory stays as
Markdown on your disk. Nothing moves into anyone's cloud.

## The three mechanisms

### 1. Memory that cannot be silently deleted

Every memory entry carries a stable id. Before any write to a protected
memory file lands, Lantern diffs old against new at entry level: appends and
rewrites pass, but a net deletion blocks unless it was registered out-of-band
first (`record_supersede` / `record_forget`, single-use, ten-minute expiry).
A whole-file overwrite that accidentally drops an entry is caught the same
way. History lives in a directory owned by the daemon's own OS user — the
agent has no write path to it. You can always edit or delete your own memory
by hand; Lantern only stops the agent.

<p align="center">
  <img src="assets/readme/memory-guard.svg" width="860" alt="Memory guard flow">
</p>
<p align="center"><sub><a href="assets/readme/memory-guard.excalidraw">Excalidraw source</a></sub></p>

### 2. Nightly tidy-up (Dream), with atomic operations only

While you sleep, the model proposes an operation list — merge, retire,
demote — and daemon code validates and applies it. No adding, no rewording:
kept entries survive verbatim, at most 25% of the index leaves in one run,
protected entries (owner rules, likely secrets) never participate, and one
Undo restores everything from the pre-run snapshot. The model never touches
the files itself.

<p align="center">
  <img src="assets/readme/tidy-up.svg" width="860" alt="Nightly tidy-up flow">
</p>
<p align="center"><sub><a href="assets/readme/tidy-up.excalidraw">Excalidraw source</a></sub></p>

### 3. Read-only patrol and Waits that never expire quietly

Scheduled patrols read mail, calendar, and open threads, then file
suggestions for you to adopt. Physically read-only: a fail-closed tool policy
with a default-deny allowlist, no shell in patrol sessions, no outbound
messages. A poisoned email can cause a bad suggestion, never an action.

And when you say "tell me when the receipt arrives," that becomes a Wait
with a deadline. Lantern wakes the conversation when it happens — and tells
you when the deadline passes without it. Waits never expire silently, and an
event the agent caused itself never counts as arrival.

<p align="center">
  <img src="assets/readme/wait.svg" width="860" alt="Wait trigger flow">
</p>
<p align="center"><sub><a href="assets/readme/wait.excalidraw">Excalidraw source</a></sub></p>

## Architecture

<p align="center">
  <a href="https://htmlpreview.github.io/?https://github.com/Clark934/lantern/blob/main/docs/architecture.html"><img src="assets/readme/architecture-archify.svg" width="860" alt="Lantern architecture — click for the interactive version"></a>
</p>
<p align="center"><sub><a href="https://htmlpreview.github.io/?https://github.com/Clark934/lantern/blob/main/docs/architecture.html">Interactive version</a> · <a href="docs/architecture.json">Diagram source (Archify JSON)</a> · <a href="assets/readme/architecture.excalidraw">Excalidraw source</a></sub></p>

Two pieces on purpose: the plugin sits on the tool-call path where
interception must happen; the daemon owns history and state where the agent
cannot reach. The coupling to the host is deliberately small — trusted tool
policy, session events, and the memory file format — so the host stays
replaceable.

## Status

Early. Kill test first: eight red-team cases (exec bypass, skill scripts,
MCP writes, direct memory deletion, patrol messaging, fail-closed behavior,
exec writing memory under hardened config, whole-file overwrite) must all
block before this grows product surface. The core logic — net-deletion diff,
record protocol, patrol allowlist, Wait deadlines, tidy-up validation — is
implemented as tested pure functions; host wiring lands behind the kill test.

## Quick start

Requires Node.js 24+.

```bash
git clone https://github.com/Clark934/lantern.git
cd lantern
npm test
```

Host installation (hardened OpenClaw config, daemon user, plugin enable)
arrives with the kill-test milestone.

## License

MIT © Siyao Chen
