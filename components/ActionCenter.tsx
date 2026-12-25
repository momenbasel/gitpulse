"use client";

import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { motion } from "motion/react";
import type { PR } from "@/lib/types";
import {
  AlertIcon,
  RepoIcon,
  ClockIcon,
  CheckIcon,
  CommentIcon,
  EyeIcon,
  ArrowUpRightIcon,
} from "@/lib/octicons";
import { compact, ago, bucketColor } from "@/lib/format";
import { activePulls, inLane, matchPulls, sortedLane, type Lane, type Sort } from "@/lib/triage";
import SectionHeader from "@/components/SectionHeader";

const reviewVerb = (state: string | null): string => {
  if (state === "APPROVED") return "approved";
  if (state === "CHANGES_REQUESTED") return "requested changes";
  if (state === "DISMISSED") return "dismissed review";
  return "reviewed";
};
const reviewColor = (state: string | null): string => {
  if (state === "APPROVED") return "var(--color-open)";
  if (state === "CHANGES_REQUESTED") return "var(--color-attention)";
  return "var(--color-fg-subtle)";
};

interface TabDef {
  key: Lane;
  label: string;
  color: string;
}

const TABS: TabDef[] = [
  { key: "all", label: "All", color: "var(--color-fg)" },
  { key: "mine", label: "Needs you", color: "var(--color-attention)" },
  { key: "waiting", label: "Waiting", color: "var(--color-accent)" },
  { key: "ready", label: "Ready", color: "var(--color-open)" },
  { key: "stale", label: "Stale", color: "var(--color-attention)" },
];

