"use client";

import { Fragment, useState, type ReactNode } from "react";
import { hourLabel, type ActivityBucket, type ActivityGrid } from "@/lib/activity";

/**
 * Time-based activity map — one cell per hour of the working day per weekday.
 * Darker cells mean more people logged in (or more hours, depending on the
 * metric). Hovering or focusing a cell reads out its exact value.
 */
export function ActivityMap({
  grid,
  metric = "people",
  title = "Time-based activity map",
  hint = "When the team is actually logged in, hour by hour.",
  caption,
  action,
}: {
  grid: ActivityGrid;
  metric?: "people" | "hours";
  title?: string;
  hint?: string;
  caption?: string;
  action?: ReactNode;
}) {
  const [active, setActive] = useState<{ day: number; hour: number } | null>(null);

  const hours = Array.from({ length: grid.slots }, (_, index) => grid.startHour + index);
  const max = Math.max(
    1,
    ...grid.buckets.flat().map((bucket) => (metric === "hours" ? bucket.hours : bucket.people)),
  );

  const valueOf = (bucket: ActivityBucket) =>
    metric === "hours"
      ? `${bucket.hours.toFixed(1)} h`
      : `${bucket.people} ${bucket.people === 1 ? "person" : "people"}`;

  const shade = (bucket: ActivityBucket) => {
    const value = metric === "hours" ? bucket.hours : bucket.people;
    if (value <= 0) return undefined;
    const level = Math.max(0.14, Math.min(1, value / max));
    return `rgba(20, 20, 20, ${(0.14 + level * 0.74).toFixed(2)})`;
  };

  const activeBucket = active ? grid.buckets[active.day]?.[active.hour - grid.startHour] : null;
  const activeLabel =
    active && activeBucket
      ? `${grid.days[active.day].label} ${hourLabel(active.hour)} · ${valueOf(activeBucket)}`
      : null;
  const peakOf = (bucket: ActivityBucket) => (metric === "hours" ? bucket.hours : bucket.people);
  let best: { day: number; hour: number; bucket: ActivityBucket } | null = null;
  for (let dayIndex = 0; dayIndex < grid.buckets.length; dayIndex += 1) {
    const row = grid.buckets[dayIndex];
    for (let index = 0; index < row.length; index += 1) {
      const bucket = row[index];
      if (peakOf(bucket) <= 0) continue;
      if (best === null || peakOf(bucket) > peakOf(best.bucket)) {
        best = { day: dayIndex, hour: grid.startHour + index, bucket };
      }
    }
  }

  const peakLabel = best
    ? `Peak ${grid.days[best.day].label} ${hourLabel(best.hour)} · ${valueOf(best.bucket)}`
    : "No completed shifts in this range";

  return (
    <section className="card activity-card">
      <header className="activity-head">
        <div style={{ minWidth: 0 }}>
          <div className="row" style={{ gap: 8 }}>
            <span className="activity-live" aria-hidden="true" />
            <p className="card-title">{title}</p>
          </div>
          <p className="list-meta" style={{ marginTop: 3 }}>
            {hint}
          </p>
        </div>
        <div className="row" style={{ gap: 8 }}>
          {action}
          <span className="chip">{caption ?? "This week"}</span>
        </div>
      </header>

      <div className="activity-scroll">
        <div
          className="activity-grid"
          style={{ gridTemplateColumns: `42px repeat(${grid.days.length}, minmax(0, 1fr))` }}
          role="group"
          aria-label={`${title}: ${grid.loggedHours} hours logged across ${grid.filled} active slots`}
        >
          <span aria-hidden="true" />
          {grid.days.map((day) => (
            <span key={day.date} className="activity-day" data-weekend={day.weekend}>
              {day.short}
            </span>
          ))}

          {hours.map((hour, rowIndex) => (
            <Fragment key={hour}>
              <span className="activity-hour" aria-hidden="true">
                {hourLabel(hour)}
              </span>
              {grid.days.map((day, dayIndex) => {
                const bucket = grid.buckets[dayIndex][rowIndex];
                const empty = (metric === "hours" ? bucket.hours : bucket.people) <= 0;
                const isActive = active?.day === dayIndex && active?.hour === hour;
                return (
                  <button
                    key={`${day.date}-${hour}`}
                    type="button"
                    className="activity-cell"
                    data-empty={empty}
                    data-active={isActive}
                    style={{
                      background: shade(bucket),
                      ["--i" as string]: rowIndex * 2 + dayIndex,
                    }}
                    title={`${day.label} ${hourLabel(hour)} · ${valueOf(bucket)}`}
                    aria-label={`${day.label} at ${hourLabel(hour)}: ${valueOf(bucket)}`}
                    onMouseEnter={() => setActive({ day: dayIndex, hour })}
                    onFocus={() => setActive({ day: dayIndex, hour })}
                    onClick={() => setActive({ day: dayIndex, hour })}
                  />
                );
              })}
            </Fragment>
          ))}
        </div>
      </div>

      <footer className="activity-foot">
        <span className="activity-legend">
          <span>Less</span>
          {[0.16, 0.36, 0.56, 0.76, 0.94].map((alpha) => (
            <span
              key={alpha}
              className="activity-swatch"
              style={{ background: `rgba(20, 20, 20, ${alpha})` }}
              aria-hidden="true"
            />
          ))}
          <span>More</span>
        </span>
        <span className="list-meta activity-readout">{activeLabel ?? peakLabel}</span>
      </footer>
    </section>
  );
}
