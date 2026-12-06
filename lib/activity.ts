/** Attendance → day-by-hour activity grid for the dashboard heat map. */

export const ACTIVITY_START_HOUR = 8;
export const ACTIVITY_END_HOUR = 20;

export type AttendanceLike = {
  date: Date;
  status: string;
  checkIn: Date | null;
  checkOut: Date | null;
};

export type ActivityDay = {
  label: string;
  short: string;
  date: string;
  weekend: boolean;
};

export type ActivityBucket = { people: number; hours: number };

export type ActivityGrid = {
  days: ActivityDay[];
  startHour: number;
  endHour: number;
  buckets: ActivityBucket[][];
  peak: { day: number; hour: number; people: number; hours: number } | null;
  loggedHours: number;
  filled: number;
  slots: number;
};

function dayKey(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function minutesOf(date: Date): number {
  return date.getUTCHours() * 60 + date.getUTCMinutes();
}

/** Compact clock label used along the map rows: 8a, 12p, 3p. */
export function hourLabel(hour: number): string {
  const display = hour % 12 === 0 ? 12 : hour % 12;
  return `${display}${hour < 12 ? "a" : "p"}`;
}

export function buildActivityGrid(
  records: AttendanceLike[],
  days: Date[],
  options: { startHour?: number; endHour?: number; now?: Date } = {},
): ActivityGrid {
  const startHour = options.startHour ?? ACTIVITY_START_HOUR;
  const endHour = options.endHour ?? ACTIVITY_END_HOUR;
  const now = options.now ?? new Date();
  const slots = Math.max(1, endHour - startHour);
  const todayKey = dayKey(now);

  const grouped = new Map<string, AttendanceLike[]>();
  for (const record of records) {
    const key = dayKey(record.date);
    const list = grouped.get(key);
    if (list) list.push(record);
    else grouped.set(key, [record]);
  }

  const buckets: ActivityBucket[][] = days.map((day) => {
    const key = dayKey(day);
    const row = Array.from({ length: slots }, () => ({ people: 0, hours: 0 }));

    for (const record of grouped.get(key) ?? []) {
      if (record.status !== "PRESENT" || !record.checkIn) continue;
      const start = minutesOf(record.checkIn);
      const end = record.checkOut ? minutesOf(record.checkOut) : key === todayKey ? minutesOf(now) : null;
      if (end === null || end <= start) continue;

      for (let index = 0; index < slots; index += 1) {
        const slotStart = (startHour + index) * 60;
        const overlap = Math.min(end, slotStart + 60) - Math.max(start, slotStart);
        if (overlap <= 0) continue;
        row[index].hours += overlap / 60;
        row[index].people += 1;
      }
    }

    for (const bucket of row) bucket.hours = Math.round(bucket.hours * 10) / 10;
    return row;
  });

  let peak: ActivityGrid["peak"] = null;
  let loggedHours = 0;
  let filled = 0;

  buckets.forEach((row, dayIndex) => {
    row.forEach((bucket, index) => {
      loggedHours += bucket.hours;
      if (bucket.people > 0) filled += 1;
      if (!peak || bucket.people > peak.people) {
        peak = { day: dayIndex, hour: startHour + index, people: bucket.people, hours: bucket.hours };
      }
    });
  });

  if (peak && (peak as ActivityGrid["peak"])!.people === 0) peak = null;

  return {
    days: days.map((day) => ({
      label: day.toLocaleDateString("en-US", { weekday: "long", timeZone: "UTC" }),
      short: day.toLocaleDateString("en-US", { weekday: "short", timeZone: "UTC" }),
      date: dayKey(day),
      weekend: [0, 6].includes(day.getUTCDay()),
    })),
    startHour,
    endHour,
    buckets,
    peak,
    loggedHours: Math.round(loggedHours * 10) / 10,
    filled,
    slots,
  };
}
