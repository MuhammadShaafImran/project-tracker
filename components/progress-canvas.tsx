"use client";

import Link from "next/link";
import { useState } from "react";

/**
 * Project progress map — an open canvas of dotted tracks.
 *
 * Each lane is a project. Milestones are dotted points along the rail, the
 * solid segment is what is already delivered, and small arrow packets travel
 * the rail to show that tracking is live. Selecting a lane opens its milestone
 * detail underneath. Purely presentational: the numbers arrive as props.
 */

export type CanvasTrackState = "active" | "risk" | "hold" | "done";

export type CanvasMilestone = {
  id: string;
  title: string;
  dueLabel: string;
  done: boolean;
};

export type CanvasTrack = {
  id: string;
  title: string;
  state: CanvasTrackState;
  percent: number;
  schedule: string;
  due: string;
  lead: string;
  people: string[];
  tasks: string;
  milestones: CanvasMilestone[];
};

type Filter = "all" | "active" | "risk" | "done";

const FILTERS: { id: Filter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "active", label: "In progress" },
  { id: "risk", label: "At risk" },
  { id: "done", label: "Done" },
];

function initialsOf(name: string): string {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();
}

function matches(track: CanvasTrack, filter: Filter): boolean {
  if (filter === "all") return true;
  if (filter === "done") return track.state === "done";
  if (filter === "risk") return track.state === "risk";
  return track.state === "active" || track.state === "hold";
}

export function ProjectProgressCanvas({
  tracks,
  hint,
}: {
  tracks: CanvasTrack[];
  hint?: string;
}) {
  const [filter, setFilter] = useState<Filter>("all");
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const filtered = tracks.filter((track) => matches(track, filter));
  const selected = filtered.find((track) => track.id === selectedId) ?? filtered[0] ?? null;

  return (
    <section className="card canvas-card">
      <header className="canvas-head">
        <div>
          <div className="row" style={{ gap: 9 }}>
            <span className="canvas-live" aria-hidden="true" />
            <p className="card-title">Project progress map</p>
            <span className="canvas-tag">Live</span>
          </div>
          <p className="list-meta" style={{ marginTop: 4 }}>
            {hint ?? "Milestones as dotted points, delivered work as the solid track."}
          </p>
        </div>
        <div className="segmented canvas-tabs" role="tablist" aria-label="Filter progress tracks">
          {FILTERS.map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={filter === item.id}
              data-active={filter === item.id}
              onClick={() => {
                setFilter(item.id);
                setSelectedId(null);
              }}
            >
              {item.label}
            </button>
          ))}
        </div>
      </header>

      {filtered.length === 0 ? (
        <p className="list-meta" style={{ padding: "18px 8px" }}>
          No projects in this view yet.
        </p>
      ) : (
        <>
          <div className="canvas-scroll">
            <div className="canvas-board">
              {filtered.map((track) => {
                const count = track.milestones.length;
                const isSelected = selected?.id === track.id;
                return (
                  <button
                    key={track.id}
                    type="button"
                    className="canvas-lane"
                    data-selected={isSelected}
                    aria-pressed={isSelected}
                    onClick={() => setSelectedId(track.id)}
                    aria-label={`${track.title}: ${track.percent}% complete, ${track.tasks}, ${track.schedule}`}
                  >
                    <span className="canvas-lane-label">
                      <span className="canvas-lane-title">{track.title}</span>
                      <span className="list-meta">
                        {track.lead} · {track.schedule}
                      </span>
                    </span>

                    <span className="canvas-rail">
                      <span className="canvas-base" aria-hidden="true" />

                      {track.milestones.map((milestone, index) => (
                        <span
                          key={milestone.id}
                          className="canvas-dot"
                          data-done={milestone.done}
                          style={{
                            left: `${2 + (index / Math.max(1, count - 1)) * 94}%`,
                          }}
                          title={`${milestone.title} · ${milestone.dueLabel}`}
                        />
                      ))}

                      <span
                        className="canvas-fill"
                        style={{ width: `calc(${Math.max(track.percent, 2)}% - 2px)` }}
                        aria-hidden="true"
                      />
                      <span
                        className="canvas-now"
                        style={{ left: `${Math.min(98, Math.max(2, track.percent))}%` }}
                        aria-hidden="true"
                      />

                      <span
                        className="canvas-chip"
                        data-state={track.state}
                        style={{ left: `${Math.min(88, Math.max(12, track.percent))}%` }}
                      >
                        <span className="canvas-chip-avatars" aria-hidden="true">
                          {track.people.slice(0, 2).map((person) => (
                            <span key={person} className="canvas-chip-avatar">
                              {initialsOf(person)}
                            </span>
                          ))}
                        </span>
                        <span className="canvas-chip-text">{track.tasks}</span>
                        <strong>{track.percent}%</strong>
                      </span>

                      <span className="canvas-packet" aria-hidden="true" />
                      <span className="canvas-packet canvas-packet-b" aria-hidden="true" />
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="canvas-foot">
            <div className="canvas-legend">
              <span>
                <span className="canvas-legend-dot" /> Milestone
              </span>
              <span>
                <span className="canvas-legend-line" /> Delivered
              </span>
              <span>
                <span className="canvas-legend-arrow" /> Live tracking
              </span>
            </div>
            <span className="list-meta">Due {selected?.due ?? "—"}</span>
          </div>

          {selected ? (
            <div className="canvas-detail" key={selected.id}>
              <div className="row-between" style={{ alignItems: "flex-start", gap: 12 }}>
                <div style={{ minWidth: 0 }}>
                  <p className="card-title">{selected.title}</p>
                  <p className="list-meta" style={{ marginTop: 2 }}>
                    Lead {selected.lead} · {selected.tasks} · due {selected.due}
                  </p>
                </div>
                <div className="row" style={{ gap: 8 }}>
                  <Link href={`/projects/${selected.id}`} className="btn btn-outline btn-sm">
                    Open project
                  </Link>
                </div>
              </div>

              <div className="row" style={{ marginTop: 14, gap: 8 }}>
                {selected.people.slice(0, 5).map((person) => (
                  <span key={person} className="canvas-person" title={person}>
                    {initialsOf(person)}
                  </span>
                ))}
                {selected.people.length > 5 ? (
                  <span className="list-meta">+{selected.people.length - 5}</span>
                ) : null}
                {selected.people.length === 0 ? (
                  <span className="list-meta">No interns assigned yet</span>
                ) : null}
              </div>

              {selected.milestones.length === 0 ? (
                <p className="list-meta" style={{ marginTop: 14 }}>
                  No milestones on this project yet.
                </p>
              ) : (
                <ol className="canvas-milestones">
                  {selected.milestones.map((milestone) => (
                    <li key={milestone.id} data-done={milestone.done}>
                      <span className="canvas-milestone-title">{milestone.title}</span>
                      <span className="list-meta" style={{ display: "block" }}>
                        {milestone.done ? "Complete" : milestone.dueLabel}
                      </span>
                    </li>
                  ))}
                </ol>
              )}
            </div>
          ) : null}
        </>
      )}
    </section>
  );
}
