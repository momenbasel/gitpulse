import type { PR } from "./types";

export type Lane = "all" | "mine" | "waiting" | "ready" | "stale";
export type Sort = "priority" | "idle" | "smallest" | "newest";

export function activePulls(prs: PR[]) {
  return prs.filter((pr) => pr.bucket !== "done");
}

export function matchPulls(active: PR[], query: string, repo: string, hideDrafts: boolean) {
  const terms = query.toLowerCase().trim().split(/\s+/).filter(Boolean);
  return active.filter((pr) => {
    if ((repo && pr.repo !== repo) || (hideDrafts && pr.draft)) return false;
    if (!terms.length) return true;
    const text = [
      pr.repo, pr.title, pr.reason, `@${pr.lastActivityBy ?? ""}`,
      ...pr.labels.map((label) => label.name),
    ].join(" ").toLowerCase();
    return terms.every((term) =>
      /^#?\d+$/.test(term) ? String(pr.number) === term.replace(/^#/, "") : text.includes(term)
    );
  });
}

export function inLane(pr: PR, lane: Lane) {
  if (lane === "stale") return pr.stale;
  return lane === "all" || pr.bucket === lane;
}

export function sortedLane(matches: PR[], lane: Lane, sort: Sort) {
  return matches.filter((pr) => inLane(pr, lane)).sort((a, b) => {
    const order =
      sort === "smallest" ? (a.additions + a.deletions) - (b.additions + b.deletions) :
      sort === "newest" ? Date.parse(b.createdAt) - Date.parse(a.createdAt) :
      sort === "idle" ? b.idleDays - a.idleDays : 0;
    return order || b.priority - a.priority || b.idleDays - a.idleDays;
  });
}
