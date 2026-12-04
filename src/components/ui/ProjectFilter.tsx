"use client";

import { useEffect, useRef, useSyncExternalStore, type ReactNode } from "react";
import { track } from "@/components/Analytics";

export type FilterOption = { key: string; label: string; count: number };

/**
 * Filter buttons for the /projects hub (Dec 2026 review D1).
 *
 * Progressive enhancement: every card is in the server-rendered HTML with a
 * data-cats attribute, and nothing is hidden until a visitor picks a filter, so
 * search engines (and visitors without JavaScript) always see all case studies.
 * Choosing a filter only toggles the `hidden` attribute. The choice is mirrored
 * in the URL hash (#loft-conversions etc.) so a filtered view can be linked.
 */
export function ProjectFilter({
  options,
  children,
}: {
  options: FilterOption[];
  children: ReactNode;
}) {
  // The URL hash is the single source of truth, so a filtered view can be linked
  // and the server render (no hash) always shows every card.
  const hash = useSyncExternalStore(subscribeHash, readHash, () => "");
  const active = options.some((o) => o.key === hash) ? hash : "all";
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = listRef.current;
    if (!root) return;
    root.querySelectorAll<HTMLElement>("[data-cats]").forEach((el) => {
      const cats = (el.dataset.cats ?? "").split(" ");
      el.hidden = active !== "all" && !cats.includes(active);
    });
  }, [active]);

  function choose(key: string) {
    // Standing rule: every new control reports to the admin Events view.
    track("projects_filter", { filter: key });
    const url = key === "all" ? window.location.pathname : `${window.location.pathname}#${key}`;
    window.history.replaceState(null, "", url);
    // replaceState does not fire hashchange, so tell the store ourselves.
    window.dispatchEvent(new HashChangeEvent("hashchange"));
  }

  const current = options.find((o) => o.key === active) ?? options[0];

  return (
    <>
      <div role="group" aria-label="Filter case studies by type" className="flex flex-wrap gap-2.5">
        {options.map((o) => {
          const on = o.key === active;
          return (
            <button
              key={o.key}
              type="button"
              aria-pressed={on}
              onClick={() => choose(o.key)}
              className={
                "inline-flex min-h-11 items-center gap-2 rounded-full border px-4 py-2 text-sm font-medium transition-colors " +
                (on
                  ? "border-accent-strong bg-accent-strong text-white"
                  : "border-line bg-paper-card text-ink-soft hover:border-accent hover:text-accent-strong")
              }
            >
              {o.label}
              <span className={on ? "text-white/80" : "text-muted"}>{o.count}</span>
            </button>
          );
        })}
      </div>
      <p className="sr-only" aria-live="polite">
        {active === "all"
          ? `Showing all ${current.count} case studies`
          : `Showing ${current.count} ${current.label.toLowerCase()}`}
      </p>
      <div ref={listRef} className="mt-8">
        {children}
      </div>
    </>
  );
}

function subscribeHash(onChange: () => void) {
  window.addEventListener("hashchange", onChange);
  return () => window.removeEventListener("hashchange", onChange);
}

function readHash() {
  return window.location.hash.replace("#", "");
}
