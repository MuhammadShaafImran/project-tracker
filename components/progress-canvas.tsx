"use client";

import Link from "next/link";
import { Fragment, useMemo, useState } from "react";
import { formatDate } from "@/lib/format";

/**
 * Project progress canvas — the whole project process on one rail.
 *
 * Every milestone is a checkpoint on a dated rail (start → expected end). The
 * solid segment is delivered work and an animated packet shows tracking is
 * live. When delivery is behind plan, each unfinished checkpoint also gets a
 * hollow "projected" marker at the date it will land at the current pace,
 * joined to its planned position by a dashed slip line. Selecting a checkpoint
 * opens its complete detail: dates, task breakdown and status.
 */

export type CanvasTrackState = "active" | "risk" | "hold" | "done";

export type CanvasMilestoneTask = {
  id: string;
  title: string;
  status: string;
  dueLabel: string;
  assignee: string | null;
};

export type CanvasMilestone = {
  id: string;
  title: string;
  dueLabel: string;
  dueDate: string | null;
  done: boolean;
  percent: number;
  total: number;
  doneCount: number;
  status: string;
  tasks: CanvasMilestoneTask[];
};

export type CanvasTrack = {
  id: string;
  title: string;
  state: CanvasTrackState;
  percent: number;
  schedule: string;
  due: string;
  startDate: string;
  expectedEndDate: string;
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

const DAY = 86_400_000;

function initialsOf(name: string): string {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();
}

function dateOf(value: string | null | undefined): Date | null {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function daysBetween(from: Date, to: Date): number {
  return Math.round((to.getTime() - from.getTime()) / DAY);
}

function matches(track: CanvasTrack, filter: Filter): boolean {
  if (filter === "all") return true;
  if (filter === "done") return track.state === "done";
  if (filter === "risk") return track.state === "risk";
  return track.state === "active" || track.state === "hold";
}

type Projection = {
  start: Date;
  expected: Date;
  today: Date;
  projectedEnd: Date;
  slipDays: number;
  railEnd: Date;
  expectedAt: number;
  todayAt: number;
  projectedAt: number;
  percentAt: number;
};

function projectionOf(track: CanvasTrack, today: Date): Projection {
  const start = dateOf(track.startDate) ?? today;
  const expected = dateOf(track.expectedEndDate) ?? today;
  const plannedDays = Math.max(7, daysBetween(start, expected));
  const elapsed = Math.max(0, Math.min(plannedDays, daysBetween(start, today)));
  const started = today.getTime() >= start.getTime();
  const completed = track.state === "done";

  // Delivery pace: percent of the project finished per elapsed day. With no
  // evidence yet, the plan is the projection.
  const pace = started && elapsed > 0 && track.percent > 0 ? track.percent / elapsed : 0;
  const remaining = Math.max(0, 100 - track.percent);
  const extraDays = pace > 0 && !completed ? Math.min(90, Math.round(remaining / pace)) : 0;
  const projectedEnd = completed || !started ? expected : new Date(today.getTime() + extraDays * DAY);
  const slipDays = completed || !started ? 0 : Math.max(0, Math.min(90, daysBetween(expected, projectedEnd)));

  const railEnd = new Date(Math.max(expected.getTime(), projectedEnd.getTime(), today.getTime()));
  const span = Math.max(1, railEnd.getTime() - start.getTime());
  const at = (date: Date) =>
    Math.max(1.5, Math.min(98.5, ((date.getTime() - start.getTime()) / span) * 100));

  return {
    start,
    expected,
    today,
    projectedEnd,
    slipDays,
    railEnd,
    expectedAt: at(expected),
    todayAt: at(today),
    projectedAt: at(projectedEnd),
    percentAt: Math.max(2, Math.min(98.5, track.percent)),
  };
}

export function ProjectProgressCanvas({
  tracks,
  hint,
  today = new Date().toISOString(),
}: {
  tracks: CanvasTrack[];
  hint?: string;
  today?: string;
}) {
  const [filter, setFilter] = useState<Filter>("all");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [milestoneId, setMilestoneId] = useState<string | null>(null);

  const now = useMemo(() => dateOf(today) ?? new Date(), [today]);
  const filtered = tracks.filter((track) => matches(track, filter));
  const selected = filtered.find((track) => track.id === selectedId) ?? filtered[0] ?? null;
  const activeMilestone =
    selected?.milestones.find((milestone) => milestone.id === milestoneId) ?? null;
  const activeIndex = activeMilestone
    ? selected?.milestones.findIndex((milestone) => milestone.id === activeMilestone.id) ?? -1
    : -1;
  const selectedPlan = selected ? projectionOf(selected, now) : null;

  const selectProject = (id: string) => {
    setSelectedId(id);
    setMilestoneId(null);
  };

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
            {hint ??
              "The full process from kick-off to delivery. Click any checkpoint for its detail."}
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
                setMilestoneId(null);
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
                const plan = projectionOf(track, now);
                const isSelected = selected?.id === track.id;
                const count = track.milestones.length;

                return (
                  <div
                    key={track.id}
                    className="canvas-lane"
                    data-selected={isSelected}
                    data-state={track.state}
                  >
                    <button
                      type="button"
                      className="canvas-lane-head"
                      aria-pressed={isSelected}
                      onClick={() => selectProject(track.id)}
                    >
                      <span className="canvas-lane-title">{track.title}</span>
                      <span className="list-meta canvas-lane-meta">
                        {track.lead} · {track.schedule}
                      </span>
                      <span className="canvas-lane-tags">
                        <span className="canvas-state" data-state={track.state}>
                          {track.percent}%
                        </span>
                        {plan.slipDays > 0 ? (
                          <span className="canvas-slip-tag">+{plan.slipDays}d projected</span>
                        ) : (
                          <span className="list-meta">On plan</span>
                        )}
                      </span>
                    </button>

                    <div className="canvas-rail" data-state={track.state}>
                      <span className="canvas-base" aria-hidden="true" />
                      <span
                        className="canvas-fill"
                        style={{ width: `${plan.percentAt}%` }}
                        aria-hidden="true"
                      />

                      <span
                        className="canvas-plan"
                        style={{ left: `${plan.expectedAt}%` }}
                        title={`Plan finish · ${formatDate(plan.expected)}`}
                        aria-hidden="true"
                      />
                      <span
                        className="canvas-now"
                        style={{ left: `${plan.todayAt}%` }}
                        title={`Today · ${formatDate(plan.today)}`}
                        aria-hidden="true"
                      >
                        <span className="canvas-now-label">Today</span>
                      </span>

                      {plan.slipDays > 0 ? (
                        <span
                          className="canvas-projected-end"
                          style={{ left: `${plan.projectedAt}%` }}
                          title={`Projected finish ${formatDate(plan.projectedEnd)} · ${plan.slipDays} days late`}
                          aria-hidden="true"
                        >
                          <span className="canvas-projected-label">
                            Projected {formatDate(plan.projectedEnd)}
                          </span>
                        </span>
                      ) : null}

                      {track.milestones.map((milestone, index) => {
                        const due = dateOf(milestone.dueDate);
                        const left = due
                          ? Math.max(
                              2,
                              Math.min(
                                98,
                                ((due.getTime() - plan.start.getTime()) /
                                  Math.max(1, plan.railEnd.getTime() - plan.start.getTime())) *
                                  100,
                              ),
                            )
                          : 2 + (index / Math.max(1, count - 1)) * 94;
                        // A finished checkpoint sits where it actually landed;
                        // an open one slides to its projected date at this pace.
                        const projectedDate =
                          !milestone.done && plan.slipDays > 0 && due
                            ? new Date(
                                due.getTime() +
                                  Math.round((plan.slipDays * (index + 1)) / Math.max(1, count)) * DAY,
                              )
                            : null;
                        const projectedLeft = projectedDate
                          ? Math.max(
                              2,
                              Math.min(
                                99,
                                ((projectedDate.getTime() - plan.start.getTime()) /
                                  Math.max(1, plan.railEnd.getTime() - plan.start.getTime())) *
                                  100,
                              ),
                            )
                          : null;
                        const isActive = activeMilestone?.id === milestone.id && isSelected;

                        return (
                          <Fragment key={milestone.id}>
                          <span
                            className="canvas-checkpoint"
                            style={{ left: `${left}%` }}
                            data-row={index % 2}
                          >
                            <button
                              type="button"
                              className="canvas-node"
                              data-done={milestone.done}
                              data-active={isActive}
                              data-late={Boolean(projectedDate) && plan.slipDays > 0}
                              aria-pressed={isActive}
                              aria-label={`Checkpoint ${index + 1}, ${milestone.title}: ${
                                milestone.done
                                  ? "complete"
                                  : `${milestone.percent}% complete, due ${milestone.dueLabel}`
                              }`}
                              title={`${milestone.title} · ${milestone.dueLabel}`}
                              onClick={() => {
                                setSelectedId(track.id);
                                setMilestoneId(isActive ? null : milestone.id);
                              }}
                            >
                              <span aria-hidden="true">
                                {milestone.done ? "✓" : index + 1}
                              </span>
                            </button>
                            <span className="canvas-node-label" aria-hidden="true">
                              {milestone.title}
                            </span>
                          </span>
                          {projectedLeft !== null ? (
                            <>
                              <span
                                className="canvas-slip-line"
                                style={{
                                  left: `${Math.min(left, projectedLeft)}%`,
                                  width: `${Math.abs(projectedLeft - left)}%`,
                                }}
                                aria-hidden="true"
                              />
                              <span
                                className="canvas-ghost"
                                style={{ left: `${projectedLeft}%` }}
                                title={`Projected ${formatDate(projectedDate)} at the current pace`}
                                aria-hidden="true"
                              />
                            </>
                          ) : null}
                          </Fragment>
                        );
                      })}

                      <span className="canvas-packet" aria-hidden="true" />
                      <span className="canvas-packet canvas-packet-b" aria-hidden="true" />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="canvas-foot">
            <div className="canvas-legend">
              <span>
                <span className="canvas-legend-dot" /> Checkpoint
              </span>
              <span>
                <span className="canvas-legend-line" /> Delivered
              </span>
              <span>
                <span className="canvas-legend-ghost" /> Projected
              </span>
              <span>
                <span className="canvas-legend-now" /> Today
              </span>
              <span>
                <span className="canvas-legend-arrow" /> Live tracking
              </span>
            </div>
            <span className="list-meta">
              {selected ? `${selected.milestones.length} checkpoints · due ${selected.due}` : "—"}
            </span>
          </div>

          {selected && selectedPlan && activeMilestone ? (
            <div className="canvas-detail" key={`${selected.id}-${activeMilestone.id}`}>
              <div className="row-between" style={{ alignItems: "flex-start", gap: 12 }}>
                <div style={{ minWidth: 0 }}>
                  <p className="eyebrow">
                    {selected.title} · checkpoint {activeIndex + 1} of {selected.milestones.length}
                  </p>
                  <p className="card-title" style={{ marginTop: 6 }}>
                    {activeMilestone.title}
                  </p>
                  <p className="list-meta" style={{ marginTop: 2 }}>
                    {activeMilestone.done
                      ? "Complete"
                      : `${activeMilestone.percent}% delivered · ${activeMilestone.doneCount}/${activeMilestone.total} tasks done`}
                  </p>
                </div>
                <div className="row" style={{ gap: 8 }}>
                  <span className="badge badge-neutral" data-status={activeMilestone.status}>
                    {activeMilestone.done ? "Done" : activeMilestone.status.replace("_", " ")}
                  </span>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => setMilestoneId(null)}
                  >
                    All checkpoints
                  </button>
                  <Link href={`/projects/${selected.id}`} className="btn btn-outline btn-sm">
                    Open project
                  </Link>
                </div>
              </div>

              <div className="canvas-detail-grid">
                <div>
                  <p className="canvas-detail-label">Planned</p>
                  <p className="canvas-detail-value">{activeMilestone.dueLabel}</p>
                </div>
                <div>
                  <p className="canvas-detail-label">Projected</p>
                  <p className="canvas-detail-value">
                    {activeMilestone.done
                      ? "Delivered"
                      : selectedPlan.slipDays > 0
                        ? formatDate(
                            new Date(
                              (dateOf(activeMilestone.dueDate)?.getTime() ?? now.getTime()) +
                                Math.round(
                                  (selectedPlan.slipDays * (activeIndex + 1)) /
                                    Math.max(1, selected.milestones.length),
                                ) *
                                  DAY,
                            ),
                          )
                        : activeMilestone.dueLabel}
                  </p>
                </div>
                <div>
                  <p className="canvas-detail-label">Completion</p>
                  <p className="canvas-detail-value">
                    {activeMilestone.doneCount}/{activeMilestone.total} tasks
                  </p>
                </div>
                <div>
                  <p className="canvas-detail-label">Project finish</p>
                  <p className="canvas-detail-value">
                    {selectedPlan.slipDays > 0
                      ? `${formatDate(selectedPlan.projectedEnd)} · +${selectedPlan.slipDays}d`
                      : formatDate(selectedPlan.expected)}
                  </p>
                </div>
              </div>

              {activeMilestone.tasks.length === 0 ? (
                <p className="list-meta" style={{ marginTop: 14 }}>
                  No tasks are attached to this checkpoint yet.
                </p>
              ) : (
                <ul className="canvas-task-list">
                  {activeMilestone.tasks.map((task) => (
                    <li key={task.id} data-status={task.status}>
                      <span className="canvas-task-title">{task.title}</span>
                      <span className="list-meta">
                        {task.assignee ? `${task.assignee} · ` : ""}
                        {task.dueLabel}
                      </span>
                      <span className="badge badge-neutral">{task.status.replace("_", " ")}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ) : selected ? (
            <div className="canvas-detail" key={selected.id}>
              <div className="row-between" style={{ alignItems: "flex-start", gap: 12 }}>
                <div style={{ minWidth: 0 }}>
                  <p className="card-title">{selected.title}</p>
                  <p className="list-meta" style={{ marginTop: 2 }}>
                    Lead {selected.lead} · {selected.tasks} · {formatDate(selected.startDate)} →{" "}
                    {selected.due}
                  </p>
                </div>
                <Link href={`/projects/${selected.id}`} className="btn btn-outline btn-sm">
                  Open project
                </Link>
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
                  No checkpoints on this project yet.
                </p>
              ) : (
                <div className="canvas-checkpoint-list">
                  {selected.milestones.map((milestone, index) => (
                    <button
                      key={milestone.id}
                      type="button"
                      className="canvas-checkpoint-row"
                      data-done={milestone.done}
                      onClick={() => setMilestoneId(milestone.id)}
                    >
                      <span className="canvas-checkpoint-index" aria-hidden="true">
                        {milestone.done ? "✓" : index + 1}
                      </span>
                      <span style={{ minWidth: 0, flex: 1 }}>
                        <span className="canvas-checkpoint-title">{milestone.title}</span>
                        <span className="list-meta" style={{ display: "block" }}>
                          {milestone.dueLabel} · {milestone.doneCount}/{milestone.total} tasks
                        </span>
                      </span>
                      <span className="list-meta">{milestone.percent}%</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          ) : null}
        </>
      )}
    </section>
  );
}
