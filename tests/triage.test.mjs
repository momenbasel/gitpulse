import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { activePulls, matchPulls, sortedLane } from "../lib/triage.ts";

const demo = JSON.parse(readFileSync(new URL("../public/demo.json", import.meta.url), "utf8"));
const first = {
  ...demo.prs[0], number: 12, repo: "team/api", title: "Handle large payloads", labels: [{ name: "Bug" }],
  priority: 2, bucket: "mine", draft: true, stale: true, idleDays: 34, additions: 3, deletions: 1,
  createdAt: "2026-01-01", lastActivityBy: "alex",
};
const second = {
  ...first, repo: "team/web", title: "Update header", priority: 5, bucket: "ready", draft: false,
  stale: false, idleDays: 1, deletions: 7, createdAt: "2026-03-01", labels: [], lastActivityBy: null,
};
const prs = [first, second];

test("all active PRs are reachable, independent of the preview limit", () => {
  const active = activePulls(demo.prs);
  assert.equal(active.length, demo.triage.activeTotal);
  assert.equal(active.filter((p) => p.stale).length, demo.triage.stale);
  assert.equal(active.some((p) => p.status === "closed" || p.status === "merged"), false);
  assert.equal(activePulls(Array.from({ length: 60 }, (_, i) => ({ ...first, number: i }))).length, 60);
});

test("number lookups keep identical numbers from different repositories distinct", () => {
  assert.deepEqual(matchPulls(prs, "#12", "", false), prs);
  assert.deepEqual(matchPulls(prs, "12", "team/web", false), [second]);
  assert.deepEqual(matchPulls(prs, "#1", "", false), []);
});

test("terms, repository and draft filters combine", () => {
  assert.deepEqual(matchPulls(prs, "  @Alex  BUG api  PAYLOAD ", "", false), [first]);
  assert.deepEqual(matchPulls(prs, "  @Alex  BUG api  PAYLOAD ", "", true), []);
  assert.deepEqual(matchPulls(prs, "  ", "", true), [second]);
});

test("stale is independent of the main status", () => {
  assert.deepEqual(sortedLane(prs, "mine", "priority"), [first]);
  assert.deepEqual(sortedLane(prs, "stale", "priority"), [first]);
  assert.deepEqual(sortedLane(prs, "ready", "priority"), [second]);
  assert.deepEqual(sortedLane(prs, "waiting", "priority"), []);
});

test("sorting respects changed line totals and dates without moving the source rows", () => {
  assert.deepEqual(sortedLane(prs, "all", "priority"), [second, first]);
  assert.deepEqual(sortedLane(prs, "all", "idle"), [first, second]);
  assert.deepEqual(sortedLane(prs, "all", "newest"), [second, first]);
  assert.deepEqual(sortedLane(prs, "all", "smallest"), [first, second]);
  assert.equal(prs[0], first);
});