export default function ActionCenter({ prs }: { prs: PR[] }) {
  const [tab, setTab] = useState<Lane>("all");
  const [query, setQuery] = useState("");
  const [repo, setRepo] = useState("");
  const [hideDrafts, setHideDrafts] = useState(false);
  const [sort, setSort] = useState<Sort>("priority");
  const search = useRef<HTMLInputElement>(null);
  const results = useRef<HTMLDivElement>(null);
  const active = useMemo(() => activePulls(prs), [prs]);
  const repos = useMemo(() => [...new Set(active.map((pr) => pr.repo))].sort(), [active]);
  const matches = useMemo(
    () => matchPulls(active, query, repo, hideDrafts),
    [active, query, repo, hideDrafts]
  );
  const filtered = useMemo(() => sortedLane(matches, tab, sort), [matches, tab, sort]);
  const changed = query || repo || hideDrafts || sort !== "priority" || tab !== "all";

  useLayoutEffect(() => {
    if (results.current) results.current.scrollTop = 0;
  }, [filtered]);

  function reset() {
    setQuery("");
    setRepo("");
    setHideDrafts(false);
    setSort("priority");
    setTab("all");
    search.current?.focus();
  }

  return (
    <section aria-label="Action center" className="card min-w-0 p-4 sm:p-6">
      <SectionHeader
        index="02"
        title="Action center"
        hint="Open pull requests and drafts"
        icon={<AlertIcon size={14} />}
        iconColor="var(--color-attention)"
      />

      <div className="mt-5 grid grid-cols-2 gap-2 lg:grid-cols-[minmax(0,1fr)_minmax(0,15rem)_11rem_auto]">
        <input
          type="search"
          ref={search}
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          aria-label="Search pull requests"
          placeholder="Title, repo, #PR, label, @user"
          className="col-span-2 min-w-0 rounded-md border border-border bg-canvas-inset px-3 py-2 text-sm text-fg placeholder:text-fg-muted lg:col-span-1"
        />
        <select
          value={repo}
          onChange={(event) => setRepo(event.target.value)}
          aria-label="Repository"
          className="min-w-0 truncate rounded-md border border-border bg-canvas px-2 py-2 text-sm text-fg"
        >
          <option value="">All repos</option>
          {repos.map((name) => <option key={name}>{name}</option>)}
        </select>
        <select
          value={sort}
          onChange={(event) => setSort(event.target.value as Sort)}
          aria-label="Sort pull requests"
          className="min-w-0 rounded-md border border-border bg-canvas px-2 py-2 text-sm text-fg"
        >
          <option value="priority">Priority</option>
          <option value="idle">Longest idle</option>
          <option value="smallest">Fewest changes</option>
          <option value="newest">Newest first</option>
        </select>
        <label className="col-span-2 flex cursor-pointer items-center gap-2 py-2 text-sm text-fg-muted lg:col-span-1 lg:pl-2">
          <input type="checkbox" checked={hideDrafts} onChange={(e) => setHideDrafts(e.target.checked)} className="size-4 accent-accent" />
          Hide drafts
        </label>
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-b border-border-muted">
        <div className="flex flex-wrap gap-x-4 gap-y-2" role="group" aria-label="PR status">
          {TABS.map((t) => {
            const selected = tab === t.key;
            const count = matches.filter((pr) => inLane(pr, t.key)).length;
            return (
              <button
                key={t.key}
                type="button"
                aria-pressed={selected}
                onClick={() => setTab(t.key)}
                className="relative flex items-center gap-1.5 py-2.5 text-sm font-medium transition-colors"
                style={{ color: selected ? t.color : "var(--color-fg-muted)" }}
              >
                <span>{t.label}</span>
                <span
                  className="mono text-xs leading-none"
                  style={{ color: selected ? t.color : "var(--color-fg-muted)" }}
                >
                  {count}
                </span>
                {selected && (
                  <motion.span
                    layoutId="action-tab-underline"
                    className="absolute inset-x-0 -bottom-px h-[2px]"
                    style={{ background: t.color }}
                    transition={{ type: "spring", stiffness: 420, damping: 34 }}
                  />
                )}
              </button>
            );
          })}
        </div>
        <div className="flex items-center gap-3 pb-2 sm:pb-0">
          <span role="status" className="mono text-xs text-fg-muted">
            {filtered.length} of {active.length} PRs
          </span>
          {changed && <button type="button" className="text-sm text-accent hover:underline" onClick={reset}>Reset</button>}
        </div>
      </div>

      {/* Column header (desktop) — the register key */}
      {filtered.length > 0 && (
        <div className="hidden items-center gap-3 border-b border-border-muted px-2 py-2 sm:flex">
          <span className="label-caps w-8 shrink-0 !text-[9px]">n°</span>
          <span className="label-caps hidden w-40 shrink-0 !text-[9px] lg:block">
            signal
          </span>
          <span className="label-caps min-w-0 flex-1 !text-[9px]">pull request</span>
          <span className="label-caps w-32 shrink-0 !text-[9px] text-right md:w-48">
            idle / age <span className="hidden md:inline">/ ±lines</span>
          </span>
          <span className="w-4 shrink-0" />
        </div>
      )}

      {/* Register — hairline-divided rows, no boxes */}
      <div ref={results} className="max-h-[30rem] overflow-y-auto">
        {filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-2 py-12 text-center">
            {active.length === 0 ? (
              <>
                <span className="text-open"><CheckIcon size={28} /></span>
                <p className="font-medium">No open pull requests</p>
              </>
            ) : (
              <>
                <p className="font-medium">No matches in this view</p>
                <button type="button" onClick={reset} className="text-sm text-accent underline">
                  Show all {active.length} pull requests
                </button>
              </>
            )}
          </div>
        ) : (
          filtered.map((item, i) => {
            const color = bucketColor(item.bucket);
            return (
              <a
                key={`${item.repo}#${item.number}`}
                href={item.url}
                target="_blank"
                rel="noreferrer"
                className="group flex items-center gap-2 border-b border-border-muted px-1 py-3 transition-colors hover:bg-surface-2/50 focus-visible:-outline-offset-2 sm:gap-3 sm:px-2"
                aria-label={`PR #${item.number} in ${item.repo}: ${item.title}, ${item.reason}, idle ${item.idleDays} days`}
              >
                {/* index — carries the bucket color, like an edition number */}
                <span
                  className="mono hidden w-8 shrink-0 text-[11px] font-semibold sm:block"
                  style={{ color }}
                >
                  {String(i + 1).padStart(2, "0")}
                </span>
                <span
                  title={item.reason}
                  className="hidden w-40 shrink-0 text-xs font-medium lg:inline-block"
                  style={{ color }}
                >
                  {item.reason}
                </span>
                {/* Main */}
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 text-fg-muted text-xs">
                    <RepoIcon size={12} className="shrink-0" />
                    <span className="truncate">{item.repo}</span>
                    {item.private && (
                      <svg
                        viewBox="0 0 16 16"
                        width={10}
                        height={10}
                        fill="currentColor"
                        aria-hidden="true"
                        className="shrink-0 text-fg-subtle"
                      >
                        <path d="M4 4a4 4 0 0 1 8 0v2h.25c.966 0 1.75.784 1.75 1.75v5.5A1.75 1.75 0 0 1 12.25 15h-8.5A1.75 1.75 0 0 1 2 13.25v-5.5C2 6.784 2.784 6 3.75 6H4Zm6.5 2V4a2.5 2.5 0 1 0-5 0v2Z" />
                      </svg>
                    )}
                    <span className="mono shrink-0 text-fg-subtle">
                      #{item.number}
                    </span>
                  </div>
                  <p className="line-clamp-2 break-words text-fg font-medium underline decoration-transparent underline-offset-[3px] transition-colors group-hover:decoration-fg-muted">
                    {item.title}
                  </p>
                  <p className="mt-1 text-xs lg:hidden" style={{ color }}>{item.reason}</p>
                  {item.lastActivityAt ? (
                    <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-fg-subtle">
                      {item.lastActivityKind === "review" ? (
                        <span style={{ color: reviewColor(item.lastActivityState) }}>
                          <EyeIcon size={11} />
                        </span>
                      ) : (
                        <CommentIcon size={11} className="shrink-0" />
                      )}
                      <span className="truncate">
                        {item.lastActivityKind === "review" ? (
                          <span style={{ color: reviewColor(item.lastActivityState) }}>
                            {reviewVerb(item.lastActivityState)}
                          </span>
                        ) : (
                          "last comment"
                        )}{" "}
                        {item.lastActivityBy && (
                          <span className="text-fg-muted">@{item.lastActivityBy}</span>
                        )}{" "}
                        · {ago(item.lastActivityDays)}
                      </span>
                    </div>
                  ) : (
                    <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-fg-subtle/70">
                      <CommentIcon size={11} className="shrink-0" />
                      <span>no replies yet</span>
                    </div>
                  )}
                </div>
                {/* Meta — fixed-width tabular register */}
                <div className="mono flex shrink-0 items-center justify-end gap-3 text-xs text-fg-muted sm:w-32 md:w-48">
                  <span className="flex w-12 shrink-0 items-center justify-end gap-1">
                    {item.stale && (
                      <span style={{ color: "var(--color-attention)" }}>
                        <ClockIcon size={10} />
                      </span>
                    )}
                    <span className="text-fg-muted">{item.idleDays}d</span>
                  </span>
                  <span className="hidden w-10 shrink-0 text-right sm:inline">
                    {item.ageDays}d
                  </span>
                  <span className="hidden w-[4.5rem] shrink-0 whitespace-nowrap text-right md:inline">
                    <span style={{ color: "var(--color-open)" }}>
                      +{compact(item.additions)}
                    </span>{" "}
                    <span style={{ color: "var(--color-closed)" }}>
                      -{compact(item.deletions)}
                    </span>
                  </span>
                </div>
                {/* Arrow — whole row is the link */}
                <span className="hidden w-4 shrink-0 place-items-center text-fg-subtle opacity-0 sm:grid transition-all duration-200 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-fg group-hover:opacity-100">
                  <ArrowUpRightIcon size={13} />
                </span>
              </a>
            );
          })
        )}
      </div>
    </section>
  );
}
